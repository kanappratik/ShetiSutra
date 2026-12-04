package com.shetisutra.advisory;

import com.shetisutra.common.L10n;
import java.util.LinkedHashMap;
import java.util.Map;

final class AdvisoryCatalog {
  private AdvisoryCatalog() {}

  static Map<String, Object> advise(String crop, String issue, String stage) {
    String cropId = normalize(crop, "onion");
    String issueId = normalize(issue, "general");
    String stageId = normalize(stage, "vegetative");
    L10n cropName = CROPS.getOrDefault(cropId, CROPS.get("field"));
    L10n issueNote = ISSUES.getOrDefault(issueId, ISSUES.get("general"));
    L10n stageNote = STAGES.getOrDefault(stageId, STAGES.get("vegetative"));
    L10n fertilizer = FERTILIZER.getOrDefault(cropId, FERTILIZER.get("field"));
    L10n irrigation = IRRIGATION.getOrDefault(cropId, IRRIGATION.get("field"));

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropId);
    body.put("issue", issueId);
    body.put("stage", stageId);
    body.put("title", L10n.of(
        cropName.en() + " advisory",
        cropName.hi() + " सलाह",
        cropName.mr() + " सल्ला"));
    body.put("summary", join(cropName, issueNote));
    body.put("fertilizer", fertilizer);
    body.put("pesticide", issueId.equals("healthy") || issueId.equals("general")
        ? L10n.of(
            "Spray only when a pest or disease is actually present. Prefer neem oil or a labeled product, and follow the waiting period on the label.",
            "कीट या रोग दिखने पर ही छिड़काव करें। नीम तेल या लेबल वाला उत्पाद चुनें और प्रतीक्षा अवधि मानें।",
            "कीड किंवा रोग दिसला तरच फवारणी करा. निंबोळी तेल किंवा लेबल असलेले औषध वापरा आणि प्रतीक्षा काळ पाळा.")
        : L10n.of(
            "If the problem is spreading, use a product labeled for this crop and symptom. Wear gloves and a mask, spray in the evening, and do not spray before rain. Confirm the dose with the local agriculture assistant.",
            "समस्या फैल रही हो तो उसी फसल और लक्षण के लिए लेबल वाला उत्पाद लगाएँ। दस्ताने और मास्क पहनें, शाम को छिड़कें, और बारिश से पहले छिड़काव न करें। मात्रा स्थानीय कृषि सहायक से पुष्टि करें।",
            "समस्या पसरत असेल तर त्या पिकासाठी आणि त्या लक्षणासाठी लेबल असलेले औषध वापरा. हातमोजे आणि मास्क घाला, संध्याकाळी फवारणी करा, पावसापूर्वी फवारू नका. मात्रा स्थानिक कृषी सहाय्यकाकडून तपासा."));
    body.put("irrigation", irrigation);
    body.put("treatment", join(issueNote, stageNote));
    body.put("disclaimer", L10n.of(
        "This is field guidance based on common extension practice, not a laboratory diagnosis. Follow the product label and confirm with your agriculture officer.",
        "यह सामान्य कृषि सलाह है, प्रयोगशाला निदान नहीं। उत्पाद का लेबल मानें और कृषि अधिकारी से पुष्टि करें।",
        "हा सर्वसाधारण शेती सल्ला आहे, प्रयोगशाळेचे निदान नाही. औषधाचे लेबल पाळा आणि कृषी अधिकाऱ्याकडून खात्री करा."));
    return body;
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

