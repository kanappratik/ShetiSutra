package com.shetisutra.irrigation;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class IrrigationPlannerTest {
  @Test
  void dripOnionUsesLessWaterThanFloodAndWorksWithoutSensor() {
    Map<String, Object> drip = IrrigationPlanner.plan("onion", "loam", 1, "drip", "flowering", null, 0.0, null);
    Map<String, Object> flood = IrrigationPlanner.plan("onion", "loam", 1, "flood", "flowering", null, 0.0, null);
    assertFalse((Boolean) drip.get("sensorUsed"));
    assertTrue(((Number) drip.get("waterSavedPct")).intValue() > 0);
    assertTrue(((Number) drip.get("litersPerIrrigation")).longValue()
        < ((Number) flood.get("litersPerIrrigation")).longValue());
  }

  @Test
  void moistSensorSkipsToday() {
    Map<String, Object> plan = IrrigationPlanner.plan("tomato", "clay", 2, "drip", 80.0, 0.0);
    @SuppressWarnings("unchecked")
    List<Map<String, Object>> schedule = (List<Map<String, Object>>) plan.get("schedule");
    assertEquals("skip", schedule.get(0).get("action"));
    assertEquals("irrigate", schedule.get(2).get("action"));
  }
}
