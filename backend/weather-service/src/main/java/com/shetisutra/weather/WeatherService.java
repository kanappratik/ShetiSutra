package com.shetisutra.weather;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.L10n;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDate;
import java.time.Month;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class WeatherService {
  private static final Logger log = LoggerFactory.getLogger(WeatherService.class);
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;
  private final ForecastSnapshotRepository snapshots;
  private final KafkaTemplate<String, String> kafka;
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

  public WeatherService(StringRedisTemplate redis, ObjectMapper mapper, ForecastSnapshotRepository snapshots,
      KafkaTemplate<String, String> kafka) {
    this.redis = redis;
    this.mapper = mapper;
    this.snapshots = snapshots;
    this.kafka = kafka;
  }

  public Map<String, Object> forecast(double latitude, double longitude, String crop) {
    String freshKey = key("fresh", latitude, longitude);
    Map<String, Object> body = read(freshKey);
    String source = "cached";
    if (body == null) {
      body = fetch(latitude, longitude);
      if (body != null) {
        source = "open-meteo";
        write(freshKey, body, Duration.ofMinutes(30));
        write(key("last", latitude, longitude), body, Duration.ofDays(7));
      } else {
        body = read(key("last", latitude, longitude));
        source = body == null ? "seasonal-estimate" : "cached";
        if (body == null) body = seasonal(latitude, longitude);
      }
    }
    Map<String, Object> enriched = enrich(body, crop, latitude, longitude, source);
    remember(enriched, crop, latitude, longitude, source);
    return enriched;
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
        + "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&forecast_days=7&timezone=auto";
    try {
      HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(5)).GET().build();
      HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) return null;
      JsonNode daily = mapper.readTree(response.body()).path("daily");
      List<Map<String, Object>> days = new ArrayList<>();
      for (int i = 0; i < daily.path("time").size(); i++) {
        Map<String, Object> day = new LinkedHashMap<>();
        int code = daily.path("weather_code").get(i).asInt();
        day.put("date", daily.path("time").get(i).asText());
        day.put("tempMax", daily.path("temperature_2m_max").get(i).asDouble());
        day.put("tempMin", daily.path("temperature_2m_min").get(i).asDouble());
        day.put("rainMm", daily.path("precipitation_sum").get(i).asDouble());
        day.put("code", code);
        day.put("label", label(code));
        days.add(day);
      }
      return Map.of("days", days);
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
    List<Map<String, Object>> days = new ArrayList<>();
    for (int i = 0; i < 7; i++) {
      Map<String, Object> day = new LinkedHashMap<>();
      day.put("date", LocalDate.now().plusDays(i).toString());
      day.put("tempMax", max);
      day.put("tempMin", min);
      day.put("rainMm", i % 3 == 0 ? rain : Math.max(0, rain / 3));
      day.put("code", rain > 10 ? 61 : 1);
      day.put("label", rain > 10 ? label(61) : label(1));
      days.add(day);
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("days", days);
    body.put("latitude", latitude);
    body.put("longitude", longitude);
    return body;
  }

  @SuppressWarnings("unchecked")
  private Map<String, Object> enrich(Map<String, Object> raw, String crop, double latitude, double longitude, String source) {
    List<Map<String, Object>> days = (List<Map<String, Object>>) raw.get("days");
    double rain = 0;
    double hottest = 0;
    for (int i = 0; i < Math.min(3, days.size()); i++) {
      rain += ((Number) days.get(i).get("rainMm")).doubleValue();
      hottest = Math.max(hottest, ((Number) days.get(i).get("tempMax")).doubleValue());
    }
    List<Map<String, Object>> alerts = new ArrayList<>();
    if (rain >= 20) {
      alerts.add(Map.of("level", "rain", "text", L10n.of(
          "Heavy rain is likely in the next three days. Skip irrigation and do not spray.",
          "अगले तीन दिनों में तेज़ बारिश संभव है। सिंचाई रोकें और छिड़काव न करें।",
          "पुढील तीन दिवसांत जोरदार पाऊस शक्य आहे. पाणी आणि फवारणी थांबवा.")));
    }
    if (hottest >= 38) {
      alerts.add(Map.of("level", "heat", "text", L10n.of(
          "Heat stress is likely. Irrigate in the evening and postpone midday work.",
          "गर्मी का तनाव संभव है। शाम को पानी दें और दोपहर का काम टालें।",
          "उष्णतेचा ताण शक्य आहे. संध्याकाळी पाणी द्या आणि दुपारचे काम पुढे ढकला.")));
    }
    L10n advice = cropAdvice(crop, rain, hottest);
    Map<String, Object> tomorrow = days.get(0);
    L10n voice = L10n.of(
        "Tomorrow " + tomorrow.get("tempMax") + " degrees, rain " + tomorrow.get("rainMm") + " millimetres. " + advice.en(),
        "कल " + tomorrow.get("tempMax") + " डिग्री, बारिश " + tomorrow.get("rainMm") + " मिलीमीटर। " + advice.hi(),
        "उद्या " + tomorrow.get("tempMax") + " अंश, पाऊस " + tomorrow.get("rainMm") + " मिलीमीटर. " + advice.mr());
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("latitude", latitude);
    body.put("longitude", longitude);
    body.put("crop", crop);
    body.put("source", source);
    body.put("days", days);
    body.put("alerts", alerts);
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
