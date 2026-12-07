package com.shetisutra.advisory;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CropIntelligenceTest {
  @Test
  void recommendsRotationCropOverSameCrop() {
    List<Map<String, Object>> recs = CropIntelligence.recommendCrops("black_cotton", "kharif", "low", "cotton", "Pune");
    assertFalse(recs.isEmpty());
    assertNotEquals("cotton", recs.get(0).get("crop"));
  }

  @Test
  void predictsHarvestWindowFromSowingDate() {
    Map<String, Object> pred = CropIntelligence.predictHarvest("onion", "Bhima Kiran", LocalDate.now().minusDays(40), 28.0);
    assertEquals("vegetative", pred.get("currentStage"));
    assertTrue(((Number) pred.get("daysRemaining")).longValue() > 0);
  }

  @Test
  void soilEvaluationFlagsLowNitrogenAndAlkalinePh() {
    Map<String, Object> eval = CropIntelligence.evaluateSoil(8.2, 0.4, 0.4, 180.0, 15.0, 200.0, "onion");
    @SuppressWarnings("unchecked")
    Map<String, String> statuses = (Map<String, String>) eval.get("statuses");
    assertEquals("Alkaline", statuses.get("ph"));
    assertEquals("Low", statuses.get("nitrogen"));
  }
}
