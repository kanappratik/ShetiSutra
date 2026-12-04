from __future__ import annotations

from typing import TypedDict


class L10nText(TypedDict):
    en: str
    hi: str
    mr: str


def l10n(en: str, hi: str, mr: str) -> L10nText:
    return {"en": en, "hi": hi, "mr": mr}


SUPPORTED_CROPS = [
    {"id": "onion", "label": l10n("Onion", "प्याज", "कांदा")},
    {"id": "tomato", "label": l10n("Tomato", "टमाटर", "टोमॅटो")},
    {"id": "cotton", "label": l10n("Cotton", "कपास", "कापूस")},
    {"id": "grape", "label": l10n("Grape", "अंगूर", "द्राक्ष")},
    {"id": "soybean", "label": l10n("Soybean", "सोयाबीन", "सोयाबीन")},
    {"id": "wheat", "label": l10n("Wheat", "गेहूँ", "गहू")},
    {"id": "rice", "label": l10n("Rice", "धान", "भात")},
    {"id": "sugarcane", "label": l10n("Sugarcane", "गन्ना", "ऊस")},
    {"id": "jowar", "label": l10n("Sorghum", "ज्वार", "ज्वारी")},
    {"id": "maize", "label": l10n("Maize", "मक्का", "मका")},
]

