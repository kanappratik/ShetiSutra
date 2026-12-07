package com.shetisutra.weather;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.L10n;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Month;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class WeatherService {
  static {
    System.setProperty("java.net.preferIPv4Stack", "true");
  }
  private static final Logger log = LoggerFactory.getLogger(WeatherService.class);
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;
  private final ForecastSnapshotRepository snapshots;
  private final KafkaTemplate<String, String> kafka;
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

  public WeatherService(StringRedisTemplate redis, ObjectMapper mapper, ForecastSnapshotRepository snapshots,
      KafkaTemplate<String, String> kafka) {
    this.redis = redis;
    this.mapper = mapper;
    this.snapshots = snapshots;
    this.kafka = kafka;
  }

  public Map<String, Object> forecast(double latitude, double longitude, String crop) {
    String freshKey = key("fresh:v2", latitude, longitude);
    Map<String, Object> body = read(freshKey);
    String source = "cached";
    if (body == null) {
      body = fetch(latitude, longitude);
      if (body != null) {
        source = "open-meteo";
        write(freshKey, body, Duration.ofMinutes(30));
        write(key("last:v2", latitude, longitude), body, Duration.ofDays(7));
      } else {
        body = read(key("last:v2", latitude, longitude));
        source = body == null ? "seasonal-estimate" : "cached";
        if (body == null) body = seasonal(latitude, longitude);
      }
    }
    Map<String, Object> enriched = enrich(body, crop, latitude, longitude, source);
    remember(enriched, crop, latitude, longitude, source);
    return enriched;
  }

  private static final Map<String, double[]> KNOWN_LOCATIONS = Map.ofEntries(
      Map.entry("pune", new double[] {18.5204, 73.8567}),
      Map.entry("baramati", new double[] {18.1517, 74.5773}),
      Map.entry("nashik", new double[] {19.9975, 73.7898}),
      Map.entry("lasalgaon", new double[] {20.1445, 74.2367}),
      Map.entry("sangli", new double[] {16.8524, 74.5815}),
      Map.entry("kolhapur", new double[] {16.7050, 74.2433}),
      Map.entry("satara", new double[] {17.6805, 74.0183}),
      Map.entry("solapur", new double[] {17.6599, 75.9064}),
      Map.entry("nagpur", new double[] {21.1458, 79.0882}),
      Map.entry("amravati", new double[] {20.9320, 77.7523}),
      Map.entry("akola", new double[] {20.7002, 77.0082}),
      Map.entry("latur", new double[] {18.4088, 76.5604}),
      Map.entry("nanded", new double[] {19.1383, 77.3210}),
      Map.entry("aurangabad", new double[] {19.8762, 75.3433}),
      Map.entry("sambhajinagar", new double[] {19.8762, 75.3433}),
      Map.entry("jalgaon", new double[] {21.0077, 75.5626}),
      Map.entry("ahmednagar", new double[] {19.0948, 74.7480}),
      Map.entry("ahilyanagar", new double[] {19.0948, 74.7480}),
      Map.entry("dhule", new double[] {20.9042, 74.7749}),
      Map.entry("beed", new double[] {18.9891, 75.7601}),
      Map.entry("wardha", new double[] {20.7453, 78.6022}),
      Map.entry("yavatmal", new double[] {20.3888, 78.1204}),
      Map.entry("thane", new double[] {19.2183, 72.9781}),
      Map.entry("mumbai", new double[] {19.0760, 72.8777}),
      Map.entry("ratnagiri", new double[] {16.9902, 73.3120}),
      Map.entry("indore", new double[] {22.7196, 75.8577}),
      Map.entry("bhopal", new double[] {23.2599, 77.4126}),
      Map.entry("delhi", new double[] {28.6139, 77.2090}),
      Map.entry("bengaluru", new double[] {12.9716, 77.5946}),
      Map.entry("hyderabad", new double[] {17.3850, 78.4867}),
      Map.entry("surat", new double[] {21.1702, 72.8311}),
      Map.entry("jaipur", new double[] {26.9124, 75.7873}));

  public Map<String, Object> forecastByLocation(String locationInput, String crop) {
    String cleanLoc = locationInput == null ? "" : locationInput.trim();
    if (cleanLoc.isEmpty()) {
      return forecast(18.1517, 74.5773, crop);
    }

    double resolvedLat = Double.NaN;
    double resolvedLon = Double.NaN;
    String resolvedLabel = cleanLoc;

    // 1. Instant local match for Indian agricultural districts/cities (0ms latency)
    String lower = cleanLoc.toLowerCase();
    for (Map.Entry<String, double[]> entry : KNOWN_LOCATIONS.entrySet()) {
      if (lower.contains(entry.getKey())) {
        resolvedLat = entry.getValue()[0];
        resolvedLon = entry.getValue()[1];
        resolvedLabel = Character.toUpperCase(entry.getKey().charAt(0)) + entry.getKey().substring(1) + ", India";
        break;
      }
    }

    // 2. Check Redis geocoding cache before hitting external network
    String geoCacheKey = "weather:geo:" + lower;
    if (Double.isNaN(resolvedLat)) {
      Map<String, Object> cachedGeo = read(geoCacheKey);
      if (cachedGeo != null && cachedGeo.get("lat") instanceof Number la && cachedGeo.get("lon") instanceof Number lo) {
        resolvedLat = la.doubleValue();
        resolvedLon = lo.doubleValue();
        resolvedLabel = String.valueOf(cachedGeo.getOrDefault("label", cleanLoc));
      }
    }

    // 3. Free Open-Meteo Geocoding API with hard 2.5s wall-clock cap (no paid key needed)
    if (Double.isNaN(resolvedLat) || Double.isNaN(resolvedLon)) {
      try {
        String geoUrl = "https://geocoding-api.open-meteo.com/v1/search?name="
            + URLEncoder.encode(cleanLoc, StandardCharsets.UTF_8)
            + "&count=3&language=en&format=json";
        HttpRequest req = HttpRequest.newBuilder(URI.create(geoUrl)).timeout(Duration.ofSeconds(2)).GET().build();
        HttpResponse<String> resp = CompletableFuture.supplyAsync(() -> {
          try {
            return http.send(req, HttpResponse.BodyHandlers.ofString());
          } catch (Exception e) {
            throw new RuntimeException(e);
          }
        }).get(2500, TimeUnit.MILLISECONDS);
        if (resp.statusCode() == 200) {
          JsonNode root = mapper.readTree(resp.body()).path("results");
          if (root.isArray() && !root.isEmpty()) {
            JsonNode match = root.get(0);
            for (JsonNode cand : root) {
              if ("IN".equalsIgnoreCase(cand.path("country_code").asText())) {
                match = cand;
                break;
              }
            }
            resolvedLat = match.path("latitude").asDouble(Double.NaN);
            resolvedLon = match.path("longitude").asDouble(Double.NaN);
            String city = match.path("name").asText(cleanLoc);
            String admin1 = match.path("admin1").asText("");
            String country = match.path("country").asText("");
            resolvedLabel = admin1.isEmpty() ? city : city + ", " + admin1 + (country.isEmpty() ? "" : ", " + country);
            if (!Double.isNaN(resolvedLat)) {
              write(geoCacheKey, Map.of("lat", resolvedLat, "lon", resolvedLon, "label", resolvedLabel), Duration.ofDays(30));
            }
          }
        }
      } catch (Exception ex) {
        log.info("open-meteo geocoding fallback for '{}': {}", cleanLoc, ex.getMessage());
      }
    }

    if (Double.isNaN(resolvedLat) || Double.isNaN(resolvedLon)) {
      resolvedLat = 18.5204;
      resolvedLon = 73.8567;
      resolvedLabel = cleanLoc + " (Regional Maharashtra Estimate)";
    }

    Map<String, Object> result = forecast(resolvedLat, resolvedLon, crop);
    result.put("locationName", resolvedLabel);
    return result;
  }

  public Map<String, Object> latest() {
    return snapshots.findFirstByFarmerIdOrderByCreatedAtDesc(CurrentUser.id())
        .map(row -> {
          try {
            @SuppressWarnings("unchecked")
            Map<String, Object> body = mapper.readValue(row.getBody(), Map.class);
            return body;
          } catch (Exception ex) {
            throw new IllegalStateException(ex);
          }
        })
        .orElseGet(() -> forecast(18.1517, 74.5773, "onion"));
  }

  private Map<String, Object> fetch(double latitude, double longitude) {
    String url = "https://api.open-meteo.com/v1/forecast?latitude=" + latitude
        + "&longitude=" + longitude
        + "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code"
        + "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,relative_humidity_2m_max,wind_speed_10m_max,weather_code"
        + "&forecast_days=7&timezone=auto";
    try {
      HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(3)).GET().build();
      HttpResponse<String> response = CompletableFuture.supplyAsync(() -> {
        try {
          return http.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
          throw new RuntimeException(e);
        }
      }).get(3000, TimeUnit.MILLISECONDS);
      if (response.statusCode() != 200) return null;
      JsonNode root = mapper.readTree(response.body());
      JsonNode curr = root.path("current");
      JsonNode daily = root.path("daily");

      Map<String, Object> current = new LinkedHashMap<>();
      int currCode = curr.path("weather_code").asInt(1);
      current.put("tempC", curr.path("temperature_2m").asDouble(28.0));
      current.put("humidityPct", curr.path("relative_humidity_2m").asDouble(55.0));
      current.put("windKmh", curr.path("wind_speed_10m").asDouble(8.0));
      current.put("rainMm", curr.path("precipitation").asDouble(0.0));
      current.put("code", currCode);
      current.put("label", label(currCode));

      List<Map<String, Object>> days = new ArrayList<>();
      for (int i = 0; i < daily.path("time").size(); i++) {
        Map<String, Object> day = new LinkedHashMap<>();
        int code = daily.path("weather_code").get(i).asInt();
        day.put("date", daily.path("time").get(i).asText());
        day.put("tempMax", daily.path("temperature_2m_max").get(i).asDouble());
        day.put("tempMin", daily.path("temperature_2m_min").get(i).asDouble());
        day.put("rainMm", daily.path("precipitation_sum").get(i).asDouble());
        day.put("rainProbPct", daily.path("precipitation_probability_max").path(i).asInt(0));
        day.put("humidityPct", daily.path("relative_humidity_2m_max").path(i).asInt(55));
        day.put("windKmh", daily.path("wind_speed_10m_max").path(i).asDouble(10.0));
        day.put("code", code);
        day.put("label", label(code));
        days.add(day);
      }
      Map<String, Object> payload = new LinkedHashMap<>();
      payload.put("current", current);
      payload.put("days", days);
      payload.put("fetchedAt", Instant.now().toString());
      return payload;
    } catch (Exception ex) {
      log.info("open-meteo unavailable: {}", ex.getMessage());
      return null;
    }
  }

  private Map<String, Object> seasonal(double latitude, double longitude) {
    Month month = LocalDate.now().getMonth();
    double max = switch (month) {
      case MARCH, APRIL, MAY -> 38;
      case JUNE, JULY, AUGUST, SEPTEMBER -> 31;
      default -> 30;
    };
    double min = switch (month) {
      case DECEMBER, JANUARY -> 14;
      case MARCH, APRIL, MAY -> 22;
      default -> 18;
    };
    double rain = switch (month) {
      case JUNE, JULY, AUGUST, SEPTEMBER -> 18;
      case OCTOBER -> 6;
      default -> 0;
    };
    int humidity = switch (month) {
      case JUNE, JULY, AUGUST, SEPTEMBER -> 78;
      case MARCH, APRIL, MAY -> 38;
      default -> 52;
    };
    int rainProb = rain > 10 ? 70 : (rain > 0 ? 35 : 10);

    Map<String, Object> current = new LinkedHashMap<>();
    current.put("tempC", Math.round(((max + min) / 2.0) * 10) / 10.0);
    current.put("humidityPct", humidity);
    current.put("windKmh", 9.5);
    current.put("rainMm", rain > 10 ? 4.0 : 0.0);
    current.put("code", rain > 10 ? 61 : 1);
    current.put("label", rain > 10 ? label(61) : label(1));

    List<Map<String, Object>> days = new ArrayList<>();
    for (int i = 0; i < 7; i++) {
      Map<String, Object> day = new LinkedHashMap<>();
      double dayRain = i % 3 == 0 ? rain : Math.max(0, rain / 3);
      day.put("date", LocalDate.now().plusDays(i).toString());
      day.put("tempMax", max);
      day.put("tempMin", min);
      day.put("rainMm", dayRain);
      day.put("rainProbPct", dayRain > 5 ? rainProb : 15);
      day.put("humidityPct", humidity);
      day.put("windKmh", 10.0);
      day.put("code", dayRain > 10 ? 61 : 1);
      day.put("label", dayRain > 10 ? label(61) : label(1));
      days.add(day);
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("current", current);
    body.put("days", days);
    body.put("latitude", latitude);
    body.put("longitude", longitude);
    body.put("fetchedAt", Instant.now().toString());
    return body;
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> enrich(Map<String, Object> raw, String crop, double latitude, double longitude, String source) {
    List<Map<String, Object>> days = (List<Map<String, Object>>) raw.get("days");
    Map<String, Object> current = (Map<String, Object>) raw.get("current");
    double rain = 0;
    double hottest = 0;
    double maxWind = 0;
    int maxRainProb = 0;
    for (int i = 0; i < Math.min(3, days.size()); i++) {
      Map<String, Object> d = days.get(i);
      rain += ((Number) d.get("rainMm")).doubleValue();
      hottest = Math.max(hottest, ((Number) d.get("tempMax")).doubleValue());
      Object windObj = d.get("windKmh");
      if (windObj instanceof Number n) maxWind = Math.max(maxWind, n.doubleValue());
      Object probObj = d.get("rainProbPct");
      if (probObj instanceof Number n) maxRainProb = Math.max(maxRainProb, n.intValue());
    }

    List<Map<String, Object>> alerts = new ArrayList<>();
    if (rain >= 20 || maxRainProb >= 75) {
      alerts.add(Map.of("level", "rain", "text", L10n.of(
          "Heavy rain is likely in the next three days. Skip irrigation and postpone spraying.",
          "अगले तीन दिनों में तेज़ बारिश संभव है। सिंचाई रोकें और छिड़काव न करें।",
          "पुढील तीन दिवसांत जोरदार पाऊस शक्य आहे. पाणी आणि फवारणी थांबवा.")));
    }
    if (hottest >= 38) {
      alerts.add(Map.of("level", "heat", "text", L10n.of(
          "Heat stress is likely (>38°C). Irrigate in the evening and avoid midday field work.",
          "गर्मी का तनाव (>38°C) संभव है। शाम को पानी दें और दोपहर का काम टालें।",
          "उष्णतेचा ताण (>38°C) शक्य आहे. संध्याकाळी पाणी द्या आणि दुपारचे काम पुढे ढकला.")));
    }
    if (maxWind >= 22) {
      alerts.add(Map.of("level", "wind", "text", L10n.of(
          "Strong winds expected. Do not spray pesticides due to drift risk.",
          "तेज़ हवाएँ संभावित हैं। बहाव के जोखिम के कारण कीटनाशक छिड़काव न करें।",
          "जोरदार वारे अपेक्षित आहेत. औषध उडून जाण्याचा धोका असल्याने फवारणी टाळा.")));
    }

    Map<String, Object> today = days.get(0);
    double todayWind = today.get("windKmh") instanceof Number n ? n.doubleValue() : 10.0;
    int todayRainProb = today.get("rainProbPct") instanceof Number n ? n.intValue() : 10;
    double todayMax = today.get("tempMax") instanceof Number n ? n.doubleValue() : 30.0;
    boolean sprayOk = todayWind < 15.0 && todayRainProb < 35 && todayMax < 37.0;

    Map<String, Object> sprayWindow = new LinkedHashMap<>();
    sprayWindow.put("suitable", sprayOk);
    sprayWindow.put("windKmh", todayWind);
    sprayWindow.put("rainProbPct", todayRainProb);
    sprayWindow.put("advice", sprayOk
        ? L10n.of(
            "Suitable for spraying early morning (6–9 AM) or evening (4–6 PM): low wind and low rain risk.",
            "सुबह (6–9) या शाम (4–6) छिड़काव के लिए उपयुक्त मौसम: कम हवा और बारिश का जोखिम कम है।",
            "सकाळी (६–९) किंवा संध्याकाळी (४–६) फवारणीसाठी योग्य हवामान: वारा कमी व पावसाची शक्यता कमी आहे.")
        : L10n.of(
            "Avoid spraying today due to high wind, rain probability, or heat. Wait for calm dry conditions.",
            "तेज़ हवा, बारिश की संभावना या गर्मी के कारण आज छिड़काव टालें। शांत मौसम का इंतज़ार करें।",
            "जास्त वारा, पावसाची शक्यता किंवा उष्णतेमुळे आज फवारणी टाळा. शांत कोरड्या हवामानाची वाट पहा."));

    L10n advice = cropAdvice(crop, rain, hottest);
    L10n voice = L10n.of(
        "Today's high " + today.get("tempMax") + " degrees, rain probability " + todayRainProb + " percent. " + advice.en(),
        "आज अधिकतम तापमान " + today.get("tempMax") + " डिग्री, बारिश की संभावना " + todayRainProb + " प्रतिशत। " + advice.hi(),
        "आज कमाल तापमान " + today.get("tempMax") + " अंश, पावसाची शक्यता " + todayRainProb + " टक्के. " + advice.mr());

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("latitude", latitude);
    body.put("longitude", longitude);
    body.put("crop", crop);
    body.put("source", source);
    body.put("fetchedAt", raw.getOrDefault("fetchedAt", Instant.now().toString()));
    body.put("current", current);
    body.put("days", days);
    body.put("alerts", alerts);
    body.put("sprayWindow", sprayWindow);
    body.put("cropAdvice", advice);
    body.put("voice", voice);
    if (!alerts.isEmpty()) {
      publish(crop, alerts.get(0));
    }
    return body;
  }

  private L10n cropAdvice(String crop, double rain, double hottest) {
    if (rain >= 20) {
      return L10n.of(
          "Keep " + crop + " rows drained. Harvest-ready produce should be picked before the wet spell if labour is available.",
          crop + " की क्यारियों का पानी निकालें। पक चुकी उपज हो तो गीले मौसम से पहले तोड़ लें।",
          crop + "च्या ओळींचा निचरा ठेवा. काढणीयोग्य माल असल्यास पावसाआधी काढा.");
    }
    if (hottest >= 38) {
      return L10n.of(
          "Give " + crop + " water at the root in the evening. Do not wet the leaves in bright sun.",
          crop + " की जड़ में शाम को पानी दें। तेज़ धूप में पत्तियाँ भिगोएँ नहीं।",
          crop + "च्या मुळाशी संध्याकाळी पाणी द्या. कडक उन्हात पाने भिजवू नका.");
    }
    return L10n.of(
        crop + " can follow the normal irrigation plan if the soil is dry at finger depth.",
        "यदि एक उंगली गहराई पर मिट्टी सूखी हो तो " + crop + " की सामान्य सिंचाई जारी रखें।",
        "बोटाएवढ्या खोलीवर माती कोरडी असल्यास " + crop + "चे नेहमीचे पाणी सुरू ठेवा.");
  }

  private void publish(String crop, Map<String, Object> alert) {
    try {
      Map<String, Object> event = new LinkedHashMap<>();
      event.put("farmerId", CurrentUser.id());
      event.put("crop", crop);
      event.put("alert", alert.get("level"));
      event.put("summary", ((L10n) alert.get("text")).en());
      kafka.send("weather.alert", mapper.writeValueAsString(event));
    } catch (Exception ex) {
      log.info("weather alert not published: {}", ex.getMessage());
    }
  }

  private void remember(Map<String, Object> body, String crop, double latitude, double longitude, String source) {
    try {
      ForecastSnapshot snapshot = new ForecastSnapshot();
      snapshot.setFarmerId(CurrentUser.id());
      snapshot.setLatitude(latitude);
      snapshot.setLongitude(longitude);
      snapshot.setCrop(crop);
      snapshot.setSource(source);
      snapshot.setBody(mapper.writeValueAsString(body));
      snapshots.save(snapshot);
    } catch (Exception ignored) {
      // Forecast is still returned to the farmer.
    }
  }

  private L10n label(int code) {
    if (code == 0) return L10n.of("Clear", "साफ", "निरभ्र");
    if (code <= 3) return L10n.of("Cloudy", "बादल", "ढगाळ");
    if (code <= 48) return L10n.of("Fog", "कोहरा", "धुके");
    if (code <= 67) return L10n.of("Rain", "बारिश", "पाऊस");
    if (code <= 77) return L10n.of("Cold rain", "ठंडी बारिश", "थंड पाऊस");
    if (code <= 82) return L10n.of("Showers", "बौछार", "सराई");
    return L10n.of("Thunderstorm", "आँधी-बारिश", "वादळी पाऊस");
  }

  private String key(String kind, double latitude, double longitude) {
    return "weather:" + kind + ":" + Math.round(latitude * 100) + ":" + Math.round(longitude * 100);
  }

  private Map<String, Object> read(String key) {
    try {
      String json = redis.opsForValue().get(key);
      if (json == null) return null;
      @SuppressWarnings("unchecked")
      Map<String, Object> body = mapper.readValue(json, Map.class);
      return body;
    } catch (Exception ex) {
      return null;
    }
  }

  private void write(String key, Map<String, Object> body, Duration ttl) {
    try {
      redis.opsForValue().set(key, mapper.writeValueAsString(body), ttl);
    } catch (Exception ignored) {
      // Live forecast still works without cache.
    }
  }
}
