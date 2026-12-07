package com.shetisutra.advisory;

import com.shetisutra.common.L10n;
import java.util.LinkedHashMap;
import java.util.Map;

final class AdvisoryCatalog {
  private AdvisoryCatalog() {}

  static Map<String, Object> advise(
      String crop,
      String issue,
      String stage,
      String soil,
      String district,
      Double rainMm,
      Double tempMax,
      SoilTestRecord latestSoil) {
    String cropId = normalize(crop, "onion");
    String issueId = normalize(issue, "general");
    String stageId = normalize(stage, "vegetative");
    String soilId = normalize(soil, "loam");

    L10n cropName = CROPS.getOrDefault(cropId, CROPS.get("field"));
    L10n issueNote = ISSUES.getOrDefault(issueId, ISSUES.get("general"));
    L10n stageNote = STAGES.getOrDefault(stageId, STAGES.get("vegetative"));
    L10n fertilizer = personalizeFertilizer(
        FERTILIZER.getOrDefault(cropId, FERTILIZER.get("field")), soilId, latestSoil);
    L10n irrigation = personalizeIrrigation(
        IRRIGATION.getOrDefault(cropId, IRRIGATION.get("field")), soilId, rainMm, tempMax);
    L10n pesticide = buildPesticideAdvice(issueId, rainMm, tempMax);
    L10n maintenance = buildMaintenance(cropId, stageId, soilId, district);
    L10n prevention = buildPrevention(issueId, rainMm);

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropId);
    body.put("issue", issueId);
    body.put("stage", stageId);
    body.put("soil", soilId);
    body.put("district", district == null ? "" : district);
    body.put("personalized", true);
    body.put("title", L10n.of(
        cropName.en() + " advisory (" + stageId + ")",
        cropName.hi() + " सलाह (" + stageId + ")",
        cropName.mr() + " सल्ला (" + stageId + ")"));
    body.put("summary", join(cropName, issueNote));
    body.put("fertilizer", fertilizer);
    body.put("pesticide", pesticide);
    body.put("irrigation", irrigation);
    body.put("maintenance", maintenance);
    body.put("prevention", prevention);
    body.put("growth", stageNote);
    body.put("treatment", join(issueNote, stageNote));
    body.put("disclaimer", L10n.of(
        "Personalized guidance from crop stage, soil type, and weather. Confirm exact chemical doses with your local Krishi Sevak.",
        "यह फसल चरण, मिट्टी के प्रकार और मौसम पर आधारित सलाह है। सटीक मात्रा के लिए कृषि सेवक से पुष्टि करें।",
        "हा सल्ला पिकाची अवस्था, मातीचा प्रकार व हवामानावर आधारित आहे. अचूक प्रमाणासाठी कृषी सेवकांचा सल्ला घ्या."));
    return body;
  }

  static Map<String, Object> advise(String crop, String issue, String stage) {
    return advise(crop, issue, stage, "loam", null, null, null, null);
  }

  private static L10n personalizeFertilizer(L10n base, String soilId, SoilTestRecord soil) {
    String extraEn = "";
    String extraHi = "";
    String extraMr = "";
    if ("sandy".equals(soilId)) {
      extraEn += " Apply nutrients in 3–4 smaller splits on sandy soil to avoid leaching.";
      extraHi += " रेतीली मिट्टी में पोषक तत्व 3–4 छोटे हिस्सों में दें ताकि रिसाव न हो।";
      extraMr += " वालुकामय जमिनीत खते ३–४ लहान हप्त्यांत द्या जेणेकरून वाहून जाणार नाहीत.";
    } else if ("black_cotton".equals(soilId) || "clay".equals(soilId)) {
      extraEn += " Black/clay soils retain potash well; prioritize organic compost and drainage.";
      extraHi += " काली/चिकनी मिट्टी पोटाश रोकती है; जैविक खाद और जलनिकासी पर ध्यान दें।";
      extraMr += " काळी/चिकणमाती पालाश टिकवून ठेवते; सेंद्रिय खत व निचऱ्यावर भर द्या.";
    }
    if (soil != null) {
      if (soil.getPh() != null && soil.getPh() > 7.8) {
        extraEn += " Soil pH is alkaline (" + soil.getPh() + "): add gypsum/compost and chelated micronutrients.";
        extraHi += " मिट्टी क्षारीय है (pH " + soil.getPh() + "): जिप्सम/कंपोस्ट और सूक्ष्म पोषक तत्व दें।";
        extraMr += " माती क्षारयुक्त आहे (pH " + soil.getPh() + "): जिप्सम/कंपोस्ट व सूक्ष्म अन्नद्रव्ये द्या.";
      } else if (soil.getNitrogen() != null && soil.getNitrogen() < 240) {
        extraEn += " Soil report shows low Nitrogen (" + soil.getNitrogen() + " kg/ha): schedule split basal + top-dress N.";
        extraHi += " मिट्टी रिपोर्ट में नाइट्रोजन कम है (" + soil.getNitrogen() + " kg/ha): विभाजित नत्र दें।";
        extraMr += " माती तपासणीत नत्र कमी आहे (" + soil.getNitrogen() + " kg/ha): नत्राचे हप्ते वेळेवर द्या.";
      }
    }
    return L10n.of(base.en() + extraEn, base.hi() + extraHi, base.mr() + extraMr);
  }

  private static L10n personalizeIrrigation(L10n base, String soilId, Double rainMm, Double tempMax) {
    String extraEn = "";
    String extraHi = "";
    String extraMr = "";
    if (rainMm != null && rainMm >= 10) {
      extraEn += " Rainfall (" + Math.round(rainMm) + " mm) expected — skip next irrigation and open drainage channels.";
      extraHi += " बारिश (" + Math.round(rainMm) + " मिमी) संभावित — अगली सिंचाई टालें और नाली खोलें।";
      extraMr += " पाऊस (" + Math.round(rainMm) + " मिमी) अपेक्षित — पुढचे पाणी टाळा व निचरा चरी मोकळी ठेवा.";
    } else if (tempMax != null && tempMax >= 37) {
      extraEn += " High daytime heat (" + Math.round(tempMax) + "°C) — irrigate in early morning or evening.";
      extraHi += " अधिक गर्मी (" + Math.round(tempMax) + "°C) — सुबह या शाम को सिंचाई करें।";
      extraMr += " जास्त उष्णता (" + Math.round(tempMax) + "°C) — सकाळी लवकर किंवा संध्याकाळी पाणी द्या.";
    }
    if ("black_cotton".equals(soilId)) {
      extraEn += " Avoid over-irrigating black cotton soil to prevent root rot.";
      extraHi += " काली मिट्टी में अधिक पानी न भरें ताकि जड़ सड़न न हो।";
      extraMr += " काळ्या जमिनीत जास्त पाणी देऊ नका जेणेकरून मूळकुज होणार नाही.";
    }
    return L10n.of(base.en() + extraEn, base.hi() + extraHi, base.mr() + extraMr);
  }

  private static L10n buildPesticideAdvice(String issueId, Double rainMm, Double tempMax) {
    boolean avoidSpray = (rainMm != null && rainMm >= 10) || (tempMax != null && tempMax >= 38);
    if (issueId.equals("healthy") || issueId.equals("general")) {
      return L10n.of(
          "Spray only when pests or disease cross threshold. Prefer neem oil (1500 ppm) or sticky traps first.",
          "कीट या रोग सीमा से बढ़ने पर ही छिड़काव करें। पहले नीम तेल (1500 ppm) या स्टिकी ट्रैप अपनाएँ।",
          "कीड किंवा रोग पातळी ओलांडल्यावरच फवारणी करा. प्रथम निंबोळी अर्क किंवा चिकट सापळे वापरा.");
    }
    String weatherWarnEn = avoidSpray ? " Wait until rain/heat subsides before spraying." : " Spray in calm evening hours (4–6 PM).";
    String weatherWarnHi = avoidSpray ? " बारिश/गर्मी कम होने पर ही छिड़काव करें।" : " शांत शाम (4–6 बजे) को छिड़काव करें।";
    String weatherWarnMr = avoidSpray ? " पाऊस/उष्णता कमी झाल्यावरच फवारणी करा." : " शांत संध्याकाळी (४–६ वाजता) फवारणी करा.";
    return L10n.of(
        "Use a crop-labeled product targeted to " + issueId.replace('_', ' ') + ". Wear gloves and mask." + weatherWarnEn,
        issueId + " के लिए फसल-लेबल वाला उत्पाद चुनें। दस्ताने और मास्क पहनें।" + weatherWarnHi,
        issueId.replace('_', ' ') + " साठी पिकानुसार शिफारस केलेले औषध वापरा. हातमोजे व मास्क वापरा." + weatherWarnMr);
  }

  private static L10n buildMaintenance(String cropId, String stageId, String soilId, String district) {
    String loc = (district != null && !district.isBlank()) ? " in " + district : "";
    return L10n.of(
        "Keep rows weed-free during " + stageId + " stage for " + cropId + " (" + soilId.replace('_', ' ') + " soil" + loc + "). Check bunds and drip emitters weekly.",
        cropId + " की " + stageId + " अवस्था में निराई-गुड़ाई रखें और ड्रिप ड्रिपर साफ़ करें।",
        cropId + "च्या " + stageId + " अवस्थेत तण नियंत्रण ठेवा आणि ठिबक तोट्या तपासा.");
  }

  private static L10n buildPrevention(String issueId, Double rainMm) {
    if (rainMm != null && rainMm >= 15) {
      return L10n.of(
          "Humid rainy weather raises fungal risk. Ensure field drainage, widen spacing, and scout lower leaves daily.",
          "नमी वाले मौसम में फफूंद का जोखिम बढ़ता है। जलनिकासी रखें और रोज़ निचली पत्तियाँ देखें।",
          "पावसाळी दमट हवामानात बुरशीचा धोका वाढतो. पाण्याचा निचरा ठेवा व खालची पाने रोज तपासा.");
    }
    return L10n.of(
        "Rotate away from the same crop family next season, sanitize tools, and remove severely infected leaves early.",
        "अगले मौसम में फसल चक्र अपनाएँ, औज़ार साफ़ रखें और संक्रमित पत्तियाँ समय पर हटाएँ।",
        "पुढील हंगामात पिकांची फेरपालट करा, अवजारे स्वच्छ ठेवा आणि रोगट पाने वेळीच काढा.");
  }

  private static L10n join(L10n a, L10n b) {
    return L10n.of(a.en() + " " + b.en(), a.hi() + " " + b.hi(), a.mr() + " " + b.mr());
  }

  private static String normalize(String value, String fallback) {
    if (value == null || value.isBlank()) return fallback;
    return value.trim().toLowerCase();
  }

  private static final Map<String, L10n> CROPS = Map.ofEntries(
      Map.entry("onion", L10n.of("Onion", "प्याज", "कांदा")),
      Map.entry("tomato", L10n.of("Tomato", "टमाटर", "टोमॅटो")),
      Map.entry("cotton", L10n.of("Cotton", "कपास", "कापूस")),
      Map.entry("sugarcane", L10n.of("Sugarcane", "गन्ना", "ऊस")),
      Map.entry("soybean", L10n.of("Soybean", "सोयाबीन", "सोयाबीन")),
      Map.entry("wheat", L10n.of("Wheat", "गेहूँ", "गहू")),
      Map.entry("rice", L10n.of("Rice", "धान", "भात")),
      Map.entry("grape", L10n.of("Grape", "अंगूर", "द्राक्ष")),
      Map.entry("jowar", L10n.of("Sorghum", "ज्वार", "ज्वारी")),
      Map.entry("maize", L10n.of("Maize", "मक्का", "मका")),
      Map.entry("field", L10n.of("Field crop", "खेत की फसल", "शेतपीक")));

  private static final Map<String, L10n> FERTILIZER = Map.ofEntries(
      Map.entry("onion", L10n.of(
          "Apply well-rotted FYM/compost before transplanting, basal P & K, and split nitrogen at 30 and 45 DAT; stop heavy N before bulb maturity.",
          "रोपाई से पहले सड़ी गोबर खाद, बेसल P व K और 30-45 दिन पर नाइट्रोजन दें; कंद पकने पर नाइट्रोजन रोकें।",
          "लागवडीपूर्वी शेणखत, बेसल स्फुरद व पालाश द्या आणि ३० व ४५ दिवसांनी नत्राचे हप्ते द्या; कांदा पक्व होताना नत्र थांबवा.")),
      Map.entry("tomato", L10n.of(
          "Compost at transplanting, balanced NPK, and higher potash + calcium at flowering/fruit set to prevent blossom-end rot.",
          "रोपाई पर कंपोस्ट, संतुलित एनपीके और फूल/फल बनते समय पोटाश व कैल्शियम दें।",
          "लागवडीवेळी कंपोस्ट, संतुलित एनपीके आणि फुलोरा/फळधारणेवेळी पालाश व कॅल्शियम द्या.")),
      Map.entry("cotton", L10n.of(
          "Basal phosphorus and potash at sowing; split nitrogen up to square/flowering stage and add magnesium sulfate if leaves redden.",
          "बुवाई पर फॉस्फोरस व पोटाश और फूल अवस्था तक विभाजित नाइट्रोजन दें; पत्तियाँ लाल होने पर मैग्नीशियम सल्फेट दें।",
          "पेरणीवेळी स्फुरद व पालाश द्या, फुले येईपर्यंत नत्र विभागून द्या आणि पाने लाल झाल्यास मॅग्नेशियम सल्फेट वापरा.")),
      Map.entry("soybean", L10n.of(
          "Use Rhizobium + PSB seed treatment, basal DAP/SSP with sulfur (20 kg/ha), and avoid excess urea since soybean fixes nitrogen.",
          "राइजोबियम + पीएसबी बीजोपचार करें, बेसल एसएसपी व गंधक दें और अतिरिक्त यूरिया न डालें।",
          "रायझोबियम + पीएसबी बीजप्रक्रिया करा, एसएसपी व गंधक द्या आणि जास्त युरिया टाळा.")),
      Map.entry("wheat", L10n.of(
          "Apply half N plus full P & K at sowing, and remaining nitrogen after crown-root initiation (21 days) and tillering irrigations.",
          "बुवाई पर आधा नाइट्रोजन व पूरा P/K दें, शेष नाइट्रोजन 21 दिन (CRI) की सिंचाई पर दें।",
          "पेरणीवेळी अर्धे नत्र व पूर्ण स्फुरद/पालाश द्या, उर्वरित नत्र २१ दिवसांनी पहिल्या पाण्यासोबत द्या.")),
      Map.entry("rice", L10n.of(
          "Incorporate green manure/compost, apply basal P & K, and split nitrogen across transplanting, active tillering, and panicle initiation.",
          "हरी खाद/कंपोस्ट मिलाएँ और नाइट्रोजन रोपाई, कल्ले निकलने व बाली बनने पर तीन हिस्सों में दें।",
          "हिरवळीचे खत/कंपोस्ट मिसळा आणि नत्र लागवड, फुटवे व ओंबी अवस्थेत तीन हप्त्यांत द्या.")),
      Map.entry("grape", L10n.of(
          "Post-pruning compost with balanced NPK; boost potash and calcium during berry development based on petiole test.",
          "छंटाई के बाद कंपोस्ट व संतुलित खाद; दाने बनते समय पोटाश और कैल्शियम बढ़ाएँ।",
          "छाटणीनंतर कंपोस्ट व संतुलित खते द्या; मणी वाढीवेळी पालाश व कॅल्शियम वाढवा.")),
      Map.entry("sugarcane", L10n.of(
          "Trash mulching plus compost, and split nitrogen in 3–4 doses up to earthing-up along with drip/furrow irrigation.",
          "पत्ता मल्च और कंपोस्ट के साथ नाइट्रोजन 3–4 हिस्सों में मिट्टी चढ़ाने तक दें।",
          "पाचट आच्छादन व कंपोस्ट वापरून भरणीपर्यंत नत्र ३–४ हप्त्यांत विभागून द्या.")),
      Map.entry("jowar", L10n.of(
          "Basal NPK at sowing and one top-dress of nitrogen at 30–35 days when soil has moisture.",
          "बुवाई पर बेसल एनपीके और 30–35 दिन पर नमी रहने पर नाइट्रोजन की टॉप-ड्रेसिंग करें।",
          "पेरणीवेळी बेसल एनपीके आणि ३०–३५ दिवसांनी जमिनीत ओलावा असताना नत्राचा हप्ता द्या.")),
      Map.entry("maize", L10n.of(
          "Basal P, K, zinc sulfate, and split nitrogen at knee-high (25 days) and tasseling (45 days).",
          "बेसल P, K, जिंक सल्फेट और 25 व 45 दिन पर नाइट्रोजन की दो किस्तें दें।",
          "बेसल स्फुरद, पालाश, झिंक सल्फेट आणि २५ व ४५ दिवसांनी नत्राचे दोन हप्ते द्या.")),
      Map.entry("field", L10n.of(
          "Follow your Soil Health Card; combine compost with split nitrogen doses.",
          "मृदा स्वास्थ्य कार्ड के अनुसार कंपोस्ट और विभाजित नाइट्रोजन दें।",
          "माती आरोग्य पत्रिकेनुसार कंपोस्ट आणि नत्राचे हप्ते द्या.")));

  private static final Map<String, L10n> IRRIGATION = Map.ofEntries(
      Map.entry("onion", L10n.of(
          "Keep moisture uniform until bulb enlargement, then reduce water 15 days before harvest for better storage life.",
          "कंद बनने तक नमी बराबर रखें, फिर कटाई से 15 दिन पहले पानी कम करें।",
          "कांदा पोसेपर्यंत सम ओलावा ठेवा आणि काढणीपूर्वी १५ दिवस पाणी कमी करा.")),
      Map.entry("tomato", L10n.of(
          "Use root-zone drip irrigation consistently to prevent fruit cracking and keep foliage dry.",
          "फल फटने से बचाने और पत्तियाँ सूखी रखने के लिए नियमित ड्रिप सिंचाई करें।",
          "फळे तडकणे टाळण्यासाठी व पाने कोरडी ठेवण्यासाठी मुळाशी ठिबक सिंचन करा.")),
      Map.entry("cotton", L10n.of(
          "Critical stages are square formation, flowering, and boll development. Avoid waterlogging.",
          "कपास में कलियाँ, फूल और डेंडी बनने की अवस्था संवेदनशील है। जलभराव से बचें।",
          "पाते, फुले आणि बोंड वाढीची अवस्था महत्त्वाची आहे. पाणी साचू देऊ नका.")),
      Map.entry("soybean", L10n.of(
          "Provide protective irrigation during dry spells at pod initiation and grain filling.",
          "फली बनने और दाने भरते समय सूखा पड़ने पर संरक्षित सिंचाई अवश्य दें।",
          "शेंगा धरताना व दाणे भरताना पावसाचा खंड पडल्यास संरक्षित पाणी द्या.")),
      Map.entry("wheat", L10n.of(
          "Irrigate at CRI (21 days), tillering, flowering, and milk-dough stages.",
          "गेहूँ में 21 दिन (CRI), कल्ले, फूल और दाने भरने की अवस्था पर सिंचाई करें।",
          "गव्हात २१ दिवस, फुटवे, फुलोरा व दाणे भरताना पाण्याची पाळी द्या.")),
      Map.entry("rice", L10n.of(
          "Maintain 2–5 cm standing water during active vegetative growth and drain 10 days before harvest.",
          "बढ़वार में 2–5 सेमी पानी रखें और कटाई से 10 दिन पहले खेत सुखा दें।",
          "वाढीच्या काळात २–५ सेमी पाणी ठेवा आणि कापणीपूर्वी १० दिवस पाणी बंद करा.")),
      Map.entry("grape", L10n.of(
          "Water deeply via drip and avoid wetting the canopy to keep powdery mildew low.",
          "ड्रिप से गहरी सिंचाई करें और मंडप की पत्तियाँ गीली होने से बचाएँ।",
          "ठिबकने खोलवर पाणी द्या व पाने भिजणे टाळा.")),
      Map.entry("sugarcane", L10n.of(
          "Regular drip/furrow irrigation during tillering and grand growth; trash mulch cuts summer water loss.",
          "कल्ले व बढ़वार अवस्था में नियमित सिंचाई करें; पत्ता मल्च से पानी बचता है।",
          "फुटवे व मोठ्या वाढीच्या अवस्थेत नियमित पाणी द्या; पाचट आच्छादनामुळे पाणी वाचते.")),
      Map.entry("jowar", L10n.of(
          "Protective irrigation at boot and grain-filling stage boosts grain weight.",
          "गभ अवस्था और दाने भरते समय एक सिंचाई दाने का वजन बढ़ाती है।",
          "पोटरी व दाणे भरण्याच्या अवस्थेत संरक्षित पाणी दिल्यास उत्पादन वाढते.")),
      Map.entry("maize", L10n.of(
          "Avoid moisture stress at knee-high, tasseling, and silking stages.",
          "घुटने तक ऊँचाई, नर मंजर और रेशम निकलने पर नमी की कमी न होने दें।",
          "गुडघा उंची, तुरा व कणीस बाहेर पडताना पाण्याचा ताण देऊ नका.")),
      Map.entry("field", L10n.of(
          "Irrigate early morning at root depth and skip when rain >= 10 mm is forecast.",
          "सुबह जड़ क्षेत्र में सिंचाई करें और 10 मिमी+ बारिश की संभावना पर सिंचाई टालें।",
          "पहाटे मुळाशी पाणी द्या आणि १० मिमी+ पाऊस अपेक्षित असल्यास पाणी थांबवा.")));

  private static final Map<String, L10n> ISSUES = Map.of(
      "general", L10n.of(
          "Scout the field twice a week and inspect both upper and lower leaf surfaces.",
          "हफ्ते में दो बार खेत घूमें और पत्ती का ऊपरी व निचला भाग देखें।",
          "आठवड्यातून दोनदा शेतात फिरा आणि पानाची वरची व खालची बाजू तपासा."),
      "healthy", L10n.of(
          "Foliage appears healthy. Continue preventive monitoring and balanced irrigation.",
          "पत्तियाँ स्वस्थ दिखती हैं। नियमित निगरानी और संतुलित सिंचाई जारी रखें।",
          "पाने निरोगी दिसतात. नियमित पाहणी व संतुलित पाणी सुरू ठेवा."),
      "leaf_spot", L10n.of(
          "Brown spots/rust pustules spread on wet foliage. Prune worst leaves and avoid evening overhead watering.",
          "भूरे धब्बे/रतुआ गीली पत्तियों पर फैलते हैं। संक्रमित पत्तियाँ हटाएँ और शाम को ऊपर से पानी न दें।",
          "तपकिरी ठिपके/तांबेरा ओल्या पानांवर पसरतो. बाधित पाने काढा व संध्याकाळी वरून पाणी देऊ नका."),
      "blight", L10n.of(
          "Blight spreads rapidly in warm humid weather. Remove heavily affected foliage and treat early.",
          "गर्म नमी में झुलसा तेज़ी से बढ़ता है। अधिक प्रभावित पत्तियाँ हटाकर समय पर उपचार करें।",
          "उबदार दमट हवेत करपा लवकर पसरतो. बाधित पाने काढून लवकर उपाय करा."),
      "powdery_mildew", L10n.of(
          "Powdery mildew thrives in cool nights and dense canopies. Open airflow and reduce excess nitrogen.",
          "चूर्णिल आसिता ठंडी रातों और घनी फसल में बढ़ती है। हवा बढ़ाएँ और अतिरिक्त नाइट्रोजन रोकें।",
          "भुरी थंड रात्री व दाट पिकात वाढते. हवा खेळती ठेवा व जास्त नत्र टाळा."),
      "yellowing", L10n.of(
          "Yellowing may signal nitrogen/iron deficiency or waterlogging. Check drainage before adding urea.",
          "पीलापन पोषक कमी या जलभराव का संकेत हो सकता है। यूरिया देने से पहले जलनिकासी जाँचें।",
          "पिवळेपणा अन्नद्रव्य कमतरता किंवा पाणी साचल्याचे लक्षण असू शकते. युरियापूर्वी निचरा तपासा."),
      "unclear", L10n.of(
          "Retake a clear close-up photo in daylight so symptoms can be assessed accurately.",
          "सही पहचान के लिए दिन की रोशनी में स्पष्ट नजदीकी फोटो दोबारा लें।",
          "अचूक तपासणीसाठी दिवसाच्या प्रकाशात स्पष्ट जवळचा फोटो पुन्हा घ्या."));

  private static final Map<String, L10n> STAGES = Map.of(
      "sowing", L10n.of(
          "At sowing, seed treatment, spacing, and drainage set the foundation.",
          "बुवाई पर बीजोपचार, दूरी और जलनिकास मजबूत नींव रखते हैं।",
          "पेरणीवेळी बीजप्रक्रिया, अंतर व निचरा मजबूत पाया घालतो."),
      "vegetative", L10n.of(
          "During vegetative growth, timely weeding and split nutrition build canopy strength.",
          "वानस्पतिक अवस्था में समय पर निराई और विभाजित पोषण फसल को मजबूत बनाते हैं।",
          "वाढीच्या अवस्थेत वेळेवर खुरपणी व विभागलेले खत पीक मजबूत करते."),
      "flowering", L10n.of(
          "At flowering, protect pollinators (avoid midday sprays) and keep root moisture steady.",
          "फूल अवस्था में मधुमक्खियों की सुरक्षा करें और जड़ की नमी स्थिर रखें।",
          "फुलोऱ्यात मधमाश्यांचे संरक्षण करा आणि मुळांजवळ सम ओलावा ठेवा."),
      "harvest", L10n.of(
          "Near harvest, stop chemical sprays ahead of label pre-harvest intervals and prepare dry storage.",
          "कटाई के करीब प्रतीक्षा अवधि मानें और सूखे भंडारण की तैयारी करें।",
          "काढणीजवळ औषधांचा प्रतीक्षा काळ पाळा आणि कोरड्या साठवणुकीची तयारी करा."));
}
