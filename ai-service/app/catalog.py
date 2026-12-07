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
        "symptoms": l10n(
            "Uniform deep-green leaf blade, intact margins, no necrotic lesions or white powder.",
            "समान गहरा हरा रंग, साबुत किनारे, कोई सूखे धब्बे या सफेद परत नहीं।",
            "एकसमान गडद हिरवे पान, कडा सुरक्षित, कोणतेही काळे डाग किंवा पांढरी भुकटी नाही.",
        ),
        "causes": l10n(
            "Balanced soil moisture, adequate nutrition, and low pathogen pressure.",
            "संतुलित नमी, पर्याप्त पोषण और कम रोग दबाव।",
            "संतुलित ओलावा, योग्य अन्नद्रव्ये आणि रोगाचा कमी प्रादुर्भाव.",
        ),
        "treatment": l10n(
            "No fungicide or bactericide spray is needed. Continue regular irrigation and weekly scouting.",
            "किसी फफूंदनाशी छिड़काव की आवश्यकता नहीं है। नियमित सिंचाई और साप्ताहिक निगरानी रखें।",
            "कोणत्याही बुरशीनाशक फवारणीची गरज नाही. नियमित पाणी व आठवड्याची पाहणी सुरू ठेवा.",
        ),
        "prevention": l10n(
            "Maintain field drainage, avoid excess urea, and inspect lower leaves after rain.",
            "खेत की जलनिकासी ठीक रखें, अतिरिक्त यूरिया से बचें और बारिश के बाद निचली पत्तियाँ देखें।",
            "शेतात पाण्याचा निचरा ठेवा, जास्त युरिया टाळा आणि पावसानंतर खालची पाने तपासा.",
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
        "symptoms": l10n(
            "Sunken elliptical lesions with purple-brown centers and yellow borders on leaves or stalks.",
            "पत्तियों पर धँसे हुए बैंगनी-भूरे धब्बे जिनके चारों ओर पीला घेरा होता है।",
            "पानांवर किंवा पातीवर जांभळट-तपकिरी खोलगट डाग आणि कडेला पिवळसर किनार.",
        ),
        "causes": l10n(
            "Fungal infection (Alternaria porri) favored by warm humid nights, heavy dew, or splash irrigation.",
            "गर्म नमी वाली रातों, ओस और ऊपर से सिंचाई से बढ़ने वाला फफूंद संक्रमण।",
            "दमट हवामान, जास्त दव किंवा वरून दिलेल्या पाण्यामुळे वाढणारी बुरशी.",
        ),
        "treatment": l10n(
            "Remove badly affected leaves, avoid overhead irrigation in the evening, and consult an agronomist for a labeled mancozeb or azoxystrobin spray.",
            "अधिक प्रभावित पत्तियाँ हटाएँ, शाम को ऊपर से सिंचाई न करें और कृषि विशेषज्ञ से लेबल युक्त फफूंदनाशी की मात्रा पूछें।",
            "जास्त बाधित पाने काढा, संध्याकाळी वरून पाणी देऊ नका आणि कृषी सल्लागाराच्या मदतीने शिफारस केलेले बुरशीनाशक फवारा.",
        ),
        "prevention": l10n(
            "Use drip irrigation, maintain wider row spacing for airflow, and rotate onion/garlic with non-host crops.",
            "ड्रिप सिंचाई अपनाएँ, हवा के लिए कतार की दूरी रखें और फसल चक्र अपनाएँ।",
            "ठिबक सिंचन वापरा, ओळींमध्ये अंतर ठेवून हवा खेळती ठेवा आणि पिकांची फेरपालट करा.",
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
        "symptoms": l10n(
            "Circular dark brown spots with concentric rings and surrounding yellow chlorotic halos, starting on older lower leaves.",
            "निचली पुरानी पत्तियों पर गोल गहरे भूरे छल्लेदार धब्बे और पीला घेरा।",
            "खालच्या जुन्या पानांवर गोल गडद तपकिरी वलयांकित ठिपके व सभोवताली पिवळा पट्टा.",
        ),
        "causes": l10n(
            "Fungal spores persisting on crop residue and splashing onto leaves during rain or irrigation.",
            "फसल अवशेषों में रहने वाले फफूंद बीजाणु जो बारिश या पानी के छींटों से फैलते हैं।",
            "मागील पिकांच्या अवशेषातील बुरशी पाण्याच्या थेंबांसोबत पानांवर उडाल्याने प्रादुर्भाव.",
        ),
        "treatment": l10n(
            "Prune lower infected leaves, avoid splashing soil onto foliage during watering, and apply a crop-labeled protective fungicide in calm evening weather.",
            "नीचे की संक्रमित पत्तियाँ हटाएँ, सिंचाई के समय मिट्टी के छींटे न पड़ने दें और शांत शाम के समय फसल-अनुमोदित फफूंदनाशी छिड़कें।",
            "खालची बाधित पाने काढून टाका, पाणी देताना पानांवर माती उडू देऊ नका आणि संध्याकाळी शांत हवामानात शिफारस केलेले बुरशीनाशक फवारा.",
        ),
        "prevention": l10n(
            "Mulch soil around base, remove infected plant debris after harvest, and use certified disease-free seed.",
            "जड़ के पास मल्चिंग करें, कटाई के बाद रोगग्रस्त अवशेष हटाएँ और प्रमाणित बीज लें।",
            "मुळाशी आच्छादन (मल्चिंग) करा, काढणीनंतर रोगट पाला नष्ट करा आणि प्रमाणित बियाणे वापरा.",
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
        "symptoms": l10n(
            "White-to-gray powdery coating on upper or lower leaf surfaces, leading to curling and premature leaf drop.",
            "पत्तियों पर सफेद-धूसर पाउडर जैसी परत, जिससे पत्तियाँ मुड़ती और झड़ती हैं।",
            "पानांच्या पृष्ठभागावर पांढरट भुकटीसारखा थर, पाने गुंडाळणे व गळणे.",
        ),
        "causes": l10n(
            "Cool nights followed by warm dry days, shaded dense canopy, and excessive nitrogen feeding.",
            "ठंडी रातें व गर्म सूखे दिन, घना छायादार मंडप और अतिरिक्त नाइट्रोजन खाद।",
            "थंड रात्री व उबदार कोरडा दिवस, दाट सावलीची वाढ आणि जास्त नत्र खत.",
        ),
        "treatment": l10n(
            "Improve canopy ventilation, avoid excess nitrogen, and apply wettable sulfur or a labeled mildew control spray after checking label intervals.",
            "फसल में हवा का प्रवाह बढ़ाएँ, अतिरिक्त नाइट्रोजन रोकें और लेबल निर्देशानुसार घुलनशील गंधक या उपयुक्त फफूंदनाशी का छिड़काव करें।",
            "पिकात हवा खेळती ठेवा, जास्त नत्र देणे टाळा आणि लेबल तपासून पाण्यात विरघळणारे गंधक किंवा योग्य बुरशीनाशकाची फवारणी करा.",
        ),
        "prevention": l10n(
            "Prune dense side shoots early, balance nitrogen with potash, and scout shaded rows weekly.",
            "घनी शाखाओं की छंटाई करें, पोटाश के साथ संतुलित खाद दें और छाया वाले हिस्से नियमित देखें।",
            "दाट फांद्या वेळेत मोकळ्या करा, नत्रासोबत पालाश संतुलित द्या आणि सावलीतील भाग तपासा.",
        ),
        "advisory_issue": "powdery_mildew",
    },
    "chlorosis": {
        "name": l10n("Yellowing / Nutrient or Moisture Stress", "पीलापन / पोषक या नमी तनाव", "पिवळेपणा / अन्नद्रव्य किंवा पाण्याचा ताण"),
        "summary": l10n(
            "Widespread yellowing (chlorosis) detected with relatively few dark necrotic lesions.",
            "गहरे धब्बों के बिना पत्ती में व्यापक पीलापन देखा गया है।",
            "गडद डागांशिवाय पानावर मोठ्या प्रमाणात पिवळेपणा दिसून आला आहे.",
        ),
        "symptoms": l10n(
            "Pale yellow-green lamina, either uniform across older leaves (nitrogen) or interveinal (iron/magnesium).",
            "हल्का पीला-हरा रंग, या तो पुरानी पत्तियों में समान रूप से या नसों के बीच पीलापन।",
            "फिकट पिवळसर पाने — जुन्या पानांवर एकसमान किंवा शिरांच्या मधोमध पिवळेपणा.",
        ),
        "causes": l10n(
            "Nitrogen, iron, or magnesium deficiency, waterlogged roots, high soil pH, or early viral stress.",
            "नाइट्रोजन/आयरन/मैग्नीशियम की कमी, जलभराव, अधिक पीएच या प्रारंभिक विषाणू तनाव।",
            "नत्र/लोह/मॅग्नेशियम कमतरता, मुळांजवळ पाणी साचणे, जास्त सामू किंवा विषाणूचा ताण.",
        ),
        "treatment": l10n(
            "Check root-zone drainage and soil moisture. Review Soil Health Card recommendations for nitrogen, iron, or magnesium deficiency before spraying.",
            "जड़ क्षेत्र की जल निकासी और मिट्टी की नमी जाँचें। छिड़काव से पहले नाइट्रोजन, आयरन या मैग्नीशियम की कमी के लिए मृदा स्वास्थ्य कार्ड देखें।",
            "मुळाजवळील निचरा व ओलावा तपासा. फवारणीपूर्वी नत्र, लोह किंवा मॅग्नेशियम कमतरतेसाठी माती आरोग्य पत्रिका पहा.",
        ),
        "prevention": l10n(
            "Test soil every season, avoid standing water in furrows, and apply organic compost to buffer pH.",
            "हर मौसम में मिट्टी जाँचें, क्यारियों में पानी न जमने दें और जैविक खाद मिलाएँ।",
            "दर हंगामात माती परीक्षण करा, सऱ्यांमध्ये पाणी साचू देऊ नका आणि सेंद्रिय खत वापरा.",
        ),
        "advisory_issue": "yellowing",
    },
    "leaf_rust": {
        "name": l10n("Leaf Rust / Fungal Pustules", "पत्ती रतुआ / फफूंद धब्बे", "तांबेरा / पानांवरील बुरशी"),
        "summary": l10n(
            "Orange-brown lesions and fine surface speckles suggest rust or fungal leaf spot.",
            "नारंगी-भूरे धब्बे और छोटे दाने रतुआ या फफूंद धब्बा रोग के संकेत देते हैं।",
            "नारिंगी-तपकिरी डाग आणि बारीक ठिपके तांबेरा किंवा पानांवरील ठिपके रोगाचे लक्षण आहेत.",
        ),
        "symptoms": l10n(
            "Small reddish-orange to brown pustules or flecks scattered across upper and lower leaf surfaces.",
            "पत्तियों की दोनों सतहों पर छोटे लाल-नारंगी या भूरे फफोले जैसे धब्बे।",
            "पानांच्या दोन्ही बाजूला लहान तांबूस-नारिंगी किंवा तपकिरी पुटकुळ्या व डाग.",
        ),
        "causes": l10n(
            "Wind-borne rust spores establishing during prolonged leaf wetness and moderate temperatures.",
            "लंबे समय तक पत्ती गीली रहने और मध्यम तापमान में हवा से फैलने वाले रतुआ बीजाणु।",
            "पाने जास्त वेळ ओली राहिल्यास आणि मध्यम तापमानात हवेमार्फत पसरणारे तांबेरा बीजाणू.",
        ),
        "treatment": l10n(
            "Monitor nearby plots, avoid dense wet canopies, and consult your local Krishi Vigyan Kendra for a crop-approved rust fungicide.",
            "आसपास के खेतों की निगरानी करें, घनी गीली फसल से बचें और फसल-अनुमोदित रतुआ रोधी दवा के लिए कृषि विज्ञान केंद्र से सलाह लें।",
            "शेजारील पिकांची तपासणी करा, जास्त ओलसर गर्दी टाळा आणि कृषी विज्ञान केंद्राच्या सल्ल्याने तांबेरा नियंत्रक फवारणी करा.",
        ),
        "prevention": l10n(
            "Select rust-tolerant seed varieties, sow on recommended dates, and avoid excess late irrigation.",
            "रतुआ-सहिष्णु किस्में चुनें, समय पर बुवाई करें और देर से भारी सिंचाई न करें।",
            "तांबेरा प्रतिकारक वाणांची निवड करा, वेळेवर पेरणी करा आणि उशिरा जास्त पाणी देऊ नका.",
        ),
        "advisory_issue": "leaf_spot",
    },
    "unclear": {
        "name": l10n("Unclear Leaf Image", "अस्पष्ट पत्ती छवि", "पानाचा अस्पष्ट फोटो"),
        "summary": l10n(
            "Too little foliage was visible or lighting/focus was unclear for reliable symptom detection.",
            "सही पहचान के लिए पत्ती का क्षेत्र कम या रोशनी/फोकस अस्पष्ट था।",
            "अचूक तपासणीसाठी पानाचा भाग कमी किंवा प्रकाश/फोकस अस्पष्ट आहे.",
        ),
        "symptoms": l10n(
            "Insufficient leaf region or low visual contrast in the uploaded frame.",
            "फोटो में पत्ती का हिस्सा बहुत कम या धुंधला दिखाई दिया।",
            "फोटोमध्ये पानाचा भाग खूप कमी किंवा अंधुक दिसत आहे.",
        ),
        "causes": l10n(
            "Camera blur, dark shadows, or background soil/sky occupying most of the photo.",
            "कैमरा हिलना, गहरी छाया या पृष्ठभूमि का अधिक हिस्सा होना।",
            "कॅमेरा हलणे, सावली किंवा पानाऐवजी माती/आकाश जास्त असणे.",
        ),
        "treatment": l10n(
            "Retake the photo in bright indirect daylight with one affected leaf filling most of the frame.",
            "प्रभावित पत्ती को फ्रेम के बीच में रखकर साफ दिन की रोशनी में दोबारा फोटो लें।",
            "बाधित पान कॅमेऱ्याच्या मध्यभागी ठेवून दिवसाच्या स्वच्छ प्रकाशात पुन्हा फोटो घ्या.",
        ),
        "prevention": l10n(
            "Hold a plain paper or hand behind the leaf so focus locks cleanly onto symptoms.",
            "पत्ती के पीछे सादा कागज या हाथ रखकर साफ फोकस के साथ फोटो खींचें।",
            "पानाच्या मागे पांढरा कागद किंवा हात धरून स्पष्ट फोकससह फोटो काढा.",
        ),
        "advisory_issue": "unclear",
    },
}

LOW_CONFIDENCE_NOTE = l10n(
    "Confidence is moderate/low. Please retake a closer, well-lit photo of a single leaf or verify with a local Krishi Sevak before spraying.",
    "विश्वास स्तर कम/मध्यम है। कृपया छिड़काव से पहले साफ रोशनी में एक पत्ती की नजदीकी फोटो दोबारा लें या कृषि सेवक से जाँच कराएँ।",
    "खात्री पातळी कमी/मध्यम आहे. कृपया फवारणीपूर्वी स्वच्छ प्रकाशात एका पानाचा जवळून फोटो पुन्हा घ्या किंवा कृषी सेवकांकडून खात्री करा.",
)

DISCLAIMER = l10n(
    "Automated visual screening using OpenCV color and lesion analysis. Confirm with a local agriculture officer before spraying.",
    "यह ओपनसीवी रंग और धब्बा विश्लेषण पर आधारित प्रारंभिक जाँच है। छिड़काव से पहले कृषि अधिकारी से पुष्टि करें।",
    "ही ओपनसीव्ही रंग व डाग विश्लेषणावर आधारित प्राथमिक तपासणी आहे. फवारणीपूर्वी कृषी अधिकाऱ्यांकडून खात्री करा.",
)