  private static final Map<String, L10n> FERTILIZER = Map.of(
      "onion", L10n.of(
          "Start with a soil test. Work in compost before sowing, then split nitrogen through the season and stop heavy nitrogen once bulbs begin to swell.",
          "पहले मिट्टी जाँच करवाएँ। बुवाई से पहले खाद मिलाएँ, नाइट्रोजन हफ्तों में बाँटें, और कंद बढ़ने पर भारी नाइट्रोजन बंद करें।",
          "आधी माती परीक्षण करा. पेरणीपूर्वी कंपोस्ट मिसळा, नत्र हप्त्यांनी द्या आणि कांदा फुगू लागल्यावर जास्त नत्र थांबवा."),
      "tomato", L10n.of(
          "Compost at transplanting, then a balanced feed. Add potash when flowering starts so fruit sets well. Follow the soil health card instead of a fixed bag count.",
          "रोपाई पर कंपोस्ट और संतुलित खाद दें। फूल आने पर पोटाश बढ़ाएँ। थैलों की संख्या मिट्टी स्वास्थ्य कार्ड से तय करें।",
          "लागवडीवेळी कंपोस्ट आणि संतुलित खत द्या. फुलोऱ्यावर पालाश वाढवा. माती आरोग्य पत्रिकेनुसार मात्रा ठरवा."),
      "cotton", L10n.of(
          "Basal phosphorus at sowing and split nitrogen up to flowering. Too much nitrogen after boll set makes the crop leafy and delays picking.",
          "बुवाई पर फॉस्फोरस और फूल आने तक नाइट्रोजन के हिस्से दें। डेंडी बनने के बाद अधिक नाइट्रोजन से फसल पत्तीदार हो जाती है।",
          "पेरणीवेळी स्फुरद आणि फुलोऱ्यापर्यंत नत्र हप्त्यांनी द्या. बोंड लागल्यावर जास्त नत्र दिल्यास पिकाची पालवी वाढते."),
      "grape", L10n.of(
          "After pruning, give compost and a balanced dose. Potash and calcium matter for berry firmness. Adjust to the petiole or soil test, not a neighbour's dose.",
          "छंटाई के बाद कंपोस्ट और संतुलित मात्रा दें। दाने की मजबूती के लिए पोटाश और कैल्शियम ज़रूरी हैं। पड़ोसी की मात्रा न अपनाएँ।",
          "छाटणीनंतर कंपोस्ट आणि संतुलित मात्रा द्या. मण्याच्या घट्टपणासाठी पालाश आणि कॅल्शियम महत्त्वाचे आहे. शेजाऱ्याची मात्रा वापरू नका."),
      "sugarcane", L10n.of(
          "Trash mulch and compost help the ratoon. Split nitrogen with irrigation and do not dump it in one dose on dry soil.",
          "पत्ता मल्च और कंपोस्ट खूँट की फसल को सहारा देते हैं। नाइट्रोजन सिंचाई के साथ बाँटकर दें।",
          "पाचट आच्छादन आणि कंपोस्ट खोडव्यासाठी उपयोगी आहे. नत्र पाण्याच्या पाळीसोबत विभागून द्या."),
      "field", L10n.of(
          "Do not buy fertilizer before a soil test. Compost improves most Deccan soils, and nitrogen should be split rather than given all at once.",
          "मिट्टी जाँच से पहले खाद न खरीदें। कंपोस्ट दक्कन की ज़्यादातर मिट्टी के लिए उपयोगी है, और नाइट्रोजन एक साथ न दें।",
          "माती परीक्षणाशिवाय खत खरेदी करू नका. कंपोस्ट उपयुक्त आहे आणि नत्र एकदम न देता हप्त्यांनी द्या."));

