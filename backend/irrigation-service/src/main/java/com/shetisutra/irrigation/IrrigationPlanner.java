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
    String cropId = crop == null ? "onion" : crop.toLowerCase();
    String soilId = soil == null ? "loam" : soil.toLowerCase();
    String methodId = method == null ? "drip" : method.toLowerCase();
    double soilFactor = switch (soilId) {
      case "sandy" -> 1.15;
      case "clay" -> 0.85;
      default -> 1.0;
    };
    double methodFactor = "flood".equals(methodId) ? 1.35 : 1.0;
    double mm = mmPerDay(cropId) * soilFactor * methodFactor;
    double liters = mm * Math.max(acres, 0.1) * 4046.86;
    boolean wetSoil = moisture != null && moisture >= 70;
    boolean rainToday = rainMm != null && rainMm >= 10;
    List<Map<String, Object>> schedule = new ArrayList<>();
    for (int i = 0; i < 7; i++) {
      boolean skip = (i == 0 && (wetSoil || rainToday)) || (i == 1 && rainToday);
      Map<String, Object> day = new LinkedHashMap<>();
      day.put("date", LocalDate.now().plusDays(i).toString());
      day.put("action", skip ? "skip" : "irrigate");
      day.put("liters", skip ? 0 : Math.round(liters));
      schedule.add(day);
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropId);
    body.put("soil", soilId);
    body.put("method", methodId);
    body.put("areaAcres", acres);
    body.put("millimetresPerDay", Math.round(mm * 10) / 10.0);
    body.put("litersPerIrrigation", Math.round(liters));
    body.put("schedule", schedule);
    body.put("note", note(cropId, wetSoil, rainToday, methodId));
    return body;
  }

  private static double mmPerDay(String crop) {
    return switch (crop) {
      case "sugarcane" -> 7.0;
      case "rice" -> 8.0;
      case "cotton", "tomato" -> 5.0;
      case "grape", "maize" -> 4.5;
      case "jowar" -> 3.5;
      default -> 4.0;
    };
  }

  private static L10n note(String crop, boolean wetSoil, boolean rainToday, String method) {
    if (wetSoil) {
      return L10n.of(
          "The latest soil sensor is already moist. Skip watering today.",
          "मिट्टी सेंसर अभी नम है। आज पानी न दें।",
          "मातीचा सेंसर ओला आहे. आज पाणी देऊ नका.");
    }
    if (rainToday) {
      return L10n.of(
          "Expected rain covers the next irrigation. Recheck the soil after it stops.",
          "संभावित बारिश अगली सिंचाई की जगह ले लेगी। रुकने के बाद मिट्टी फिर देखें।",
          "अपेक्षित पाऊस पुढचे पाणी भागवेल. थांबल्यावर माती पुन्हा तपासा.");
    }
    if ("flood".equals(method)) {
      return L10n.of(
          "Flood irrigation needs more water because a lot is lost. Drip would cut this volume for " + crop + ".",
          "बाढ़ सिंचाई में पानी अधिक लगता है। " + crop + " पर ड्रिप यह मात्रा घटा देगी।",
          "पूर सिंचनाने पाणी जास्त लागते. " + crop + "ला ठिबक वापरल्यास ही मात्रा कमी होईल.");
    }
    return L10n.of(
        "Apply this volume at the root in the morning. Skip the day if the soil is damp at finger depth.",
        "यह मात्रा सुबह जड़ में दें। एक उंगली गहराई पर नमी हो तो वह दिन छोड़ दें।",
        "ही मात्रा पहाटे मुळाशी द्या. बोटाएवढ्या खोलीवर ओलावा असेल तर तो दिवस वगळा.");
  }
}
