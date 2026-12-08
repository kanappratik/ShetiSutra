export type Lang = "mr" | "hi" | "en";

export interface L10n {
  en: string;
  hi: string;
  mr: string;
}

export function pickL10n(value: L10n | string | undefined | null, lang: Lang): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  return value[lang] || value.en || value.hi || value.mr || "";
}

export const CROPS: { id: string; label: L10n }[] = [
  { id: "onion", label: { en: "Onion", hi: "प्याज", mr: "कांदा" } },
  { id: "tomato", label: { en: "Tomato", hi: "टमाटर", mr: "टोमॅटो" } },
  { id: "cotton", label: { en: "Cotton", hi: "कपास", mr: "कापूस" } },
  { id: "sugarcane", label: { en: "Sugarcane", hi: "गन्ना", mr: "ऊस" } },
  { id: "soybean", label: { en: "Soybean", hi: "सोयाबीन", mr: "सोयाबीन" } },
  { id: "wheat", label: { en: "Wheat", hi: "गेहूँ", mr: "गहू" } },
  { id: "rice", label: { en: "Rice", hi: "धान", mr: "भात" } },
  { id: "grape", label: { en: "Grape", hi: "अंगूर", mr: "द्राक्ष" } },
  { id: "jowar", label: { en: "Sorghum (Jowar)", hi: "ज्वार", mr: "ज्वारी" } },
  { id: "maize", label: { en: "Maize", hi: "मक्का", mr: "मका" } },
  { id: "potato", label: { en: "Potato", hi: "आलू", mr: "बटाटा" } },
  { id: "chilli", label: { en: "Chilli", hi: "मिर्च", mr: "मिरची" } },
  { id: "turmeric", label: { en: "Turmeric", hi: "हल्दी", mr: "हळद" } },
  { id: "groundnut", label: { en: "Groundnut", hi: "मूंगफली", mr: "भुईमूग" } },
];