  private static final Map<String, L10n> IRRIGATION = Map.of(
      "onion", L10n.of(
          "Keep moisture even until bulb formation, then reduce water so necks dry and bulbs store longer. Drip is safer than flood irrigation.",
          "कंद बनने तक नमी बराबर रखें, फिर पानी घटाएँ ताकि गर्दन सूखे और भंडारण सुधरे। ड्रिप, बाढ़ से बेहतर है।",
          "कांदा तयार होईपर्यंत ओलावा सम ठेवा, नंतर पाणी कमी करा म्हणजे मान सुकते आणि साठवण चांगली होते. तुषार किंवा ठिबक पूरपेक्षा सुरक्षित."),
      "tomato", L10n.of(
          "Irregular water causes blossom-end rot and fruit cracking. Prefer drip at the root and keep leaves dry.",
          "अनियमित पानी से फल फटते हैं और नीचे काला धब्बा पड़ता है। जड़ पर ड्रिप रखें और पत्तियाँ सूखी रखें।",
          "अनियमित पाण्यामुळे फळे तडकतात. मुळाशी ठिबक ठेवा आणि पाने कोरडी ठेवा."),
      "cotton", L10n.of(
          "Skip irrigation if the soil holds moisture at flowering. Water stress at boll opening is useful; waterlogging is not.",
          "फूल आने पर मिट्टी में नमी हो तो सिंचाई टालें। डेंडी खुलते समय हल्की कमी उपयोगी है, जलभराव नहीं।",
          "फुलोऱ्यात जमिनीत ओलावा असेल तर पाणी थांबवा. बोंड उघडताना हलका ताण उपयोगी, पाणी साचणे घातक."),
      "grape", L10n.of(
          "Water deeply and less often. Wet leaves and tight canopy humidity invite powdery mildew in Maharashtra vineyards.",
          "गहरा और कम बार पानी दें। गीली पत्तियाँ और घना मंडप महाराष्ट्र के बगीचों में चूर्णिल आसिता बढ़ाते हैं।",
          "खोल आणि कमी वेळा पाणी द्या. ओली पाने आणि दाट मांडव द्राक्ष बागेत भुरी रोग वाढवतात."),
      "sugarcane", L10n.of(
          "Furrow or drip in the morning. Trash mulch cuts evaporation in summer.",
          "सुबह कुंड या ड्रिप से पानी दें। गर्मी में पत्ता मल्च वाष्पन घटाता है।",
          "सकाळी सरी किंवा ठिबकने पाणी द्या. उन्हाळ्यात पाचट आच्छादन बाष्पीभवन कमी करते."),
      "field", L10n.of(
          "Water early morning. If rain above 10 mm is expected, skip the next irrigation and do not spray.",
          "सुबह पानी दें। 10 मिमी से अधिक बारिश की संभावना हो तो अगली सिंचाई और छिड़काव टालें।",
          "पहाटे पाणी द्या. १० मिमीपेक्षा जास्त पाऊस अपेक्षित असेल तर पुढचे पाणी आणि फवारणी थांबवा."));

