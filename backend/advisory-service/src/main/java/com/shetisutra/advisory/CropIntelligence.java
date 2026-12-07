package com.shetisutra.advisory;

import com.shetisutra.common.L10n;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class CropIntelligence {
  private CropIntelligence() {}

  private record CropProfile(
      String id,
      L10n name,
      List<String> seasons,
      List<String> soils,
      String waterNeed,
      int maturityDays,
      int costPerAcreInr,
      String yieldRangeQtlPerAcre,
      String revenueRangeInr,
      String riskLevel,
      String family) {}

  private static final List<CropProfile> PROFILES = List.of(
      new CropProfile("onion", L10n.of("Onion", "प्याज", "कांदा"),
          List.of("rabi", "kharif"), List.of("loam", "black_cotton", "red"), "moderate",
          120, 32000, "80–110 qtl", "₹95,000–₹1,65,000", "Medium (price swings)", "allium"),
      new CropProfile("tomato", L10n.of("Tomato", "टमाटर", "टोमॅटो"),
          List.of("rabi", "kharif", "zaid"), List.of("loam", "red", "sandy"), "moderate",
          105, 45000, "110–150 qtl", "₹1,10,000–₹1,90,000", "Medium-High (pest & price)", "solanaceae"),
      new CropProfile("soybean", L10n.of("Soybean", "सोयाबीन", "सोयाबीन"),
          List.of("kharif"), List.of("black_cotton", "loam", "clay"), "low",
          100, 14000, "8–12 qtl", "₹38,000–₹58,000", "Low-Medium", "legume"),
      new CropProfile("cotton", L10n.of("Cotton", "कपास", "कापूस"),
          List.of("kharif"), List.of("black_cotton", "clay"), "moderate",
          165, 24000, "9–13 qtl", "₹60,000–₹92,000", "Medium (bollworm/rain)", "malvaceae"),
      new CropProfile("wheat", L10n.of("Wheat", "गेहूँ", "गहू"),
          List.of("rabi"), List.of("loam", "clay", "black_cotton"), "moderate",
          120, 16000, "16–22 qtl", "₹40,000–₹56,000", "Low (stable MSP)", "cereal"),
      new CropProfile("jowar", L10n.of("Sorghum (Jowar)", "ज्वार", "ज्वारी"),
          List.of("rabi", "kharif"), List.of("black_cotton", "sandy", "red", "loam"), "low",
          110, 11000, "10–14 qtl", "₹32,000–₹46,000", "Low (drought tolerant)", "cereal"),
      new CropProfile("sugarcane", L10n.of("Sugarcane", "गन्ना", "ऊस"),
          List.of("annual", "kharif", "rabi"), List.of("black_cotton", "loam", "clay"), "high",
          365, 58000, "420–550 qtl", "₹1,35,000–₹1,80,000", "Low-Medium (high water)", "cereal"),
      new CropProfile("maize", L10n.of("Maize", "मक्का", "मका"),
          List.of("kharif", "rabi", "zaid"), List.of("loam", "red", "sandy"), "moderate",
          105, 15000, "20–28 qtl", "₹44,000–₹62,000", "Low-Medium", "cereal"),
      new CropProfile("rice", L10n.of("Rice (Paddy)", "धान", "भात"),
          List.of("kharif"), List.of("clay", "loam"), "high",
          125, 22000, "18–25 qtl", "₹42,000–₹60,000", "Medium (water intensive)", "cereal"),
      new CropProfile("grape", L10n.of("Grape", "अंगूर", "द्राक्ष"),
          List.of("annual", "rabi"), List.of("loam", "red", "black_cotton"), "moderate",
          150, 95000, "70–95 qtl", "₹2,40,000–₹3,80,000", "High (weather sensitive)", "vitaceae"),
      new CropProfile("potato", L10n.of("Potato", "आलू", "बटाटा"),
          List.of("rabi", "kharif"), List.of("loam", "sandy"), "moderate",
          100, 38000, "80–110 qtl", "₹90,000–₹1,45,000", "Medium", "solanaceae"),
      new CropProfile("chilli", L10n.of("Chilli", "मिर्च", "मिरची"),
          List.of("kharif", "rabi", "zaid"), List.of("loam", "black_cotton", "red"), "moderate",
          135, 34000, "18–26 qtl", "₹1,05,000–₹1,70,000", "Medium (thrips/mites)", "solanaceae"),
      new CropProfile("turmeric", L10n.of("Turmeric", "हल्दी", "हळद"),
          List.of("kharif", "annual"), List.of("loam", "red", "black_cotton"), "moderate",
          240, 62000, "20–30 qtl (dry)", "₹1,45,000–₹2,30,000", "Low-Medium", "zingiberaceae"),
      new CropProfile("groundnut", L10n.of("Groundnut", "मूंगफली", "भुईमूग"),
          List.of("kharif", "zaid"), List.of("sandy", "loam", "red"), "low",
          115, 19000, "8–12 qtl", "₹48,000–₹72,000", "Low-Medium", "legume"));

  public static List<Map<String, Object>> recommendCrops(
      String soil, String season, String water, String previousCrop, String district) {
    String soilId = norm(soil, "loam");
    String seasonId = norm(season, currentSeason());
    String waterId = norm(water, "moderate");
    String prevId = norm(previousCrop, "");
    String prevFamily = familyOf(prevId);

    List<Map<String, Object>> ranked = new ArrayList<>();
    for (CropProfile p : PROFILES) {
      int score = 50;
      if (p.seasons().contains(seasonId) || p.seasons().contains("annual")) score += 20;
      else score -= 20;

      if (p.soils().contains(soilId)) score += 15;
      if (waterMatches(p.waterNeed(), waterId)) score += 12;
      else if ("low".equals(waterId) && "high".equals(p.waterNeed())) score -= 25;

      boolean goodRotation = !prevId.isBlank() && !prevId.equals(p.id()) && !prevFamily.equals(p.family());
      if (goodRotation) {
        score += 10;
        if ("legume".equals(p.family())) score += 5; // Nitrogen fixation bonus
      } else if (prevId.equals(p.id())) {
        score -= 18;
      }

      score = Math.max(20, Math.min(98, score));
      Map<String, Object> row = new LinkedHashMap<>();
      row.put("crop", p.id());
      row.put("name", p.name());
      row.put("suitabilityScore", score);
      row.put("season", seasonId);
      row.put("waterNeed", p.waterNeed());
      row.put("maturityDays", p.maturityDays());
      row.put("estimatedInvestmentPerAcre", p.costPerAcreInr());
      row.put("expectedYieldPerAcre", p.yieldRangeQtlPerAcre());
      row.put("potentialRevenuePerAcre", p.revenueRangeInr());
      row.put("risk", p.riskLevel());
      row.put("goodRotation", goodRotation);
      row.put("rotationNote", rotationNote(p, prevId, prevFamily, district));
      ranked.add(row);
    }

    ranked.sort(Comparator.comparingInt((Map<String, Object> m) -> (Integer) m.get("suitabilityScore")).reversed());
    return ranked.subList(0, Math.min(5, ranked.size()));
  }

  public static Map<String, Object> evaluateSoil(
      Double ph, Double ec, Double oc, Double n, Double p, Double k, String crop) {
    List<String> en = new ArrayList<>();
    List<String> hi = new ArrayList<>();
    List<String> mr = new ArrayList<>();

    String phStatus = "Optimal";
    if (ph != null) {
      if (ph < 6.0) {
        phStatus = "Acidic";
        en.add("Soil is acidic (pH " + ph + "): apply agricultural lime and farmyard compost before sowing.");
        hi.add("मिट्टी अम्लीय है (pH " + ph + "): बुवाई से पहले कृषि चूना और गोबर खाद मिलाएँ।");
        mr.add("माती आम्लधर्मी आहे (pH " + ph + "): पेरणीपूर्वी कृषी चुना व शेणखत मिसळा.");
      } else if (ph > 7.8) {
        phStatus = "Alkaline";
        en.add("Soil is alkaline (pH " + ph + "): incorporate gypsum, green manure, and chelated zinc/iron.");
        hi.add("मिट्टी क्षारीय है (pH " + ph + "): जिप्सम, हरी खाद और जिंक/आयरन मिलाएँ।");
        mr.add("माती क्षारयुक्त आहे (pH " + ph + "): जिप्सम, हिरवळीचे खत व झिंक/लोह वापरा.");
      } else {
        en.add("Soil pH (" + ph + ") is neutral and ideal for nutrient uptake.");
        hi.add("मिट्टी का pH (" + ph + ") संतुलित और पोषण के लिए उत्तम है।");
        mr.add("मातीचा सामू (" + ph + ") संतुलित असून अन्नद्रव्य शोषणासाठी उत्तम आहे.");
      }
    }

    String nStatus = band(n, 280, 560);
    String pStatus = band(p, 11, 25);
    String kStatus = band(k, 120, 280);
    String ocStatus = band(oc, 0.5, 0.75);

    if ("Low".equals(nStatus)) {
      en.add("Nitrogen is low: split urea/ammonium sulfate doses and add compost or legume rotation.");
      hi.add("नाइट्रोजन कम है: यूरिया किस्तों में दें और कंपोस्ट या दलहनी फसल चक्र अपनाएँ।");
      mr.add("नत्र कमी आहे: युरियाचे हप्ते विभागून द्या आणि कंपोस्ट किंवा कडधान्य फेरपालट करा.");
    }
    if ("Low".equals(pStatus)) {
      en.add("Phosphorus is low: apply basal SSP or DAP mixed with PSB biofertilizer.");
      hi.add("फॉस्फोरस कम है: बुवाई पर SSP या DAP के साथ PSB जैव-उर्वरक दें।");
      mr.add("स्फुरद कमी आहे: पेरणीवेळी एसएसपी किंवा डीएपी सोबत पीएसबी जिवाणू खत द्या.");
    }
    if ("Low".equals(kStatus)) {
      en.add("Potassium is low: supplement with MOP (Muriate of Potash) to boost fruit quality and disease tolerance.");
      hi.add("पोटाश कम है: गुणवत्ता और रोग प्रतिरोध के लिए MOP (पोटाश) दें।");
      mr.add("पालाश कमी आहे: गुणवत्ता व रोगप्रतिकारक शक्तीसाठी एमओपी (पालाश) द्या.");
    }
    if ("Low".equals(ocStatus)) {
      en.add("Organic carbon is low: add 4–5 tonnes/acre well-rotted FYM or vermicompost.");
      hi.add("जैविक कार्बन कम है: प्रति एकड़ 4–5 टन गोबर खाद या वर्मीकंपोस्ट मिलाएँ।");
      mr.add("सेंद्रिय कर्ब कमी आहे: एकरी ४–५ टन कुजलेले शेणखत किंवा गांडूळखत मिसळा.");
    }
    if (ec != null && ec > 1.0) {
      en.add("Electrical conductivity (" + ec + " dS/m) indicates salinity stress: flush with good water and improve drainage.");
      hi.add("EC (" + ec + " dS/m) लवणता दर्शाता है: अच्छी जलनिकासी और हल्की सिंचाई से सुधारें।");
      mr.add("क्षारता (" + ec + " dS/m) जास्त आहे: चांगला निचरा ठेवा व स्वच्छ पाण्याने निचरा करा.");
    }
    if (en.isEmpty()) {
      en.add("Enter pH, NPK, or organic carbon values to generate soil-health-card recommendations.");
      hi.add("सिफारिश पाने के लिए pH, NPK या जैविक कार्बन मान दर्ज करें।");
      mr.add("शिफारशी मिळवण्यासाठी pH, NPK किंवा सेंद्रिय कर्ब मूल्ये भरा.");
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", norm(crop, "onion"));
    body.put("statuses", Map.of(
        "ph", phStatus,
        "nitrogen", nStatus,
        "phosphorus", pStatus,
        "potassium", kStatus,
        "organicCarbon", ocStatus));
    body.put("recommendation", L10n.of(String.join(" ", en), String.join(" ", hi), String.join(" ", mr)));
    return body;
  }

  public static Map<String, Object> predictHarvest(String crop, String variety, LocalDate sowingDate, Double avgTempC) {
    String cropId = norm(crop, "onion");
    CropProfile profile = PROFILES.stream()
        .filter(p -> p.id().equals(cropId))
        .findFirst()
        .orElse(PROFILES.get(0));

    LocalDate sown = sowingDate != null ? sowingDate : LocalDate.now().minusDays(35);
    int baseDays = profile.maturityDays();
    // Warmer temps slightly accelerate maturity; cooler temps slow by a few days
    int tempShift = avgTempC == null ? 0 : (avgTempC >= 33 ? -6 : (avgTempC <= 20 ? 7 : 0));
    int adjustedDays = Math.max(60, baseDays + tempShift);

    long elapsed = Math.max(0, ChronoUnit.DAYS.between(sown, LocalDate.now()));
    int pct = (int) Math.min(100, Math.round((elapsed * 100.0) / adjustedDays));
    LocalDate expectedDate = sown.plusDays(adjustedDays);
    long daysRemaining = ChronoUnit.DAYS.between(LocalDate.now(), expectedDate);

    String stage;
    String nextStage;
    if (pct < 16) {
      stage = "sowing";
      nextStage = "vegetative";
    } else if (pct < 48) {
      stage = "vegetative";
      nextStage = "flowering";
    } else if (pct < 72) {
      stage = "flowering";
      nextStage = "fruiting";
    } else if (pct < 90) {
      stage = "fruiting";
      nextStage = "harvest";
    } else {
      stage = "harvest";
      nextStage = "harvest";
    }

    String tempNoteEn = tempShift == 0 ? "normal thermal pace" : (tempShift < 0 ? "accelerated by warm weather (-6d)" : "extended by cooler weather (+7d)");
    L10n explanation = L10n.of(
        "Calculated from sowing date " + sown + ": " + elapsed + " days elapsed of " + adjustedDays
            + "-day " + cropId + " maturity cycle (" + tempNoteEn + ").",
        "बुवाई तिथि " + sown + " से गणना: " + cropId + " के " + adjustedDays + "-दिवसीय चक्र में से "
            + elapsed + " दिन पूरे (" + pct + "%)।",
        "पेरणी दिनांक " + sown + " वरून गणना: " + cropId + " च्या " + adjustedDays + " दिवसांच्या चक्रापैकी "
            + elapsed + " दिवस पूर्ण (" + pct + "%).");

    L10n advice;
    if (daysRemaining <= 0) {
      advice = L10n.of(
          "Harvest window is active now! Check crop maturity signs and arrange dry storage/mandi transport.",
          "कटाई का समय आ गया है! फसल परिपक्वता जांचें और सूखे भंडारण/मंडी परिवहन की तैयारी करें।",
          "काढणीचा कालावधी सुरू झाला आहे! पक्वता तपासून कोरड्या साठवणुकीची व बाजाराची तयारी करा.");
    } else if (daysRemaining <= 15) {
      advice = L10n.of(
          "Harvest in ~" + daysRemaining + " days. Stop chemical sprays (follow pre-harvest interval) and reduce irrigation.",
          "लगभग " + daysRemaining + " दिनों में कटाई। रासायनिक छिड़काव बंद करें और सिंचाई कम करें।",
          "सुमारे " + daysRemaining + " दिवसांत काढणी होईल. रासायनिक फवारणी थांबवा व पाणी कमी करा.");
    } else {
      advice = L10n.of(
          "Currently in " + stage + " stage (~" + daysRemaining + " days to harvest). Maintain balanced nutrition and scouting.",
          "अभी " + stage + " अवस्था है (कटाई में ~" + daysRemaining + " दिन)। संतुलित पोषण और निगरानी रखें।",
          "सध्या " + stage + " अवस्था सुरू आहे (काढणीस ~" + daysRemaining + " दिवस). संतुलित खत व पाहणी सुरू ठेवा.");
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropId);
    body.put("variety", variety == null ? "" : variety);
    body.put("sowingDate", sown.toString());
    body.put("estimatedDaysToMaturity", adjustedDays);
    body.put("daysElapsed", elapsed);
    body.put("daysRemaining", Math.max(0, daysRemaining));
    body.put("progressPct", pct);
    body.put("currentStage", stage);
    body.put("nextStage", nextStage);
    body.put("progressExplanation", explanation);
    body.put("windowStart", expectedDate.minusDays(4).toString());
    body.put("windowEnd", expectedDate.plusDays(6).toString());
    body.put("expectedHarvestDate", expectedDate.toString());
    body.put("guidance", advice);
    return body;
  }

  public static Map<String, Object> answerQuestion(
      String question,
      String crop,
      String soil,
      Double rainMm,
      Double tempMax,
      Double profit,
      String irrigationSummary,
      SoilTestRecord latestSoil) {
    return answerQuestion(question, crop, soil, rainMm, tempMax, profit, irrigationSummary, latestSoil, null, null, null);
  }

  public static Map<String, Object> answerQuestion(
      String question,
      String crop,
      String soil,
      Double rainMm,
      Double tempMax,
      Double profit,
      String irrigationSummary,
      SoilTestRecord latestSoil,
      Double acres,
      String district,
      String stage) {
    String q = norm(question, "");
    String cropId = norm(crop, "onion");
    String soilId = norm(soil, "loam");
    String stageId = norm(stage, "vegetative");
    Map<String, Object> adv = AdvisoryCatalog.advise(cropId, "general", stageId, soilId, district, rainMm, tempMax, latestSoil);
    String areaLabel = acres != null ? (acres + " acres") : "your farm";
    String locLabel = (district != null && !district.isBlank()) ? " in " + district : "";

    String route = "/advisory";
    L10n answer;
    if (q.contains("drip") && q.contains("sprinkler") || (q.contains("ठिबक") && q.contains("तुषार"))) {
      route = "/irrigation";
      answer = L10n.of(
          "Drip delivers water directly at the root zone (85–95% efficiency, ideal for row/horticulture crops like onion, tomato, sugarcane, grape). Sprinkler wets the full canopy (70–75% efficiency, suited for close-spaced wheat, soybean, groundnut). Reference: ICAR / PMKSY guidelines.",
          "ड्रिप सिंचाई सीधे जड़ क्षेत्र में पानी देती है (85–95% दक्षता, प्याज, टमाटर, गन्ना के लिए श्रेष्ठ)। स्प्रिंकलर गेहूँ, सोयाबीन व मूंगफली जैसी फसलों के लिए उपयुक्त है। (संदर्भ: ICAR / PMKSY)",
          "ठिबक सिंचन थेट मुळांशी पाणी देते (८५–९५% कार्यक्षमता; कांदा, टोमॅटो, ऊस, द्राक्षासाठी उत्तम). तुषार सिंचन गहू, सोयाबीन, भुईमुगासाठी योग्य आहे. (संदर्भ: ICAR / PMKSY)");
    } else if (q.contains("plant") || q.contains("sow") || q.contains("transpl") || q.contains("लागवड") || q.contains("बुवाई") || q.contains("पेरणी")) {
      route = "/planting";
      answer = L10n.of(
          "For " + cropId + " on " + soilId.replace('_', ' ') + " soil (" + areaLabel + "), raised-bed or ridge-and-furrow planting improves drainage and root aeration. Open Planting Methods for exact row/plant spacing (MPKV / ICAR norms).",
          cropId + " की " + soilId.replace('_', ' ') + " मिट्टी में खेती के लिए मेड़-नाली (Ridge & Furrow) या उठी हुई क्यारी विधि जलनिकास और जड़ विकास के लिए श्रेष्ठ है। सटीक दूरी के लिए रोपण विधियाँ देखें।",
          cropId + " साठी गादीवाफा किंवा सरी-वरंबा पद्धतीमुळे निचरा व मुळांची वाढ उत्तम होते. अचूक अंतरासाठी लागवड पद्धती पहा.");
    } else if (q.contains("best") && q.contains("irrigat")) {
      route = "/irrigation";
      answer = L10n.of(
          "For " + cropId + " on " + soilId.replace('_', ' ') + " soil" + locLabel + ", inline drip irrigation is generally best because it cuts evaporation losses by 40–55% compared to flood irrigation and supports fertigation.",
          cropId + " और " + soilId.replace('_', ' ') + " मिट्टी के लिए इनलाइन ड्रिप सिंचाई सर्वोत्तम है—यह बाढ़ सिंचाई से 40–55% पानी बचाती है।",
          cropId + " व " + soilId.replace('_', ' ') + " जमिनीसाठी इनलाइन ठिबक सिंचन सर्वोत्तम आहे—यामुळे पाण्याची ४०–५५% बचत होते.");
    } else if (q.contains("soil health") || q.contains("improve soil") || q.contains("सुपीकता") || q.contains("मिट्टी सुधार")) {
      route = "/advisory";
      answer = L10n.of(
          "To improve soil health: test soil every 2 years, apply 4–5 tonnes well-decomposed FYM/compost per acre before sowing, incorporate crop residue instead of burning, and rotate with legumes like soybean/groundnut (ICAR Soil Health guidelines).",
          "मिट्टी सुधार के लिए हर 2 साल में मिट्टी जांच कराएं, बुवाई से पहले 4–5 टन सड़ी गोबर खाद/कम्पोस्ट डालें, और दलहन के साथ फसल चक्र अपनाएं।",
          "मातीचे आरोग्य सुधारण्यासाठी दर २ वर्षांनी माती परीक्षण करा, एकरी ४–५ टन कुजलेले शेणखत द्या आणि कडधान्यांसोबत पीक फेरपालट करा.");
    } else if (q.contains("reduce") && q.contains("cost") || q.contains("कमी खर्च") || q.contains("लागत कम")) {
      route = "/finance";
      answer = L10n.of(
          "Lower cultivation cost by: (1) testing soil before buying NPK, (2) mulching + drip to cut weeding & water labour, (3) applying fertilizer in 2–3 splits, and (4) tracking expenses crop-wise in Farm Finance.",
          "खेती लागत घटाने के लिए मिट्टी जांच अनुसार खाद डालें, मल्चिंग व ड्रिप से निराई-सिंचाई खर्च बचाएं, और वित्त खाते में फसल-वार खर्च ट्रैक करें।",
          "खर्च कमी करण्यासाठी माती परीक्षणानुसार खत द्या, ठिबक व आच्छादन वापरा आणि हिशोब विभागात खर्च नोंदवा.");
    } else if (q.contains("water") || q.contains("irrigat") || q.contains("पाणी") || q.contains("सिंचन") || q.contains("पानी") || q.contains("सिंचाई")) {
      route = "/irrigation";
      L10n irr = (L10n) adv.get("irrigation");
      String extraEn = irrigationSummary != null && !irrigationSummary.isBlank() ? " Plan: " + irrigationSummary : "";
      answer = L10n.of(irr.en() + extraEn, irr.hi(), irr.mr());
    } else if (q.contains("rain") || q.contains("weather") || q.contains("पाऊस") || q.contains("हवामान") || q.contains("बारिश") || q.contains("मौसम")) {
      route = "/weather";
      String rainNoteEn = rainMm != null && rainMm >= 10
          ? "Rain (" + Math.round(rainMm) + " mm) is expected — postpone spraying and skip irrigation."
          : "No heavy rain signal detected right now; check the 7-day GPS forecast before spraying.";
      String rainNoteHi = rainMm != null && rainMm >= 10
          ? "बारिश (" + Math.round(rainMm) + " मिमी) संभावित है — छिड़काव और सिंचाई टालें।"
          : "अभी भारी बारिश का संकेत नहीं है; छिड़काव से पहले 7-दिन का पूर्वानुमान देखें।";
      String rainNoteMr = rainMm != null && rainMm >= 10
          ? "पाऊस (" + Math.round(rainMm) + " मिमी) अपेक्षित आहे — फवारणी व पाणी थांबवा."
          : "सध्या जोरदार पावसाचा इशारा नाही; फवारणीपूर्वी ७ दिवसांचा हवामान अंदाज पहा.";
      answer = L10n.of(rainNoteEn, rainNoteHi, rainNoteMr);
    } else if (q.contains("profit") || q.contains("expense") || q.contains("money") || q.contains("नफा") || q.contains("हिशोब") || q.contains("मुनाफा")) {
      route = "/finance";
      if (profit != null) {
        answer = L10n.of(
            "Your recorded net farm balance is ₹" + Math.round(profit) + ". Open Finance to inspect crop-wise costs and cost per acre.",
            "आपका दर्ज शुद्ध कृषि लाभ ₹" + Math.round(profit) + " है। फसल-वार खर्च देखने के लिए वित्त खोलें।",
            "तुमचा नोंदवलेला निव्वळ नफा ₹" + Math.round(profit) + " आहे. पिकानुसार खर्च पाहण्यासाठी हिशोब उघडा.");
      } else {
        answer = L10n.of(
            "No financial entries are recorded yet. Add your seed, fertilizer, and harvest entries in Finance to calculate profit.",
            "अभी कोई वित्तीय प्रविष्टि दर्ज नहीं है। लाभ जानने के लिए वित्त में खर्च और आय जोड़ें।",
            "अद्याप कोणताही आर्थिक हिशोब नोंदवला नाही. नफा पाहण्यासाठी खर्च व उत्पन्न नोंदवा.");
      }
    } else if (q.contains("fertil") || q.contains("urea") || q.contains("खत") || q.contains("खाद") || q.contains("soil") || q.contains("माती")) {
      route = "/advisory";
      answer = (L10n) adv.get("fertilizer");
    } else if (q.contains("scheme") || q.contains("pm-kisan") || q.contains("subsidy") || q.contains("योजना") || q.contains("अनुदान")) {
      route = "/schemes";
      answer = L10n.of(
          "You can check PM-KISAN, Namo Shetkari, PMFBY insurance, and PMKSY drip subsidy eligibility and deadlines in Government Schemes.",
          "सरकारी योजनाओं में पीएम-किसान, नमो शेतकरी, फसल बीमा और ड्रिप सब्सिडी की पात्रता और अंतिम तिथि देखें।",
          "शासकीय योजनांमध्ये पीएम-किसान, नमो शेतकरी, पीक विमा व ठिबक अनुदानाची पात्रता व अंतिम तारीख पहा.");
    } else if (q.contains("price") || q.contains("market") || q.contains("mandi") || q.contains("बाजार") || q.contains("भाव") || q.contains("मंडी")) {
      route = "/marketplace";
      answer = L10n.of(
          "Open Market Intelligence to check local mandi logs, calculate transport cost, or connect an AGMARKNET API key for live feeds.",
          "मंडी भाव लॉग देखने और परिवहन खर्च निकालने के लिए किसान बाज़ार खोलें।",
          "बाजारभाव व वाहतूक खर्च पाहण्यासाठी बाजारपेठ उघडा.");
    } else {
      L10n fert = (L10n) adv.get("fertilizer");
      L10n prev = (L10n) adv.get("prevention");
      answer = L10n.of(fert.en() + " " + prev.en(), fert.hi() + " " + prev.hi(), fert.mr() + " " + prev.mr());
    }

    return Map.of("crop", cropId, "route", route, "answer", answer);
  }

  private static L10n rotationNote(CropProfile p, String prevId, String prevFamily, String district) {
    if (!prevId.isBlank() && prevId.equals(p.id())) {
      return L10n.of(
          "Repeating " + p.id() + " consecutively increases soil-borne disease; rotate with a legume or cereal.",
          "लगातार वही फसल लेने से मिट्टी जनित रोग बढ़ते हैं; दलहन या अनाज से फसल चक्र अपनाएँ।",
          "सलग तेच पीक घेतल्याने जमिनीतील रोग वाढतात; कडधान्य किंवा तृणधान्याची फेरपालट करा.");
    }
    if ("legume".equals(p.family())) {
      return L10n.of(
          "Strong rotation choice after " + (prevId.isBlank() ? "cereal/vegetable" : prevId) + ": fixes atmospheric nitrogen and restores soil health.",
          "दलहनी फसल चक्र के लिए उत्तम: मिट्टी में प्राकृतिक नाइट्रोजन बढ़ाती है।",
          "फेरपालटीसाठी उत्तम पर्याय: हवेतील नत्र जमिनीत स्थिर करून सुपीकता वाढवते.");
    }
    String loc = (district != null && !district.isBlank()) ? " in " + district : "";
    return L10n.of(
        "Breaks pest cycle from " + (prevFamily.isBlank() ? "previous crop" : prevFamily) + " and fits local soil/water conditions" + loc + ".",
        "पिछली फसल के कीट चक्र को तोड़ती है और स्थानीय मिट्टी-पानी के अनुकूल है।",
        "मागील पिकातील कीड-रोगांची साखळी तोडते व स्थानिक माती-पाण्यास अनुकूल आहे.");
  }

  private static String familyOf(String cropId) {
    return PROFILES.stream()
        .filter(p -> p.id().equals(cropId))
        .map(CropProfile::family)
        .findFirst()
        .orElse("");
  }

  private static boolean waterMatches(String need, String available) {
    if ("high".equals(available)) return true;
    if ("moderate".equals(available)) return !"high".equals(need);
    return "low".equals(need);
  }

  private static String band(Double val, double lowMax, double highMin) {
    if (val == null) return "Not tested";
    if (val < lowMax) return "Low";
    if (val > highMin) return "High";
    return "Medium";
  }

  private static String currentSeason() {
    int m = LocalDate.now().getMonthValue();
    if (m >= 6 && m <= 10) return "kharif";
    if (m >= 11 || m <= 2) return "rabi";
    return "zaid";
  }

  private static String norm(String v, String fallback) {
    return v == null || v.isBlank() ? fallback : v.trim().toLowerCase(Locale.ROOT);
  }
}
