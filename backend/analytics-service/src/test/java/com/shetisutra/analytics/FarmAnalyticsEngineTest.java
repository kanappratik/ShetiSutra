package com.shetisutra.analytics;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FarmAnalyticsEngineTest {
  @Test
  void highSeverityDiseaseLowersHealthAndRaisesRisk() {
    FarmEvent healthyDrone = new FarmEvent();
    healthyDrone.setEventType("drone");
    healthyDrone.setMetricValue(0.79);

    FarmEvent severeDisease = new FarmEvent();
    severeDisease.setEventType("disease");
    severeDisease.setSeverity("high");

    Map<String, Object> healthy = FarmAnalyticsEngine.evaluate(List.of(healthyDrone));
    Map<String, Object> stressed = FarmAnalyticsEngine.evaluate(List.of(severeDisease));

    assertTrue(((Number) healthy.get("healthScore")).intValue()
        > ((Number) stressed.get("healthScore")).intValue());
    assertTrue(((Number) stressed.get("diseaseRisk")).intValue() >= 50);
    assertEquals(1, ((Number) stressed.get("totalEvents")).intValue());
  }
}