export const UI_TEXT = {
  appName: { en: "ShetiSutra", hi: "शेतीसूत्र", mr: "शेतीसूत्र" },
  tagline: {
    en: "Smart Farming Companion",
    hi: "स्मार्ट कृषि साथी",
    mr: "स्मार्ट शेती साथी",
  },
  online: { en: "Online", hi: "ऑनलाइन", mr: "ऑनलाइन" },
  offline: { en: "Offline Mode", hi: "ऑफ़लाइन मोड", mr: "ऑफलाइन मोड" },
  syncPending: { en: "Sync pending", hi: "सिंक बाकी", mr: "सिंक बाकी" },
  voiceAssistant: { en: "Voice Assistant", hi: "वॉइस असिस्टेंट", mr: "आवाज सहाय्यक" },
  signIn: { en: "Sign In", hi: "लॉगिन", mr: "लॉगिन करा" },
  signOut: { en: "Sign Out", hi: "लॉगआउट", mr: "बाहेर पडा" },
  nav: {
    home: { en: "Dashboard", hi: "डैशबोर्ड", mr: "मुख्यपृष्ठ" },
    disease: { en: "Disease AI", hi: "रोग पहचान", mr: "रोग तपासणी" },
    advisory: { en: "Advisory", hi: "सलाह", mr: "पीक सल्ला" },
    weather: { en: "Weather", hi: "मौसम", mr: "हवामान" },
    weatherFinance: { en: "Weather & Finance", hi: "मौसम व वित्त", mr: "हवामान व हिशोब" },
    irrigation: { en: "Irrigation", hi: "सिंचाई", mr: "सिंचन" },
    automation: { en: "Automation", hi: "ऑटोमेशन", mr: "ऑटोमेशन" },
    planting: { en: "Planting", hi: "रोपण", mr: "लागवड" },
    learning: { en: "Learning Hub", hi: "लर्निंग हब", mr: "लर्निंग हब" },
    marketplace: { en: "Market", hi: "बाज़ार", mr: "बाजारपेठ" },
    finance: { en: "Finance", hi: "वित्त", mr: "हिशोब" },
    schemes: { en: "Schemes", hi: "योजनाएँ", mr: "योजना" },
    analytics: { en: "Analytics", hi: "विश्लेषण", mr: "विश्लेषण" },
    farm: { en: "GPS & Drone", hi: "जीपीएस व ड्रोन", mr: "जीपीएस व ड्रोन" },
    offline: { en: "Offline", hi: "ऑफ़लाइन", mr: "ऑफलाइन" },
  },
  features: {
    diseaseDesc: {
      en: "Upload leaf photos for instant OpenCV disease screening & treatment.",
      hi: "पत्ती की फोटो से तुरंत रोग पहचान और उपचार सलाह पाएँ।",
      mr: "पानाचा फोटो अपलोड करून रोग ओळखा आणि उपचार मिळवा.",
    },
    advisoryDesc: {
      en: "Crop-specific fertilizer, pesticide, irrigation & stage advice.",
      hi: "फसल और चरण के अनुसार खाद, दवा और सिंचाई की सलाह।",
      mr: "पिकानुसार खत, कीटकनाशक व पाणी व्यवस्थापनाचा सल्ला.",
    },
    weatherDesc: {
      en: "7-day GPS forecast, rain/heat alerts & spray window tips.",
      hi: "7-दिन का मौसम पूर्वानुमान, बारिश-गर्मी अलर्ट और फसल सलाह।",
      mr: "७ दिवसांचा हवामान अंदाज, पाऊस-उष्णता इशारे व सल्ला.",
    },
    irrigationDesc: {
      en: "Water volume planner + IoT soil moisture sensor logging.",
      hi: "पानी की मात्रा योजना और मिट्टी नमी सेंसर रिकॉर्डिंग।",
      mr: "पाणी नियोजन व माती ओलावा सेंसर नोंदी.",
    },
    marketplaceDesc: {
      en: "Buy seeds, drip kits & inputs or sell harvested crops.",
      hi: "बीज, ड्रिप किट खरीदें या अपनी फसल सीधे बेचें।",
      mr: "बियाणे व अवजारे खरेदी करा किंवा शेतीमाल विक्री करा.",
    },
    financeDesc: {
      en: "Track farm expenses, crop income, and net profit/loss.",
      hi: "खर्च, आय और शुद्ध लाभ-हानि का पूरा हिसाब रखें।",
      mr: "शेती खर्च, उत्पन्न आणि नफा-तोट्याचा हिशोब ठेवा.",
    },
    schemesDesc: {
      en: "Explore PM-KISAN, PMFBY, drip subsidies & bookmark schemes.",
      hi: "पीएम-किसान, फसल बीमा और सिंचाई सब्सिडी योजनाएँ देखें।",
      mr: "पीएम-किसान, पीक विमा, ठिबक अनुदान व इतर योजना पहा.",
    },
    analyticsDesc: {
      en: "Crop health score, 7-day risk predictions & farm history.",
      hi: "फसल स्वास्थ्य स्कोर, जोखिम अनुमान और खेत इतिहास।",
      mr: "पीक आरोग्य गुण, धोक्याचा अंदाज व शेती इतिहास.",
    },
    farmDesc: {
      en: "GPS plot map, IoT sensor pins & Drone NDVI canopy analysis.",
      hi: "जीपीएस खेत नक्शा, सेंसर पिन और ड्रोन एनडीवीआई जाँच।",
      mr: "जीपीएस शेत नकाशा, सेंसर पिन आणि ड्रोन सर्वेक्षण.",
    },
    offlineDesc: {
      en: "Use cached advisories & queue entries without internet.",
      hi: "बिना इंटरनेट के सहेजी गई सलाह देखें और डेटा सहेजें।",
      mr: "इंटरनेटशिवाय सल्ले पहा आणि नोंदी साठवून ठेवा.",
    },
  },
} as const;