CONDITIONS: dict[str, dict] = {
    "healthy": {
        "name": l10n("Healthy foliage", "स्वस्थ पत्तियाँ", "निरोगी पाने"),
        "summary": l10n(
            "Leaf chlorophyll appears uniform with minimal spotting or chlorosis.",
            "पत्तियों में हरापन संतुलित है और धब्बे या पीलापन बहुत कम है।",
            "पानांवरील हिरवेपणा संतुलित असून डाग किंवा पिवळेपणा खूप कमी आहे.",
        ),
        "treatment": l10n(
            "No fungicide or bactericide spray is needed. Continue regular irrigation and weekly scouting.",
            "किसी फफूंदनाशी छिड़काव की आवश्यकता नहीं है। नियमित सिंचाई और साप्ताहिक निगरानी रखें।",
            "कोणत्याही बुरशीनाशक फवारणीची गरज नाही. नियमित पाणी व आठवड्याची पाहणी सुरू ठेवा.",
        ),
        "advisory_issue": "healthy",
    },
    "purple_blotch": {
        "name": l10n("Purple Blotch / Alternaria Blight", "बैंगनी धब्बा / अल्टरनेरिया झुलसा", "जांभळा करपा (पर्पल ब्लॉच)"),
        "summary": l10n(
            "Purplish-brown lesions and concentric spots detected on foliage, typical of Alternaria blight.",
            "पत्तियों पर बैंगनी-भूरे धब्बे दिखे हैं, जो अल्टरनेरिया झुलसा के संकेत हैं।",
            "पानांवर जांभळट-तपकिरी डाग आढळले आहेत, जे करपा रोगाचे लक्षण असू शकतात.",
        ),
        "treatment": l10n(
            "Remove badly affected leaves, avoid overhead irrigation in the evening, ensure air flow, and consult an agronomist for a labeled mancozeb or azoxystrobin spray.",
            "अधिक प्रभावित पत्तियाँ हटाएँ, शाम को ऊपर से सिंचाई न करें, हवा का संचार रखें और कृषि विशेषज्ञ से लेबल युक्त फफूंदनाशी की मात्रा पूछें।",
            "जास्त बाधित पाने काढा, संध्याकाळी वरून पाणी देऊ नका, हवा खेळती ठेवा आणि कृषी सल्लागाराच्या मदतीने शिफारस केलेले बुरशीनाशक फवारा.",
        ),
        "advisory_issue": "blight",
    },
    "early_blight": {
        "name": l10n("Leaf Spot / Early Blight", "पत्ती धब्बा / अगेती झुलसा", "पानांवरील ठिपके / लवकर करपा"),
        "summary": l10n(
            "Dark necrotic spots with yellow halos detected across the leaf surface.",
            "पत्ती की सतह पर पीले घेरे वाले गहरे धब्बे पाए गए हैं।",
            "पानांवर पिवळ्या कडांसह गडद ठिपके आढळले आहेत.",
        ),
        "treatment": l10n(
            "Prune lower infected leaves, avoid splashing soil onto foliage during watering, and apply a crop-labeled protective fungicide in calm evening weather.",
            "नीचे की संक्रमित पत्तियाँ हटाएँ, सिंचाई के समय मिट्टी के छींटे न पड़ने दें और शांत शाम के समय फसल-अनुमोदित फफूंदनाशी छिड़कें।",
            "खालची बाधित पाने काढून टाका, पाणी देताना पानांवर माती उडू देऊ नका आणि संध्याकाळी शांत हवामानात शिफारस केलेले बुरशीनाशक फवारा.",
        ),
        "advisory_issue": "blight",
    },
    "powdery_mildew": {
        "name": l10n("Powdery / Downy Mildew", "चूर्णिल आसिता / मृदु रोमिल आसिता", "भुरी / केवडा रोग"),
        "summary": l10n(
            "Pale powdery patches or whitish coating detected on the leaf blade.",
            "पत्ती की सतह पर सफेद चूर्ण जैसी परत या हल्के धब्बे दिखे हैं।",
            "पानांवर पांढरट भुकटीसारखे डाग किंवा थर आढळले आहेत.",
        ),
        "treatment": l10n(
            "Improve canopy ventilation, avoid excess nitrogen, and apply wettable sulfur or a labeled mildew control spray after checking label intervals.",
            "फसल में हवा का प्रवाह बढ़ाएँ, अतिरिक्त नाइट्रोजन रोकें और लेबल निर्देशानुसार घुलनशील गंधक या उपयुक्त फफूंदनाशी का छिड़काव करें।",
            "पिकात हवा खेळती ठेवा, जास्त नत्र देणे टाळा आणि लेबल तपासून पाण्यात विरघळणारे गंधक किंवा योग्य बुरशीनाशकाची फवारणी करा.",
        ),
        "advisory_issue": "mildew",
    },
    "chlorosis": {
        "name": l10n("Yellowing / Nutrient or Moisture Stress", "पीलापन / पोषक या नमी तनाव", "पिवळेपणा / अन्नद्रव्य किंवा पाण्याचा ताण"),
        "summary": l10n(
            "Widespread yellowing (chlorosis) detected with relatively few dark necrotic lesions.",
            "गहरे धब्बों के बिना पत्ती में व्यापक पीलापन देखा गया है।",
            "गडद डागांशिवाय पानावर मोठ्या प्रमाणात पिवळेपणा दिसून आला आहे.",
        ),
        "treatment": l10n(
            "Check root-zone drainage and soil moisture. Review Soil Health Card recommendations for nitrogen, iron, or magnesium deficiency before spraying.",
            "जड़ क्षेत्र की जल निकासी और मिट्टी की नमी जाँचें। छिड़काव से पहले नाइट्रोजन, आयरन या मैग्नीशियम की कमी के लिए मृदा स्वास्थ्य कार्ड देखें।",
            "मुळाजवळील निचरा व ओलावा तपासा. फवारणीपूर्वी नत्र, लोह किंवा मॅग्नेशियम कमतरतेसाठी माती आरोग्य पत्रिका पहा.",
        ),
        "advisory_issue": "chlorosis",
    },
    "leaf_rust": {
        "name": l10n("Leaf Rust / Fungal Pustules", "पत्ती रतुआ / फफूंद धब्बे", "तांबेरा / पानांवरील बुरशी"),
        "summary": l10n(
            "Orange-brown lesions and fine surface speckles suggest rust or fungal infection.",
            "नारंगी-भूरे धब्बे और छोटे दाने रतुआ या फफूंद संक्रमण के संकेत देते हैं।",
            "नारिंगी-तपकिरी डाग आणि बारीक ठिपके तांबेरा किंवा बुरशीजन्य रोगाचे लक्षण असू शकतात.",
        ),
        "treatment": l10n(
            "Monitor nearby plots, avoid dense wet canopies, and consult your local Krishi Vigyan Kendra for a crop-approved rust fungicide.",
            "आसपास के खेतों की निगरानी करें, घनी गीली फसल से बचें और फसल-अनुमोदित रतुआ रोधी दवा के लिए कृषि विज्ञान केंद्र से सलाह लें।",
            "शेजारील पिकांची तपासणी करा, जास्त ओलसर गर्दी टाळा आणि कृषी विज्ञान केंद्राच्या सल्ल्याने तांबेरा नियंत्रक फवारणी करा.",
        ),
        "advisory_issue": "rust",
    },
    "unclear": {
        "name": l10n("Unclear Leaf Image", "अस्पष्ट पत्ती छवि", "पानाचा अस्पष्ट फोटो"),
        "summary": l10n(
            "Too little foliage was visible or lighting/focus was unclear for reliable symptom detection.",
            "सही पहचान के लिए पत्ती का क्षेत्र कम या रोशनी/फोकस अस्पष्ट था।",
            "अचूक तपासणीसाठी पानाचा भाग कमी किंवा प्रकाश/फोकस अस्पष्ट आहे.",
        ),
        "treatment": l10n(
            "Retake the photo in bright indirect daylight with one affected leaf filling most of the frame.",
            "प्रभावित पत्ती को फ्रेम के बीच में रखकर साफ दिन की रोशनी में दोबारा फोटो लें।",
            "बाधित पान कॅमेऱ्याच्या मध्यभागी ठेवून दिवसाच्या स्वच्छ प्रकाशात पुन्हा फोटो घ्या.",
        ),
        "advisory_issue": "unclear",
    },
}

DISCLAIMER = l10n(
    "Automated visual screening using OpenCV color and lesion analysis. Confirm with a local agriculture officer before spraying.",
    "यह ओपनसीवी रंग और धब्बा विश्लेषण पर आधारित प्रारंभिक जाँच है। छिड़काव से पहले कृषि अधिकारी से पुष्टि करें।",
    "ही ओपनसीव्ही रंग व डाग विश्लेषणावर आधारित प्राथमिक तपासणी आहे. फवारणीपूर्वी कृषी अधिकाऱ्यांकडून खात्री करा.",
)
