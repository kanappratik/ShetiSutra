package com.shetisutra.irrigation;

import com.shetisutra.common.L10n;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class IrrigationPlanner {
  private IrrigationPlanner() {}

  public static Map<String, Object> plan(String crop, String soil, double acres, String method,
      Double moisture, Double rainMm) {
    return plan(crop, soil, acres, method, "vegetative", "moderate", moisture, rainMm, null);
  }

  public static Map<String, Object> plan(
      String crop,
      String soil,
      double acres,
      String method,
      String stage,
      Double moisture,
      Double rainMm,
      Double tempMax) {
    return plan(crop, soil, acres, method, stage, "moderate", moisture, rainMm, tempMax);
  }

  public static Map<String, Object> plan(
      String crop,
      String soil,
      double acres,
      String method,
      String stage,
      String waterAvailability,
      Double moisture,
      Double rainMm,
      Double tempMax) {
    String cropId = crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase();
    String soilId = soil == null || soil.isBlank() ? "loam" : soil.trim().toLowerCase();
    String methodId = method == null || method.isBlank() ? "drip" : method.trim().toLowerCase();
    String stageId = stage == null || stage.isBlank() ? "vegetative" : stage.trim().toLowerCase();
    String availId = waterAvailability == null || waterAvailability.isBlank()
        ? "moderate" : waterAvailability.trim().toLowerCase();

    double soilFactor = switch (soilId) {
      case "sandy" -> 1.15;
      case "clay", "black_cotton" -> 0.88;
      default -> 1.0;
    };
    double stageFactor = switch (stageId) {
      case "sowing" -> 0.75;
      case "flowering" -> 1.20;
      case "fruiting" -> 1.15;
      case "harvest" -> 0.55;
      default -> 1.0;
    };
    double heatFactor = (tempMax != null && tempMax >= 36) ? 1.12 : 1.0;
    double availFactor = switch (availId) {
      case "scarce" -> 0.85;
      case "abundant" -> 1.05;
      default -> 1.0;
    };
    double methodFactor = methodFactor(methodId);
    int freqDays = frequencyDays(methodId, soilId, availId);
    int flowLitersPerMinutePerAcre = flowRatePerAcre(methodId);

    double baseMm = mmPerDay(cropId) * soilFactor * stageFactor * heatFactor * availFactor;
    double mm = baseMm * methodFactor;
    double area = Math.max(acres, 0.1);
    double dailyLiters = mm * area * 4046.86;
    double litersPerEvent = dailyLiters * freqDays;
    double floodDailyLiters = baseMm * 1.45 * area * 4046.86;
    double floodPerEvent = floodDailyLiters * freqDays;
    double litersSavedVsFlood = Math.max(0, floodPerEvent - litersPerEvent);
    int waterSavedPct = floodPerEvent > 0 ? (int) Math.round((litersSavedVsFlood / floodPerEvent) * 100.0) : 0;
    int durationMinutes = Math.max(15, (int) Math.round(litersPerEvent / (flowLitersPerMinutePerAcre * area)));

    boolean wetSoil = moisture != null && moisture >= 70;
    boolean rainToday = rainMm != null && rainMm >= 10;
    List<Map<String, Object>> schedule = new ArrayList<>();
    String nextDate = null;
    for (int i = 0; i < 7; i++) {
      boolean scheduledDay = (i % freqDays == 0);
      boolean skip = !scheduledDay || (i == 0 && (wetSoil || rainToday)) || (i == 1 && rainToday);
      String dateStr = LocalDate.now().plusDays(i).toString();
      if (!skip && nextDate == null) nextDate = dateStr;
      Map<String, Object> day = new LinkedHashMap<>();
      day.put("date", dateStr);
      day.put("action", skip ? "skip" : "irrigate");
      day.put("liters", skip ? 0 : Math.round(litersPerEvent));
      schedule.add(day);
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropId);
    body.put("soil", soilId);
    body.put("method", methodId);
    body.put("stage", stageId);
    body.put("waterAvailability", availId);
    body.put("areaAcres", area);
    body.put("sensorUsed", moisture != null);
    body.put("soilMoisture", moisture);
    body.put("millimetresPerDay", Math.round(mm * 10) / 10.0);
    body.put("litersPerIrrigation", Math.round(litersPerEvent));
    body.put("weeklyLiters", Math.round(dailyLiters * 7));
    body.put("litersSavedVsFlood", Math.round(litersSavedVsFlood));
    body.put("waterSavedPct", waterSavedPct);
    body.put("frequencyDays", freqDays);
    body.put("durationMinutes", durationMinutes);
    body.put("flowAssumptionLpmPerAcre", flowLitersPerMinutePerAcre);
    body.put("assumptions", "1 acre = 4046.86 sq.m; baseline crop ET (" + mmPerDay(cropId)
        + " mm/day) adjusted by soil (" + soilId + "), stage (" + stageId
        + "), method factor (" + methodFactor + "), and typical discharge (" + flowLitersPerMinutePerAcre + " L/min/acre).");
    body.put("recommendedNextDate", nextDate == null ? LocalDate.now().plusDays(freqDays).toString() : nextDate);
    body.put("schedule", schedule);
    body.put("note", note(cropId, wetSoil, rainToday, methodId, moisture != null));
    return body;
  }

  private static double methodFactor(String method) {
    return switch (method) {
      case "flood" -> 1.45;
      case "basin", "border", "manual", "gravity" -> 1.32;
      case "furrow" -> 1.22;
      case "sprinkler", "conventional_sprinkler", "rain_gun", "center_pivot", "lateral_move" -> 1.08;
      case "micro_sprinkler" -> 1.02;
      case "subsurface_drip", "subsurface" -> 0.88;
      default -> 0.92; // surface/inline/point-source drip
    };
  }

  private static int frequencyDays(String method, String soil, String avail) {
    int base;
    if (method.contains("drip") || "subsurface".equals(method)) {
      base = "sandy".equals(soil) ? 1 : 2;
    } else if (method.contains("sprinkler") || "rain_gun".equals(method) || "center_pivot".equals(method) || "lateral_move".equals(method)) {
      base = "sandy".equals(soil) ? 3 : 4;
    } else {
      base = "clay".equals(soil) || "black_cotton".equals(soil) ? 7 : 5;
    }
    return "scarce".equals(avail) ? base + 1 : base;
  }

  private static int flowRatePerAcre(String method) {
    if (method.contains("drip") || "subsurface".equals(method)) return 160;
    if (method.contains("sprinkler") || "rain_gun".equals(method) || "center_pivot".equals(method) || "lateral_move".equals(method)) return 260;
    return 450; // surface flow
  }

  private static double mmPerDay(String crop) {
    return switch (crop) {
      case "sugarcane" -> 7.0;
      case "rice" -> 8.0;
      case "cotton", "tomato", "turmeric" -> 5.0;
      case "grape", "maize", "potato" -> 4.5;
      case "jowar", "groundnut" -> 3.5;
      default -> 4.0;
    };
  }

  private static L10n note(String crop, boolean wetSoil, boolean rainToday, String method, boolean hasSensor) {
    if (wetSoil) {
      return L10n.of(
          "Latest soil sensor indicates adequate moisture (>=70%). Skip watering today.",
          "मिट्टी सेंसर अभी नम है (>=70%)। आज सिंचाई टालें।",
          "माती सेंसर पुरेसा ओलावा (>=70%) दाखवत आहे. आज पाणी देऊ नका.");
    }
    if (rainToday) {
      return L10n.of(
          "Expected rain (>=10mm) covers today's crop demand. Recheck soil after rain.",
          "संभावित बारिश (>=10मिमी) आज की पानी की जरूरत पूरी करेगी।",
          "अपेक्षित पाऊस (>=10मिमी) आजची पाण्याची गरज पूर्ण करेल.");
    }
    if ("flood".equals(method) || "basin".equals(method) || "border".equals(method)) {
      return L10n.of(
          "Surface methods lose moisture to runoff/evaporation. Converting to inline or surface drip saves substantial water for " + crop + ".",
          "सतही सिंचाई में पानी वाष्पीकरण से अधिक खर्च होता है। ड्रिप अपनाने से पानी की भारी बचत होती है।",
          "पारंपरिक सिंचनात पाणी जास्त लागते. ठिबक सिंचनाने मोठी पाणी बचत होते.");
    }
    return L10n.of(
        (hasSensor ? "Sensor-adjusted schedule: " : "Weather-adjusted plan: ")
            + "irrigate early morning to minimize evaporation losses.",
        (hasSensor ? "सेंसर आधारित समय: " : "मौसम आधारित योजना: ")
            + "वाष्पीकरण बचाने के लिए सुबह जल्दी सिंचाई करें।",
        (hasSensor ? "सेंसरनुसार वेळापत्रक: " : "हवामानानुसार नियोजन: ")
            + "बाष्पीभवन टाळण्यासाठी पहाटे सिंचन करा.");
  }
}
