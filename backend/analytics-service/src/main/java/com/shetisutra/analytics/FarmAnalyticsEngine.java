package com.shetisutra.analytics;

import com.shetisutra.common.L10n;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class FarmAnalyticsEngine {
  private FarmAnalyticsEngine() {}

  public static Map<String, Object> evaluate(List<FarmEvent> events) {
    if (events == null || events.isEmpty()) {
      Map<String, Object> empty = new LinkedHashMap<>();
      empty.put("hasData", false);
      empty.put("healthScore", null);
      empty.put("band", "none");
      empty.put("status", L10n.of(
          "No farm activity recorded yet",
          "अभी कोई खेत गतिविधि दर्ज नहीं है",
          "अद्याप कोणतीही शेती नोंद नाही"));
      empty.put("diseaseRisk", null);
      empty.put("waterStress", null);
      empty.put("yieldIndex", null);
      empty.put("latestNdvi", null);
      empty.put("latestMoisture", null);
      empty.put("trackedIncome", 0.0);
      empty.put("trackedExpense", 0.0);
      empty.put("eventCounts", Map.of());
      empty.put("cropPerformance", Map.of());
      empty.put("totalEvents", 0);
      empty.put("predictions", List.of());
      return empty;
    }

    int healthScore = 84;
    int diseaseRisk = 18;
    int waterStress = 15;
    Double latestNdvi = null;
    Double latestMoisture = null;
    double incomeTotal = 0;
    double expenseTotal = 0;
    Map<String, Integer> counts = new LinkedHashMap<>();
    Map<String, Map<String, Number>> cropStats = new LinkedHashMap<>();

    for (FarmEvent event : events) {
      String type = event.getEventType() == null ? "general" : event.getEventType();
      counts.merge(type, 1, Integer::sum);

      String crop = (event.getCrop() == null || event.getCrop().isBlank()) ? "field" : event.getCrop().toLowerCase();
      Map<String, Number> cStat = cropStats.computeIfAbsent(crop, k -> new LinkedHashMap<>(Map.of(
          "events", 0, "issues", 0, "income", 0.0, "expense", 0.0)));
      cStat.put("events", cStat.get("events").intValue() + 1);

      switch (type) {
        case "disease" -> {
          String sev = event.getSeverity() == null ? "low" : event.getSeverity().toLowerCase();
          if ("high".equals(sev)) {
            healthScore -= 18;
            diseaseRisk += 35;
            cStat.put("issues", cStat.get("issues").intValue() + 1);
          } else if ("moderate".equals(sev)) {
            healthScore -= 10;
            diseaseRisk += 20;
            cStat.put("issues", cStat.get("issues").intValue() + 1);
          } else if ("none".equals(sev) || "healthy".equals(sev)) {
            healthScore += 4;
            diseaseRisk -= 5;
          } else {
            healthScore -= 5;
            diseaseRisk += 10;
          }
        }
        case "weather" -> {
          healthScore -= 6;
          diseaseRisk += 12;
          if ("heat".equalsIgnoreCase(event.getSeverity())) {
            waterStress += 20;
          }
        }
        case "irrigation" -> {
          if (event.getMetricValue() != null) {
            if (latestMoisture == null) latestMoisture = event.getMetricValue();
            if (event.getMetricValue() < 25) {
              waterStress += 22;
              healthScore -= 8;
            } else if (event.getMetricValue() > 75) {
              waterStress -= 5;
              diseaseRisk += 8;
            } else {
              healthScore += 2;
              waterStress -= 5;
            }
          }
        }
        case "drone" -> {
          if (event.getMetricValue() != null) {
            if (latestNdvi == null) {
              latestNdvi = Math.round(event.getMetricValue() * 100.0) / 100.0;
            }
            if (event.getMetricValue() >= 0.7) {
              healthScore += 6;
            } else if (event.getMetricValue() < 0.45) {
              healthScore -= 12;
              diseaseRisk += 15;
            }
          }
        }
        case "finance" -> {
          if (event.getMetricValue() != null) {
            if ("income".equalsIgnoreCase(event.getSeverity())) {
              incomeTotal += event.getMetricValue();
              cStat.put("income", cStat.get("income").doubleValue() + event.getMetricValue());
            } else {
              expenseTotal += event.getMetricValue();
              cStat.put("expense", cStat.get("expense").doubleValue() + event.getMetricValue());
            }
          }
        }
        default -> {}
      }
    }

    healthScore = clamp(healthScore, 20, 99);
    diseaseRisk = clamp(diseaseRisk, 5, 95);
    waterStress = clamp(waterStress, 5, 95);

    String band = healthScore >= 75 ? "good" : (healthScore >= 55 ? "watch" : "action");
    L10n status = switch (band) {
      case "good" -> L10n.of("Healthy stand", "स्वस्थ फसल", "पीक निरोगी आहे");
      case "watch" -> L10n.of("Monitor closely", "सावधानी से निगरानी करें", "काळजीपूर्वक निरीक्षण करा");
      default -> L10n.of("Needs intervention", "तुरंत ध्यान आवश्यक", "तातडीच्या उपाययोजनेची गरज");
    };

    List<Map<String, Object>> predictions = new ArrayList<>();
    predictions.add(Map.of(
        "key", "disease_risk",
        "score", diseaseRisk,
        "label", L10n.of("7-day disease pressure", "7-दिन रोग जोखिम", "७ दिवसांचा रोग धोका"),
        "advice", diseaseRisk >= 45
            ? L10n.of(
                "Inspect lower leaves every morning and avoid overhead watering.",
                "हर सुबह निचली पत्तियाँ जाँचें और ऊपर से सिंचाई न करें।",
                "दररोज सकाळी खालची पाने तपासा आणि वरून पाणी देणे टाळा.")
            : L10n.of(
                "Disease pressure is low. Continue weekly scouting.",
                "रोग दबाव कम है। साप्ताहिक निगरानी जारी रखें।",
                "रोगाचा प्रादुर्भाव कमी आहे. साप्ताहिक पाहणी सुरू ठेवा.")));

    predictions.add(Map.of(
        "key", "water_stress",
        "score", waterStress,
        "label", L10n.of("Moisture & heat stress", "नमी व गर्मी तनाव", "ओलावा व उष्णता ताण"),
        "advice", waterStress >= 40
            ? L10n.of(
                "Schedule drip irrigation in early morning or evening.",
                "सुबह जल्दी या शाम को ड्रिप सिंचाई करें।",
                "सकाळी लवकर किंवा संध्याकाळी ठिबक सिंचन करा.")
            : L10n.of(
                "Root-zone moisture is balanced.",
                "जड़ क्षेत्र में नमी संतुलित है।",
                "मुळाजवळील ओलावा संतुलित आहे.")));

    int yieldIndex = clamp((int) Math.round(healthScore * 0.65 + (100 - diseaseRisk) * 0.2 + (100 - waterStress) * 0.15), 25, 98);
    predictions.add(Map.of(
        "key", "yield_outlook",
        "score", yieldIndex,
        "label", L10n.of("Projected yield index", "अनुमानित उपज सूचकांक", "अपेक्षित उत्पादन निर्देशांक"),
        "advice", L10n.of(
            "Estimated stand vigor based on your recorded leaf scans, moisture readings, and weather alerts.",
            "दर्ज पत्ती स्कैन, नमी डेटा और मौसम अलर्ट पर आधारित फसल शक्ति अनुमान।",
            "नोंदवलेल्या पाने तपासणी, ओलावा नोंदी आणि हवामान इशाऱ्यांवर आधारित पीक क्षमता अंदाज.")));

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("hasData", true);
    body.put("healthScore", healthScore);
    body.put("band", band);
    body.put("status", status);
    body.put("diseaseRisk", diseaseRisk);
    body.put("waterStress", waterStress);
    body.put("yieldIndex", yieldIndex);
    body.put("latestNdvi", latestNdvi);
    body.put("latestMoisture", latestMoisture);
    body.put("trackedIncome", Math.round(incomeTotal * 100.0) / 100.0);
    body.put("trackedExpense", Math.round(expenseTotal * 100.0) / 100.0);
    body.put("eventCounts", counts);
    body.put("cropPerformance", cropStats);
    body.put("totalEvents", events.size());
    body.put("predictions", predictions);
    return body;
  }

  private static int clamp(int val, int min, int max) {
    return Math.max(min, Math.min(max, val));
  }
}
