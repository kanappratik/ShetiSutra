package com.shetisutra.analytics;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
public class AnalyticsService {
  private static final Logger log = LoggerFactory.getLogger(AnalyticsService.class);
  private final FarmEventRepository events;
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public AnalyticsService(FarmEventRepository events, StringRedisTemplate redis, ObjectMapper mapper) {
    this.events = events;
    this.redis = redis;
    this.mapper = mapper;
  }

  public Map<String, Object> overview() {
    long farmerId = CurrentUser.id();
    String key = cacheKey(farmerId);
    try {
      String cached = redis.opsForValue().get(key);
      if (cached != null) {
        @SuppressWarnings("unchecked")
        Map<String, Object> value = mapper.readValue(cached, Map.class);
        return value;
      }
    } catch (Exception ignored) {
      // Fallback to live calculation.
    }

    List<FarmEvent> recent = events.findTop50ByFarmerIdOrderByOccurredAtDesc(farmerId);
    Map<String, Object> result = FarmAnalyticsEngine.evaluate(recent);
    result.put("recentEvents", recent.stream().limit(15).toList());
    try {
      redis.opsForValue().set(key, mapper.writeValueAsString(result), Duration.ofMinutes(5));
    } catch (Exception ignored) {
      // Non-fatal if Redis is down.
    }
    return result;
  }

  public List<FarmEvent> history() {
    return events.findTop50ByFarmerIdOrderByOccurredAtDesc(CurrentUser.id());
  }

  public FarmEvent recordEvent(
      String eventType,
      String crop,
      String severity,
      Double metricValue,
      Double latitude,
      Double longitude,
      String summary,
      String details) {
    return save(
        CurrentUser.id(),
        eventType == null || eventType.isBlank() ? "drone" : eventType.trim().toLowerCase(),
        crop,
        severity,
        metricValue,
        latitude,
        longitude,
        summary,
        details,
        Instant.now());
  }

  public Map<String, Object> sample() {
    long farmerId = CurrentUser.id();
    if (events.countByFarmerId(farmerId) == 0) {
      Instant now = Instant.now();
      save(farmerId, "drone", "onion", "healthy", 0.78, 18.1517, 74.5773,
          "Drone RGB survey: 3.5 acres canopy vigor NDVI 0.78", "Uniform stand across north plot",
          now.minus(6, ChronoUnit.DAYS));
      save(farmerId, "irrigation", "onion", "optimal", 46.0, 18.1519, 74.5775,
          "Soil moisture 46% on field-1", "Drip lateral pressure normal",
          now.minus(4, ChronoUnit.DAYS));
      save(farmerId, "disease", "onion", "low", 0.82, 18.1517, 74.5773,
          "Minor leaf tip yellowing detected", "Early chlorosis on border rows",
          now.minus(2, ChronoUnit.DAYS));
      save(farmerId, "weather", "onion", "rain", 24.0, 18.1517, 74.5773,
          "Rain advisory: 24 mm forecast in 72h", "Pause spraying before rainfall",
          now.minus(1, ChronoUnit.DAYS));
    }
    return overview();
  }

  @KafkaListener(topics = "disease.detected")
  public void onDisease(String payload) {
    ingest("disease", payload, node -> {
      String cond = node.path("condition").asText("leaf scan");
      String sev = node.path("severity").asText("low");
      double conf = node.path("confidence").asDouble(0.0);
      String summary = node.path("summary").asText(cond + " detected");
      return new ParsedEvent(node.path("crop").asText("onion"), sev, conf, summary, payload);
    });
  }

  @KafkaListener(topics = "weather.alert")
  public void onWeather(String payload) {
    ingest("weather", payload, node -> new ParsedEvent(
        node.path("crop").asText("onion"),
        node.path("alert").asText("rain"),
        null,
        node.path("summary").asText("Weather alert"),
        payload));
  }

  @KafkaListener(topics = "irrigation.reading")
  public void onIrrigation(String payload) {
    ingest("irrigation", payload, node -> new ParsedEvent(
        "field",
        node.path("soilMoisture").asDouble(50) < 25 ? "dry" : "optimal",
        node.path("soilMoisture").asDouble(),
        node.path("summary").asText("Soil moisture reading"),
        payload));
  }

  @KafkaListener(topics = "marketplace.listing")
  public void onMarketplace(String payload) {
    ingest("marketplace", payload, node -> new ParsedEvent(
        node.path("crop").asText("onion"),
        "info",
        null,
        node.path("summary").asText("Crop listing created"),
        payload));
  }

  @KafkaListener(topics = "finance.recorded")
  public void onFinance(String payload) {
    ingest("finance", payload, node -> new ParsedEvent(
        node.path("crop").asText(""),
        node.path("kind").asText("expense"),
        node.path("amount").asDouble(),
        node.path("summary").asText("Ledger updated"),
        payload));
  }

  private void ingest(String type, String payload, java.util.function.Function<JsonNode, ParsedEvent> parser) {
    try {
      JsonNode node = mapper.readTree(payload);
      long farmerId = node.path("farmerId").asLong();
      if (farmerId == 0) return;
      ParsedEvent parsed = parser.apply(node);
      save(farmerId, type, parsed.crop(), parsed.severity(), parsed.metricValue(),
          null, null, parsed.summary(), parsed.details(), Instant.now());
    } catch (Exception ex) {
      log.warn("analytics event skipped ({}): {}", type, ex.getMessage());
    }
  }

  private FarmEvent save(
      long farmerId,
      String type,
      String crop,
      String severity,
      Double metricValue,
      Double latitude,
      Double longitude,
      String summary,
      String details,
      Instant occurredAt) {
    FarmEvent event = new FarmEvent();
    event.setFarmerId(farmerId);
    event.setEventType(type);
    event.setCrop(crop);
    event.setSeverity(severity);
    event.setMetricValue(metricValue);
    event.setLatitude(latitude);
    event.setLongitude(longitude);
    event.setSummary(summary);
    event.setDetails(details);
    event.setOccurredAt(occurredAt);
    FarmEvent saved = events.save(event);
    try {
      redis.delete(cacheKey(farmerId));
    } catch (Exception ignored) {
      // Non-fatal if Redis is unavailable.
    }
    return saved;
  }

  private String cacheKey(long farmerId) {
    return "analytics:overview:" + farmerId;
  }

  private record ParsedEvent(String crop, String severity, Double metricValue, String summary, String details) {}
}