  private static final Map<String, L10n> ISSUES = Map.of(
      "general", L10n.of(
          "Walk the field twice a week and check the underside of leaves.",
          "हफ्ते में दो बार खेत घूमें और पत्ती का निचला भाग देखें।",
          "आठवड्यातून दोनदा शेतात फिरा आणि पानाची खालची बाजू तपासा."),
      "healthy", L10n.of(
          "The leaf sample looks mostly green. Keep scouting; a photo cannot see the whole field.",
          "पत्ती का नमूना अधिकतर हरा दिखता है। निगरानी जारी रखें; एक फोटो पूरे खेत को नहीं देखता।",
          "पानाचा नमुना बहुतांश हिरवा दिसतो. निरीक्षण सुरू ठेवा; एका फोटोत संपूर्ण शेत दिसत नाही."),
      "leaf_spot", L10n.of(
          "Brown spots usually spread with wet leaves. Remove badly hit leaves, avoid evening overhead water, and rotate away from the same crop family next season.",
          "भूरे धब्बे गीली पत्तियों पर फैलते हैं। बुरी तरह प्रभावित पत्तियाँ हटाएँ, शाम को ऊपर से पानी न दें, और अगले मौसम में वही फसल परिवार न लगाएँ।",
          "तपकिरी ठिपके ओल्या पानांवर पसरतात. जास्त बाधित पाने काढा, संध्याकाळी वरून पाणी देऊ नका आणि पुढील हंगामात त्याच कुळातील पीक टाळा."),
      "blight", L10n.of(
          "Blight moves fast in warm humid weather. Pull out heavily infected plants, keep the canopy open, and treat early rather than after the row has collapsed.",
          "गर्म नमी में झुलसा तेज़ी से बढ़ता है। भारी संक्रमित पौधे निकालें, हवा का रास्ता रखें, और पूरी कतार सूखने से पहले इलाज करें।",
          "उबदार दमट हवेत करपा लवकर पसरतो. जास्त बाधित रोपे काढा, फांद्यांमध्ये हवा राहू द्या आणि संपूर्ण ओळ सुकण्यापूर्वी उपाय करा."),
      "powdery_mildew", L10n.of(
          "A white dusty coat on leaves is common when nights are cool and days are dry. Open up the canopy and avoid excess nitrogen.",
          "ठंडी रात और सूखे दिन पर पत्तियों की सफेद धूल जैसी परत आम है। पत्तियों के बीच हवा रखें और नाइट्रोजन कम करें।",
          "थंड रात्र आणि कोरड्या दिवसात पानांवरील पांढरी भुरी सामान्य आहे. मंडपात हवा खेळती ठेवा आणि नत्र कमी करा."),
      "yellowing", L10n.of(
          "Yellowing can be nitrogen shortage, waterlogging, or a virus. Check if veins stay green and whether the soil smells sour before adding more urea.",
          "पीलापन नाइट्रोजन की कमी, जलभराव या वायरस हो सकता है। यूरिया बढ़ाने से पहले देखें कि नसें हरी हैं या नहीं और मिट्टी खट्टी तो नहीं।",
          "पिवळेपणा नत्राची कमतरता, पाणी साचणे किंवा विषाणू असू शकतो. युरिया वाढवण्यापूर्वी शिरा हिरव्या आहेत का आणि माती आंबट तर नाही ते पाहा."),
      "unclear", L10n.of(
          "The photo is not clear enough. Retake it in daylight, fill the frame with one leaf, and avoid shadows.",
          "फोटो पर्याप्त स्पष्ट नहीं है। दिन की रोशनी में एक पत्ती से फ्रेम भरकर दोबारा लें।",
          "फोटो पुरेसा स्पष्ट नाही. दिवसाच्या प्रकाशात एक पान फ्रेमभर येईल असे पुन्हा काढा."));

  private static final Map<String, L10n> STAGES = Map.of(
      "sowing", L10n.of(
          "At sowing, drainage and seed quality matter more than sprays.",
          "बुवाई पर जलनिकास और बीज की गुणवत्ता छिड़काव से अधिक महत्वपूर्ण हैं।",
          "पेरणीवेळी निचरा आणि बियाण्याची गुणवत्ता फवारणीपेक्षा महत्त्वाची."),
      "vegetative", L10n.of(
          "During vegetative growth, feed and weed control decide the canopy you will have to protect later.",
          "वानस्पतिक बढ़वार में खाद और निराई बाद की सुरक्षा तय करती है।",
          "वाढीच्या अवस्थेत खत आणि खुरपणी पुढील संरक्षण ठरवते."),
      "flowering", L10n.of(
          "At flowering, spray only if needed and avoid the hours when bees are working.",
          "फूल आने पर ज़रूरत हो तभी छिड़कें और मधुमक्खियों के समय से बचें।",
          "फुलोऱ्यात गरज असेल तरच फवारणी करा आणि मधमाश्या फिरत असताना टाळा."),
      "harvest", L10n.of(
          "Near harvest, respect the waiting period on every product label. No spray is worth a rejected lot.",
          "कटाई के पास हर उत्पाद की प्रतीक्षा अवधि मानें। अस्वीकृत माल से अच्छा है कि छिड़काव न हो।",
          "कापणीजवळ प्रत्येक औषधाचा प्रतीक्षा काळ पाळा. नाकारलेल्या मालापेक्षा फवारणी न करणे बरे."));
}
