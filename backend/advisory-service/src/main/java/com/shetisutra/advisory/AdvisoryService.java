package com.shetisutra.advisory;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

@Service
public class AdvisoryService {
  private static final Logger log = LoggerFactory.getLogger(AdvisoryService.class);
  private final AdvisoryPlanRepository plans;
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public AdvisoryService(AdvisoryPlanRepository plans, StringRedisTemplate redis, ObjectMapper mapper) {
    this.plans = plans;
    this.redis = redis;
    this.mapper = mapper;
  }

  public Map<String, Object> recommend(String crop, String issue, String stage, boolean save) {
    String key = "advisory:" + crop + ":" + issue + ":" + stage;
    Map<String, Object> advice = readCache(key);
    if (advice == null) {
      advice = AdvisoryCatalog.advise(crop, issue, stage);
      writeCache(key, advice);
    }
    if (save) {
      savePlan(CurrentUser.id(), crop, issue, stage, advice);
    }
    return advice;
  }

  public List<Map<String, Object>> history() {
    List<Map<String, Object>> rows = new ArrayList<>();
    for (AdvisoryPlan plan : plans.findTop20ByFarmerIdOrderByCreatedAtDesc(CurrentUser.id())) {
      try {
        @SuppressWarnings("unchecked")
        Map<String, Object> body = mapper.readValue(plan.getBody(), Map.class);
        body.put("id", plan.getId());
        body.put("createdAt", plan.getCreatedAt().toString());
        rows.add(body);
      } catch (Exception ex) {
        log.warn("could not read saved advisory {}", plan.getId());
      }
    }
    return rows;
  }

  @KafkaListener(topics = "disease.detected")
  public void onDisease(String payload) {
    try {
      JsonNode node = mapper.readTree(payload);
      long farmerId = node.path("farmerId").asLong();
      if (farmerId == 0) return;
      String crop = node.path("crop").asText("onion");
      String issue = node.path("condition").asText("unclear");
      Map<String, Object> advice = AdvisoryCatalog.advise(crop, issue, "vegetative");
      savePlan(farmerId, crop, issue, "vegetative", advice);
    } catch (Exception ex) {
      log.warn("disease event skipped: {}", ex.getMessage());
    }
  }

  private void savePlan(long farmerId, String crop, String issue, String stage, Map<String, Object> advice) {
    try {
      AdvisoryPlan plan = new AdvisoryPlan();
      plan.setFarmerId(farmerId);
      plan.setCrop(crop);
      plan.setIssue(issue);
      plan.setStage(stage);
      plan.setBody(mapper.writeValueAsString(advice));
      plans.save(plan);
    } catch (Exception ex) {
      throw new IllegalStateException("Could not save advisory", ex);
    }
  }

  private Map<String, Object> readCache(String key) {
    try {
      String cached = redis.opsForValue().get(key);
      if (cached == null) return null;
      @SuppressWarnings("unchecked")
      Map<String, Object> value = mapper.readValue(cached, Map.class);
      return value;
    } catch (Exception ex) {
      return null;
    }
  }

  private void writeCache(String key, Map<String, Object> advice) {
    try {
      redis.opsForValue().set(key, mapper.writeValueAsString(advice), Duration.ofHours(12));
    } catch (Exception ignored) {
      // Advisory still works if Redis is down.
    }
  }
}
