"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  GraduationCap,
  Search,
  Volume2,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  BookOpen,
  PlayCircle,
  Sprout,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, pickL10n } from "@/lib/i18n";
import { loadSnapshot, saveSnapshot } from "@/lib/offline";
import { speakText } from "@/components/VoiceAssistant";
import { PlantingPlaybooksSection } from "@/components/PlantingPlaybooksSection";

interface CourseLesson {
  id: string;
  category: string;
  title: L10n;
  popular?: boolean;
  cropsTag?: string[];
  summary: L10n;
  steps: string[];
  farmExample: string;
  pros: string;
  cons: string;
  investment: string;
  equipment: string;
  tips: string;
  verifiedSourceName: string;
  verifiedUrl: string;
  youtubeUrl?: string;
}

interface AgricultureTypeGuide {
  id: string;
  image: string;
  name: string;
  tagline: string;
  crops: string;
  investment: string;
  waterSaving: string;
  summary: string;
  steps: string[];
  youtubeUrl: string;
}

const AGRICULTURE_TYPES: AgricultureTypeGuide[] = [
  {
    id: "type-organic",
    image: "/images/harvest-field.jpg",
    name: "Organic Farming (जैविक खेती / सेंद्रिय शेती)",
    tagline: "Zero synthetic chemicals • Vermicompost, bio-fertilizers & biopesticides",
    crops: "Turmeric, Ginger, Soybean, Spices, Vegetables, Basmati",
    investment: "₹6,000–₹18,000 / acre",
    waterSaving: "15–25% higher moisture retention",
    summary: "Replaces synthetic NPK and chemical pesticides with vermicompost, green manuring, Azotobacter/Rhizobium, Neem oil, and crop rotation to earn premium export & organic mandi rates.",
    steps: [
      "Test soil organic carbon & enrich beds with 2–3 tonnes/acre well-decomposed vermicompost.",
      "Treat seeds with Trichoderma & bio-fertilizers before sowing; grow sunhemp/dhaincha for green manure.",
      "Apply yellow sticky traps, pheromone lures, and Dashaparni / Neem extracts for pest control.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=organic+farming+training+ICAR+DD+Kisan+India",
  },
  {
    id: "type-natural",
    image: "/images/type-natural-ifs.jpg",
    name: "Natural Farming (ZBNF / प्राकृतिक खेती)",
    tagline: "Desi cow Jeevamrit, Beejamrit, Acchadana mulching & Waaphasa aeration",
    crops: "Pulses, Millets (Jowar/Bajra), Sugarcane, Intercropped Cotton",
    investment: "₹1,500–₹4,000 / acre (Lowest cost)",
    waterSaving: "35–45% via straw mulching",
    summary: "Uses indigenous microbial cultures (Beejamrit seed coating + Jeevamrit soil drench) and heavy crop-residue mulching to eliminate purchased chemical inputs and stabilize soil microbiome.",
    steps: [
      "Prepare Beejamrit (cow dung, urine, lime, forest soil) and coat seeds 24 hrs before sowing.",
      "Ferment Jeevamrit drum (dung, urine, jaggery, besan, water) for 48 hrs and apply with every irrigation.",
      "Cover inter-rows with 4-inch dry crop mulch to lock moisture and suppress weeds naturally.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=natural+farming+jeevamrit+beejamrit+ICAR+training",
  },
  {
    id: "type-hydroponics",
    image: "/images/type-hydroponics.jpg",
    name: "Hydroponics (जलकृषी / सोइललेस खेती)",
    tagline: "NFT channels & cocopeat DWC with EC/pH calibrated nutrient film",
    crops: "Lettuce, Basil, Spinach, Strawberry, Cherry Tomato, Capsicum",
    investment: "₹60,000–₹4.5 Lakh (100–500 sq.m)",
    waterSaving: "85–90% recirculated water",
    summary: "Soil-free controlled cultivation where roots receive oxygen-rich mineral nutrient solution at exact EC (1.2–2.4 mS/cm) and pH (5.5–6.2), enabling 2x–3x faster cycles near urban buyers.",
    steps: [
      "Set up UV-stabilized NFT channels or cocopeat grow bags inside a shade-net or polyhouse.",
      "Maintain RO/low-TDS reservoir water at pH 5.8 and monitor EC daily with calibrated meters.",
      "Keep dissolved oxygen >6 mg/L via air stones and harvest in 28–35 days cleanly.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=hydroponics+farming+in+India+complete+tutorial+YouTube",
  },
  {
    id: "type-aquaponics",
    image: "/images/type-aquaponics.jpg",
    name: "Aquaponics (मत्स्य + जलकृषी)",
    tagline: "Closed-loop fish tank + bio-filter + grow bed dual income system",
    crops: "Tilapia / Pangasius Fish + Mint, Coriander, Spinach, Tomatoes",
    investment: "₹85,000–₹5 Lakh",
    waterSaving: "90% closed recirculation",
    summary: "Ammonia-rich fish tank water is converted by nitrifying bacteria into plant-ready nitrates in hydroponic gravel beds, returning clean filtered water back to the fish.",
    steps: [
      "Install 1,000–5,000L fish tank with solids separator and biological moving-bed filter.",
      "Cycle bio-filter for 3 weeks until Nitrosomonas & Nitrobacter bacteria convert ammonia to nitrate.",
      "Stock hardy Tilapia and plant leafy greens in expanded clay media beds.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=aquaponics+farming+India+setup+guide+YouTube",
  },
  {
    id: "type-aeroponics",
    image: "/images/smart-greenhouse.jpg",
    name: "Aeroponics (वायुकृषी / मिस्ट रूट्स)",
    tagline: "Fine nutrient mist sprayed on suspended roots for maximum aeration",
    crops: "Seed Potato Micro-tubers, Saffron, Herbs, Strawberry",
    investment: "₹1.2–₹6 Lakh per climate room",
    waterSaving: "95% water saving vs open field",
    summary: "Roots hang inside dark enclosed chambers while high-pressure foggers deliver timed micro-droplets of nutrient solution, preventing soil-borne diseases and boosting seed tuber counts 8x.",
    steps: [
      "Build insulated root-mist boxes with 50-micron high-pressure nozzles and timer relays.",
      "Program mist cycles (e.g., 15s ON / 3 min OFF) and backup inverter/battery protection.",
      "Sanitize reservoirs weekly with food-grade hydrogen peroxide protocols.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=aeroponics+seed+potato+farming+India+CPRI+ICAR",
  },
  {
    id: "type-polyhouse",
    image: "/images/smart-greenhouse.jpg",
    name: "Polyhouse & Shade-Net Farming (संरक्षित शेती)",
    tagline: "Climate-buffered export vegetables & floriculture (50% NHB subsidy)",
    crops: "Coloured Capsicum, Seedless Cucumber, Gerbera, Dutch Rose, Tomato",
    investment: "₹750–₹1,100 / sq.m (50% MIDH/NHB subsidy eligible)",
    waterSaving: "60% via foggers & drip fertigation",
    summary: "UV polyfilm and insect-proof side nets block extreme summer heat, hailstorms, and virus vectors (whitefly/thrips), yielding 3x higher Grade-A harvest per sq.m.",
    steps: [
      "Apply via MahaDBT / NHB for protected cultivation subsidy before construction starts.",
      "Prepare raised solarized cocopeat-vermicompost beds with dual inline drip + overhead foggers.",
      "Follow daily fertigation schedules and vertical trellising/pruning.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=polyhouse+greenhouse+farming+subsidy+India+DD+Kisan",
  },
  {
    id: "type-precision",
    image: "/images/agro-drone.jpg",
    name: "Precision, Satellite & Drone Farming (स्मार्ट शेती)",
    tagline: "NDVI stress maps, IoT soil sensors & DGCA Kisan Drone spot spraying",
    crops: "Sugarcane, Cotton, Onion, Soybean, Grapes, Pomegranate",
    investment: "₹500–₹800/acre drone rental (up to 40–100% CHC subsidy)",
    waterSaving: "30% fertilizer & spray reduction",
    summary: "Uses Sentinel-2 NDVI satellite maps, weather windows, variable-rate fertigation, and nano-urea drone spraying to treat only stressed zones instead of blanket spraying.",
    steps: [
      "Check Sentinel-2 NDVI stress and wind/rain spray window on ShetiSutra AI Tools before spraying.",
      "Use DGCA-certified Kisan Drone for fast uniform foliar application (1 acre in 8–10 mins).",
      "Calibrate drip runtime by automated tensiometer or evapotranspiration (ET0) readings.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=Kisan+drone+precision+agriculture+training+ICAR+India",
  },
  {
    id: "type-integrated",
    image: "/images/type-natural-ifs.jpg",
    name: "Integrated & Mixed Farming (एकात्मिक शेती - IFS)",
    tagline: "Crop + Dairy/Goat + Poultry + Azolla + Vermicompost circular profit",
    crops: "Fodder Maize + Onion/Pulses + Dairy Cows / Osmanabadi Goats + Fish Pond",
    investment: "₹35,000–₹1.5 Lakh modular setup",
    waterSaving: "Year-round multi-source resilience",
    summary: "Eliminates single-crop market risk by linking crop residues to livestock fodder, livestock manure to biogas/vermicompost, and farm pond water to horticulture.",
    steps: [
      "Dedicate 10% area to perennial fodder (Super Napier / Lucerne) and Azolla pits.",
      "Recycle cow/goat shed slurry directly into farm vermicompost & Jeevamrit units.",
      "Earn weekly cashflow from milk/eggs alongside seasonal crop harvests.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=integrated+farming+system+IFS+model+ICAR+DD+Kisan",
  },
  {
    id: "type-dryland",
    image: "/images/drip-irrigation.jpg",
    name: "Dryland / Rainfed Watershed Farming (कोरडवाहू शेती)",
    tagline: "Bori-bunds, farm ponds (Shet-Tale), millets & drought-tolerant varieties",
    crops: "Jowar, Bajra, Tur (Arhar), Gram, Groundnut, Custard Apple",
    investment: "₹3,000–₹9,000 / acre (MGNREGS/PMKSY farm pond support)",
    waterSaving: "Captures 100% runoff for critical protective irrigation",
    summary: "Designed for semi-arid districts (Marathwada, Vidarbha, Deccan) using broad-bed furrow (BBF), farm ponds, and hardy millet/pulse varieties to prevent crop failure during dry spells.",
    steps: [
      "Plough across the slope (contour farming) and use Broad-Bed Furrow (BBF) planter.",
      "Harvest monsoon runoff into a plastic-lined Shet-Tale (farm pond) for 1–2 life-saving irrigations.",
      "Intercrop Soybean + Tur or Bajra + Green Gram for assured yield.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=dryland+rainfed+agriculture+CRIDA+ICAR+Maharashtra",
  },
  {
    id: "type-agroforestry",
    image: "/images/hero-farm.jpg",
    name: "Agroforestry & Vertical/Urban Farming (कृषी वनीकरण / व्हर्टिकल)",
    tagline: "Timber/fruit alleys + shade-tolerant spices OR stacked microgreens",
    crops: "Teak/Melia Dubia + Turmeric | Pomegranate + Drumstick | Stacked Microgreens",
    investment: "₹15,000–₹80,000 depending on open boundary vs urban rack",
    waterSaving: "Microclimate windbreak reduces ET0 by 20%",
    summary: "Combines perennial boundary/alley trees (fruit, bamboo, teak) for long-term wealth with annual intercrops — or vertically stacked LED racks in high-density urban rooms.",
    steps: [
      "Plant windbreak timber/fruit rows along East–West or boundary lines with wide 12x12 ft alley spacing.",
      "Grow shade-tolerant ginger/turmeric or short legumes in alleys during years 1–4.",
      "Register trees under Sub-Mission on Agroforestry for sapling incentives.",
    ],
    youtubeUrl: "https://www.youtube.com/results?search_query=agroforestry+model+vertical+farming+India+ICAR",
  },
];

const CATEGORIES_25 = [
  "Agriculture Basics",
  "Soil Science",
  "Soil Testing",
  "Land Preparation",
  "Seed Selection",
  "Planting Methods",
  "Irrigation Techniques",
  "Fertilizer Management",
  "Organic Farming",
  "Natural Farming",
  "Pest Management",
  "Disease Management",
  "Weed Management",
  "Greenhouse Farming",
  "Polyhouse Farming",
  "Hydroponics",
  "Aquaponics",
  "Precision Agriculture",
  "Smart Farming",
  "Drone Technology",
  "Farm Machinery",
  "Harvesting",
  "Post-Harvest Management",
  "Agricultural Marketing",
  "Government Schemes",
];

const LESSONS: CourseLesson[] = CATEGORIES_25.map((cat, index) => {
  const details: Record<string, Partial<CourseLesson>> = {
    "Agriculture Basics": {
      popular: true,
      cropsTag: ["onion", "soybean", "wheat"],
      title: { en: "Kharif, Rabi & Zaid Season Planning", hi: "खरीफ, रबी व जायद फसल चक्र", mr: "खरीप, रब्बी व उन्हाळी हंगाम नियोजन" },
      summary: {
        en: "Understand Indian monsoon, winter, and summer cropping windows, rainfall alignment, and crop rotation.",
        hi: "भारत की तीन कृषि ऋतुओं, वर्षा के समय और फसल चक्र की बुनियादी समझ।",
        mr: "भारतातील तीन शेती हंगाम, पावसाचे वेळापत्रक आणि पीक फेरपालटीची मूलभूत माहिती.",
      },
      steps: [
        "Match Kharif sowing with arrival of steady June monsoon (~65 mm rain).",
        "Plan Rabi wheat/onion/gram right after Kharif moisture retention in October–November.",
        "Keep legume crops in rotation to restore soil nitrogen naturally.",
      ],
      investment: "₹0 (planning knowledge)",
      equipment: "Farm diary / digital calendar",
      verifiedSourceName: "ICAR Crop Calendar Portal",
      verifiedUrl: "https://icar.org.in/",
    },
    "Soil Science": {
      cropsTag: ["cotton", "soybean", "onion"],
      title: { en: "Understanding Loam, Black Cotton & Soil Structure", hi: "मिट्टी की संरचना व प्रकार", mr: "मातीचे प्रकार व रचना (काळी, तांबडी, गाळाची)" },
      summary: {
        en: "Learn why pore space, organic carbon, pH (6.5–7.5), and drainage dictate fertilizer uptake.",
        hi: "मिट्टी के pH (6.5–7.5), जैविक कार्बन और जलनिकास का महत्व जानें।",
        mr: "मातीचा सामू (pH ६.५–७.५), सेंद्रिय कर्ब आणि निचरा पिकासाठी का महत्त्वाचा आहे ते शिका.",
      },
      steps: [
        "Test drainage by digging a 30 cm pit and timing water infiltration.",
        "Avoid heavy tillage when black cotton soil is wet to prevent compaction.",
        "Build organic carbon (>0.6%) using compost and green manuring.",
      ],
      investment: "₹1,500–₹3,000/acre for compost/green manure",
      verifiedSourceName: "NBSS&LUP Soil Portal",
      verifiedUrl: "https://www.nbsslup.in/",
    },
    "Soil Testing": {
      popular: true,
      cropsTag: ["onion", "tomato", "sugarcane"],
      title: { en: "How to Sample Soil & Read Soil Health Card", hi: "मिट्टी नमूना लेना व कार्ड समझना", mr: "माती नमुना कसा घ्यावा व पत्रिका वाचन" },
      summary: {
        en: "Collect a clean V-shaped 15 cm soil core before sowing and cut unnecessary DAP/Urea bills.",
        hi: "बुवाई से पहले 15 सेमी गहरा V-आकार का नमूना लेकर खाद खर्च बचाएं।",
        mr: "पेरणीपूर्वी १५ सेमी खोल V आकाराचा नमुना घेऊन अनावश्यक खत खर्च टाळा.",
      },
      steps: [
        "Take 8–10 zig-zag V-cuts at 15 cm depth across one uniform field.",
        "Mix cleanly on cloth, dry in shade, quarter down to 500 g sample.",
        "Send to KVK/Govt Soil Lab every 2 years and enter pH/NPK in ShetiSutra Advisory.",
      ],
      investment: "₹50–₹250 per lab test (Govt/KVK)",
      equipment: "Spade, clean bucket, cloth bag",
      verifiedSourceName: "Soil Health Card (Govt of India)",
      verifiedUrl: "https://soilhealth.dac.gov.in/",
    },
    "Irrigation Techniques": {
      popular: true,
      cropsTag: ["onion", "sugarcane", "grape", "tomato"],
      title: { en: "Drip vs Sprinkler Efficiency & Maintenance", hi: "ड्रिप व स्प्रिंकलर सिंचाई तकनीक", mr: "ठिबक व तुषार सिंचन देखभाल" },
      summary: {
        en: "Cut water consumption by 40–55%, apply water-soluble fertilizers evenly, and flush lateral clogging.",
        hi: "40–55% पानी बचाएं, फर्टिगेशन करें और लैटरल जाम होने से बचाएं।",
        mr: "४०–५५% पाणी वाचवा, विद्राव्य खते द्या आणि ठिबक नळ्या स्वच्छ ठेवा.",
      },
      investment: "₹25,000–₹40,000/acre (up to 55–80% PMKSY subsidy)",
      equipment: "Sand/disc filter, venturi injector, lateral flush valve",
      verifiedSourceName: "PMKSY Per Drop More Crop",
      verifiedUrl: "https://pmksy.gov.in/",
    },
    "Organic Farming": {
      popular: true,
      cropsTag: ["turmeric", "tomato", "onion"],
      title: { en: "Vermicompost, Bio-Fertilizers & Crop Residue", hi: "वर्मीकम्पोस्ट व जैविक खाद", mr: "गांडूळ खत व सेंद्रिय शेती" },
      summary: {
        en: "Convert farm waste into rich vermicompost and boost beneficial soil microbes safely.",
        hi: "खेत के कचरे से वर्मीकम्पोस्ट बनाएं और मिट्टी की उर्वरता बढ़ाएं।",
        mr: "शेतातील काडीकचऱ्यापासून गांडूळ खत तयार करून जमीन सुपीक बनवा.",
      },
      investment: "₹5,000–₹12,000 per vermicompost bed unit",
      verifiedSourceName: "Jaivik Kheti / PKVY",
      verifiedUrl: "https://jaivikkheti.in/",
    },
    "Natural Farming": {
      title: { en: "Jeevamrut, Beejamrut & Zero-Budget Inputs", hi: "जीवामृत व प्राकृतिक खेती", mr: "जीवामृत, बीजामृत व नैसर्गिक शेती" },
      summary: {
        en: "Prepare fermented microbial cultures on-farm using cow dung, urine, jaggery, and gram flour.",
        hi: "देसी गाय के गोबर, गोमूत्र, गुड़ व बेसन से खेत पर जीवामृत तैयार करें।",
        mr: "शेतातच शेण, गोमूत्र, गूळ व बेसन वापरून जीवामृत व बीजामृत बनवा.",
      },
      verifiedSourceName: "NITI Aayog / BPKP Natural Farming",
      verifiedUrl: "https://naturalfarming.dac.gov.in/",
    },
    "Government Schemes": {
      popular: true,
      title: { en: "PM-KISAN, Namo Shetkari & Crop Insurance", hi: "पीएम-किसान, नमो शेतकरी व फसल बीमा", mr: "पीएम-किसान, नमो शेतकरी व पीक विमा" },
      summary: {
        en: "Track e-KYC, land seeding, PMFBY deadline alerts, and MahaDBT subsidy applications.",
        hi: "e-KYC, फसल बीमा समय-सीमा और सब्सिडी आवेदन प्रक्रिया समझें।",
        mr: "e-KYC, पीक विमा अंतिम मुदत आणि महाडीबीटी अनुदान अर्ज प्रक्रिया पहा.",
      },
      verifiedSourceName: "PMFBY & MahaDBT Official",
      verifiedUrl: "https://pmfby.gov.in/",
    },
  };

  const d = details[cat] || {};
  return {
    id: `lesson-${index + 1}`,
    category: cat,
    popular: d.popular ?? index < 6,
    cropsTag: d.cropsTag ?? ["onion", "tomato", "soybean"],
    title: d.title || { en: `${cat} — Practical Farmer Field Guide`, hi: `${cat} — व्यावहारिक कृषि गाइड`, mr: `${cat} — शेतकरी मार्गदर्शन` },
    summary:
      d.summary || {
        en: `Step-by-step field practices, cost planning, and ICAR-aligned field guidelines for ${cat.toLowerCase()}.`,
        hi: `${cat} से जुड़े व्यावहारिक कदम, उपकरण, निवेश अनुमान और खेत उदाहरण जानें।`,
        mr: `${cat} विषयी प्रत्यक्ष शेतीतील टप्पे, आवश्यक अवजारे आणि खर्च नियोजन शिका.`,
      },
    steps:
      d.steps || [
        `Assess current field readiness and crop requirements before applying ${cat.toLowerCase()}.`,
        "Follow calibrated regional dosage/spacing recommended by your local Krishi Vigyan Kendra (KVK).",
        "Record inputs, cost, and crop response in ShetiSutra to refine your next season.",
      ],
    farmExample: `Maharashtra farmer pilot plot implementing ${cat} lowered input wastage and improved seasonal consistency across 2-acre irrigated blocks.`,
    pros: "Improves resource efficiency, builds resilient crop growth, and avoids guesswork.",
    cons: "Requires initial learning time and consistent field monitoring.",
    investment: d.investment || "₹1,500–₹15,000 depending on scale/subsidy",
    equipment: d.equipment || "Standard hand tools, protective gear, measuring kit",
    tips: `Always combine ${cat.toLowerCase()} with soil health testing and timely weather forecast checks.`,
    verifiedSourceName: d.verifiedSourceName || "ICAR / KVK Agricultural Knowledge",
    verifiedUrl: d.verifiedUrl || "https://icar.org.in/",
    youtubeUrl:
      d.youtubeUrl ||
      `https://www.youtube.com/results?search_query=${encodeURIComponent(cat + " farming guide ICAR DD Kisan India")}`,
  };
});

export default function LearningHubPage() {
  const { farmer, token, lang } = useAuth();
  const [academyMode, setAcademyMode] = useState<"university" | "planting" | "playbooks">("university");
  const [tab, setTab] = useState<"all" | "continue" | "popular" | "recommended" | "recent" | "saved" | "completed">("all");
  const [selectedCat, setSelectedCat] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [showAllTypes, setShowAllTypes] = useState(true);
  const [activeLesson, setActiveLesson] = useState<CourseLesson>(LESSONS[0]);

  const [viewedIds, setViewedIds] = useState<string[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [quiz, setQuiz] = useState<{ questions?: { id: string; question: string; options: string[]; answerIndex: number; explanation: string }[] } | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramSection = params.get("section");
    if (paramSection === "planting" || paramSection === "playbooks") {
      setAcademyMode(paramSection);
    }
    const paramCat = params.get("cat");
    if (paramCat) {
      setSelectedCat(paramCat);
      const found = LESSONS.find((l) => l.category === paramCat);
      if (found) setActiveLesson(found);
    }

    const cached = loadSnapshot<{ viewedIds?: string[]; completedIds?: string[]; savedIds?: string[] }>("learning_progress");
    if (cached?.data) {
      setViewedIds(cached.data.viewedIds || []);
      setCompletedIds(cached.data.completedIds || []);
      setSavedIds(cached.data.savedIds || []);
    }

    apiRequest<{ questions?: { id: string; question: string; options: string[]; answerIndex: number; explanation: string }[] }>(
      `/api/ai/learning/quiz?crop=${farmer?.primaryCrop || "onion"}`
    )
      .then(setQuiz)
      .catch(() => undefined);

    if (token) {
      apiRequest<{ viewedIds: string[]; completedIds: string[]; savedIds: string[] }>(
        "/api/advisory/learning/progress",
        { cacheKey: "learning_progress" }
      )
        .then((res) => {
          setViewedIds(res.viewedIds || []);
          setCompletedIds(res.completedIds || []);
          setSavedIds(res.savedIds || []);
        })
        .catch(() => undefined);
    }
  }, [token]);

  const syncProgress = async (lessonId: string, status?: "viewed" | "completed", bookmarked?: boolean) => {
    const nextViewed = [lessonId, ...viewedIds.filter((id) => id !== lessonId)];
    let nextCompleted = completedIds;
    let nextSaved = savedIds;

    if (status === "completed" && !completedIds.includes(lessonId)) {
      nextCompleted = [...completedIds, lessonId];
    }
    if (bookmarked !== undefined) {
      nextSaved = bookmarked
        ? [...savedIds.filter((id) => id !== lessonId), lessonId]
        : savedIds.filter((id) => id !== lessonId);
    }

    setViewedIds(nextViewed);
    setCompletedIds(nextCompleted);
    setSavedIds(nextSaved);
    saveSnapshot("learning_progress", {
      viewedIds: nextViewed,
      completedIds: nextCompleted,
      savedIds: nextSaved,
    });

    if (token) {
      apiRequest<{ viewedIds: string[]; completedIds: string[]; savedIds: string[] }>(
        "/api/advisory/learning/progress",
        {
          method: "POST",
          body: JSON.stringify({ lessonId, status, bookmarked }),
        }
      )
        .then((res) => {
          setViewedIds(res.viewedIds || nextViewed);
          setCompletedIds(res.completedIds || nextCompleted);
          setSavedIds(res.savedIds || nextSaved);
        })
        .catch(() => undefined);
    }
  };

  const openLesson = (lesson: CourseLesson) => {
    setActiveLesson(lesson);
    syncProgress(lesson.id, completedIds.includes(lesson.id) ? "completed" : "viewed").catch(() => undefined);
  };

  const filteredLessons = useMemo(() => {
    const q = search.trim().toLowerCase();
    const myCrop = (farmer?.primaryCrop || "onion").toLowerCase();

    return LESSONS.filter((l) => {
      if (selectedCat !== "All" && l.category !== selectedCat) return false;
      if (tab === "popular" && !l.popular) return false;
      if (tab === "recommended" && !l.cropsTag?.includes(myCrop)) return false;
      if (tab === "recent" && !viewedIds.includes(l.id)) return false;
      if (tab === "continue" && (!viewedIds.includes(l.id) || completedIds.includes(l.id))) return false;
      if (tab === "saved" && !savedIds.includes(l.id)) return false;
      if (tab === "completed" && !completedIds.includes(l.id)) return false;
      if (!q) return true;
      return (
        l.category.toLowerCase().includes(q) ||
        l.title.en.toLowerCase().includes(q) ||
        l.title.hi.toLowerCase().includes(q) ||
        l.title.mr.toLowerCase().includes(q)
      );
    });
  }, [tab, selectedCat, search, farmer, viewedIds, completedIds, savedIds]);

  const progressPct = Math.round((completedIds.length / LESSONS.length) * 100);
  const isSaved = savedIds.includes(activeLesson.id);
  const isCompleted = completedIds.includes(activeLesson.id);

  return (
    <div className="space-y-6">
      {/* Header & Overall Learning Dashboard Progress */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] px-3 py-1 text-[11px] font-bold text-[#15803d] dark:text-[#A5F02F]">
              <GraduationCap className="h-3.5 w-3.5" />
              ShetiSutra Learning Hub (25 Categories)
            </span>
            <h1 className="mt-1.5 text-2xl font-bold text-[#0D2414] dark:text-white">
              {pickL10n(
                {
                  en: "Practical Agriculture University for Farmers",
                  hi: "किसानों के लिए व्यावहारिक कृषि शिक्षण मंच",
                  mr: "शेतकऱ्यांसाठी सोपे व परिपूर्ण कृषी शिक्षण केंद्र",
                },
                lang
              )}
            </h1>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              Marathi, Hindi &amp; English voice narration • Offline accessible • ICAR / KVK verified references.
            </p>
          </div>

          <div className="overflow-hidden rounded-md border border-[#d1e3d6] dark:border-[#163621]">
            <img src="/images/smart-greenhouse.jpg" alt="Agronomist reviewing smart farming lessons" className="h-24 w-44 object-cover" />
          </div>

          <div className="min-w-[200px] rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] p-3">
            <div className="flex justify-between text-xs font-bold">
              <span className="text-[#36503e] dark:text-[#A7B9AC]">Learning Progress</span>
              <span className="text-[#15803d] dark:text-[#A5F02F]">{completedIds.length}/{LESSONS.length} ({progressPct}%)</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#edf5ef] dark:bg-[#050805] border border-[#d1e3d6] dark:border-[#143B25]">
              <div className="h-full bg-gradient-to-r from-[#19C765] to-[#A5F02F]" style={{ width: `${Math.max(4, progressPct)}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-[#4b6352] dark:text-[#A7B9AC]">
              <span>Viewed: {viewedIds.length}</span>
              <span>Saved: {savedIds.length}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Unified Option Selector: Practical Agriculture University | 12 Planting Techniques | 12 Crop Playbooks */}
      <div className="grid grid-cols-1 gap-2 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1.5 sm:grid-cols-3 dark:border-[#164028] dark:bg-[#070B08]">
        {[
          {
            id: "university" as const,
            label: pickL10n(
              {
                en: "Practical Agriculture University (25 Courses)",
                hi: "व्यावहारिक कृषि विश्वविद्यालय (25 कोर्स)",
                mr: "व्यावहारिक कृषी विद्यापीठ (२५ अभ्यासक्रम)",
              },
              lang
            ),
          },
          {
            id: "planting" as const,
            label: pickL10n(
              {
                en: "12 Planting Techniques",
                hi: "12 रोपण तकनीकें",
                mr: "१२ लागवड पद्धती",
              },
              lang
            ),
          },
          {
            id: "playbooks" as const,
            label: pickL10n(
              {
                en: "12 Crop Playbooks",
                hi: "12 फसल खेती गाइड",
                mr: "१२ पीक मार्गदर्शिका",
              },
              lang
            ),
          },
        ].map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setAcademyMode(opt.id)}
            className={`rounded-sm px-3.5 py-2.5 text-xs font-extrabold transition ${
              academyMode === opt.id
                ? "bg-[#A5F02F] text-[#050805] shadow-sm"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {academyMode === "planting" && (
        <PlantingPlaybooksSection mode="planting" lang={lang} primaryCrop={farmer?.primaryCrop} />
      )}

      {academyMode === "playbooks" && (
        <PlantingPlaybooksSection mode="playbooks" lang={lang} primaryCrop={farmer?.primaryCrop} />
      )}

      {academyMode === "university" && (
        <>
      {/* Dashboard Tabs & Search */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all" as const, label: "All 25" },
                { id: "continue" as const, label: "Continue" },
                { id: "popular" as const, label: "Popular" },
                { id: "recommended" as const, label: "Recommended" },
                { id: "recent" as const, label: `Recent (${viewedIds.length})` },
                { id: "saved" as const, label: `Saved (${savedIds.length})` },
                { id: "completed" as const, label: `Completed (${completedIds.length})` },
              ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-sm px-3 py-1.5 text-xs font-bold transition ${
                  tab === t.id ? "bg-[#A5F02F] text-[#050805]" : "border border-[#d1e3d6] dark:border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] text-[#36503e] dark:text-[#A7B9AC]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#52705b] dark:text-[#789582]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topic..."
              className="input h-9 min-h-0 rounded-md pl-9 text-xs"
            />
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCat("All")}
            className={`shrink-0 rounded-sm px-3 py-1 text-[11px] font-bold ${
              selectedCat === "All" ? "bg-[#19C765] text-[#050805]" : "border border-[#d1e3d6] dark:border-[#163621] bg-[#edf5ef] dark:bg-[#070B08] text-[#36503e] dark:text-[#A7B9AC]"
            }`}
          >
            All Categories
          </button>
          {CATEGORIES_25.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setSelectedCat(c)}
              className={`shrink-0 rounded-sm px-3 py-1 text-[11px] font-bold ${
                selectedCat === c ? "bg-[#19C765] text-[#050805]" : "border border-[#d1e3d6] dark:border-[#163621] bg-[#edf5ef] dark:bg-[#070B08] text-[#36503e] dark:text-[#A7B9AC]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* Types of Agriculture Comprehensive Field Matrix */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-sm border border-[#163621] bg-[#070B08] px-2 py-0.5 text-[10px] font-bold uppercase text-[#A5F02F]">
              Types of Agriculture • 10 Complete Models
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-[#0D2414] dark:text-white">
              Types of Agriculture &amp; Modern Farming Systems
            </h2>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              Organic, Natural (ZBNF), Hydroponics, Aquaponics, Aeroponics, Polyhouse, Precision Drone, Integrated (IFS), Dryland &amp; Agroforestry — with YouTube video tutorials.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAllTypes((v) => !v)}
            className="btn-secondary min-h-0 px-3 py-1.5 text-xs"
          >
            {showAllTypes ? "Hide Types Matrix" : "Show All 10 Agriculture Types"}
          </button>
        </div>

        {showAllTypes && (
          <div className="grid gap-4 md:grid-cols-2">
            {AGRICULTURE_TYPES.map((t) => (
              <div key={t.id} className="overflow-hidden rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] flex flex-col justify-between">
                <div className="relative h-44 w-full overflow-hidden border-b border-[#163621]">
                  <img
                    src={t.image}
                    alt={t.name}
                    className="h-full w-full object-cover transition duration-500 hover:scale-105"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 rounded-sm border border-[#19C765]/50 bg-black/85 px-2.5 py-0.5 text-[11px] font-bold text-[#A5F02F]">
                    {t.waterSaving}
                  </span>
                </div>
                <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#0D2414] dark:text-white">{t.name}</h3>
                    <div className="text-[11px] font-semibold text-[#19C765]">{t.tagline}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(`${t.name}. ${t.summary} Steps: ${t.steps.join(" ")}`, lang)}
                    className="btn-lime min-h-0 shrink-0 px-2.5 py-1 text-[11px]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Listen
                  </button>
                </div>

                <p className="text-xs leading-relaxed text-[#36503e] dark:text-[#A7B9AC]">{t.summary}</p>

                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="rounded-sm border border-[#163621] bg-white dark:bg-[#000000] p-2">
                    <div className="text-[#789582]">Best Crops</div>
                    <div className="font-bold text-[#0D2414] dark:text-white">{t.crops}</div>
                  </div>
                  <div className="rounded-sm border border-[#163621] bg-white dark:bg-[#000000] p-2">
                    <div className="text-[#789582]">Investment</div>
                    <div className="font-bold text-[#A5F02F]">{t.investment}</div>
                  </div>
                  <div className="rounded-sm border border-[#163621] bg-white dark:bg-[#000000] p-2">
                    <div className="text-[#789582]">Water Efficiency</div>
                    <div className="font-bold text-[#19C765]">{t.waterSaving}</div>
                  </div>
                </div>

                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#36503e] dark:text-[#A7B9AC]">
                  {t.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>

                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={t.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-500 transition"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Watch YouTube Tutorial
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      setAiQuestion(`How do I start ${t.name} on ${farmer?.farmAreaAcres || 2} acres for ${farmer?.primaryCrop || "my crops"}?`);
                      try {
                        const r = await apiRequest<{ answer: string }>("/api/ai/learning/ask", {
                          method: "POST",
                          body: JSON.stringify({
                            crop: farmer?.primaryCrop || "onion",
                            topic: t.name,
                            question: `Give practical startup budget, subsidy and setup plan for ${t.name} on ${farmer?.farmAreaAcres || 2} acres.`,
                          }),
                        });
                        setAiAnswer(r.answer);
                      } catch (err) {
                        setAiAnswer(err instanceof Error ? err.message : "Could not reach AI tutor.");
                      }
                    }}
                    className="btn-secondary min-h-0 px-3 py-1.5 text-[11px]"
                  >
                    Ask AI Advisor
                  </button>
                </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Main Split View: Lesson List + Interactive Lesson Reader */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1 lg:col-span-4">
          {filteredLessons.length === 0 ? (
            <div className="card text-center text-xs text-[#52705b] dark:text-[#789582] py-8">No lessons in this filter yet.</div>
          ) : (
            filteredLessons.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => openLesson(l)}
                className={`w-full rounded-md border p-3.5 text-left transition ${
                  activeLesson.id === l.id
                    ? "border-[#A5F02F] bg-[#e3f4e8] dark:bg-[#0C1C11]"
                    : "border-[#d1e3d6] dark:border-[#163621] bg-white dark:bg-[#070B08] hover:border-[#19C765]"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#19C765]">
                  <span>{l.category}</span>
                  <div className="flex items-center gap-1">
                    {savedIds.includes(l.id) && <Bookmark className="h-3 w-3 text-[#15803d] dark:text-[#A5F02F] fill-current" />}
                    {completedIds.includes(l.id) && <CheckCircle2 className="h-3 w-3 text-[#19C765]" />}
                  </div>
                </div>
                <div className="mt-1 text-xs font-extrabold text-[#0D2414] dark:text-white">{pickL10n(l.title, lang)}</div>
              </button>
            ))
          )}
        </div>

        {/* Active Lesson Reader */}
        <article className="card space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] px-2.5 py-0.5 text-[11px] font-bold text-[#15803d] dark:text-[#A5F02F]">
                <BookOpen className="h-3 w-3" />
                {activeLesson.category}
              </span>
              <h2 className="mt-1.5 text-xl font-black text-[#0D2414] dark:text-white">{pickL10n(activeLesson.title, lang)}</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    `${pickL10n(activeLesson.title, lang)}. ${pickL10n(activeLesson.summary, lang)} ${activeLesson.steps.join(" ")}`,
                    lang
                  )
                }
                className="btn-lime min-h-0 px-3.5 py-2 text-xs"
              >
                <Volume2 className="h-4 w-4" />
                {pickL10n({ en: "Listen", hi: "सुनें", mr: "ऐका" }, lang)}
              </button>
              <button
                type="button"
                onClick={() => syncProgress(activeLesson.id, undefined, !isSaved)}
                className="btn-secondary min-h-0 px-3.5 py-2 text-xs"
              >
                <Bookmark className={`h-4 w-4 ${isSaved ? "text-[#15803d] dark:text-[#A5F02F] fill-current" : ""}`} />
                {isSaved ? "Saved" : "Save"}
              </button>
              <button
                type="button"
                onClick={() => syncProgress(activeLesson.id, "completed")}
                className={`min-h-0 px-3.5 py-2 text-xs ${isCompleted ? "btn-primary" : "btn-secondary"}`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isCompleted ? "Completed" : "Mark Complete"}
              </button>
            </div>
          </div>

          <p className="rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-4 text-sm leading-relaxed text-[#36503e] dark:text-[#A7B9AC]">
            {pickL10n(activeLesson.summary, lang)}
          </p>

          {/* Visual Diagram & Video Reference Strip */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#edf5ef] dark:bg-[#070B08] p-3.5 flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
                <Sprout className="h-5 w-5" />
              </div>
              <div className="text-xs">
                <div className="font-bold text-[#0D2414] dark:text-white">Real Farm Example</div>
                <div className="text-[#36503e] dark:text-[#A7B9AC] mt-0.5 line-clamp-3">{activeLesson.farmExample}</div>
              </div>
            </div>

            <a
              href={activeLesson.youtubeUrl || `https://www.youtube.com/results?search_query=${encodeURIComponent(activeLesson.category + " farming training India")}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-rose-500/40 bg-rose-950/20 p-3.5 flex items-center justify-between gap-3 hover:border-rose-400 transition"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-rose-600 text-white">
                  <PlayCircle className="h-5 w-5" />
                </div>
                <div className="text-xs">
                  <div className="font-bold text-white">Watch on YouTube</div>
                  <div className="text-rose-300">Video Tutorial ({activeLesson.category})</div>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-rose-400 shrink-0" />
            </a>

            <a
              href={activeLesson.verifiedUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#edf5ef] dark:bg-[#070B08] p-3.5 flex items-center justify-between gap-3 hover:border-[#19C765] transition"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#143B25] text-[#A5F02F]">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div className="text-xs">
                  <div className="font-bold text-[#0D2414] dark:text-white">Verified ICAR / Govt Resource</div>
                  <div className="text-[#19C765]">{activeLesson.verifiedSourceName}</div>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-[#A5F02F] shrink-0" />
            </a>
          </div>

          {/* Step-by-step Tutorial */}
          <div className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase text-[#15803d] dark:text-[#A5F02F]">Step-by-Step Field Tutorial</h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-[#0D2414] dark:text-white">
              {activeLesson.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-3"><strong className="text-[#19C765]">Advantages:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{activeLesson.pros}</span></div>
            <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-3"><strong className="text-amber-300">Disadvantages:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{activeLesson.cons}</span></div>
            <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-3"><strong className="text-[#0D2414] dark:text-white">Estimated Investment:</strong> <span className="text-[#15803d] dark:text-[#A5F02F]">{activeLesson.investment}</span></div>
            <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-3"><strong className="text-[#0D2414] dark:text-white">Required Equipment:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{activeLesson.equipment}</span></div>
          </div>

          <div className="rounded-xl border border-[#19C765]/30 bg-[#eef6f0] p-3 text-xs text-[#36503e] dark:bg-[#0A180F] dark:text-[#A7B9AC]">
            <strong className="text-[#15803d] dark:text-[#A5F02F]">Practical Field Tip:</strong> {activeLesson.tips}
          </div>

          {/* Interactive AI Quiz & AI Tutor Q&A */}
          <div className="border-t border-[#d1e3d6] pt-4 space-y-3 dark:border-[#143B25]">
            <h3 className="text-xs font-extrabold uppercase text-[#15803d] dark:text-[#A5F02F]">
              AI Lesson Tutor &amp; Quick Quiz
            </h3>
            <form
              className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!aiQuestion.trim()) return;
                try {
                  const r = await apiRequest<{ answer: string }>("/api/ai/learning/ask", {
                    method: "POST",
                    body: JSON.stringify({
                      crop: farmer?.primaryCrop || "onion",
                      topic: activeLesson.category,
                      question: aiQuestion,
                    }),
                  });
                  setAiAnswer(r.answer);
                } catch (err) {
                  setAiAnswer(err instanceof Error ? err.message : "Could not reach AI tutor right now.");
                }
              }}
            >
              <input
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask AI tutor about this topic..."
                className="input h-9 min-h-0 flex-1 text-xs"
              />
              <button type="submit" className="btn-lime h-9 min-h-0 px-4 text-xs">Ask AI</button>
            </form>
            {aiAnswer && (
              <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs text-[#0D2414] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]">
                {aiAnswer}
              </div>
            )}

            {quiz?.questions && (
              <div className="space-y-2">
                {quiz.questions.slice(0, 2).map((q) => (
                  <div key={q.id} className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs dark:border-[#143B25] dark:bg-[#0A120C]">
                    <div className="font-bold text-[#0D2414] dark:text-white">{q.question}</div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {q.options.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setQuizAnswers((p) => ({ ...p, [q.id]: idx }))}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            quizAnswers[q.id] === idx
                              ? idx === q.answerIndex
                                ? "bg-[#19C765] text-[#050805]"
                                : "bg-rose-500 text-white"
                              : "border border-[#d1e3d6] bg-white text-[#36503e] dark:border-[#143B25] dark:bg-[#050805] dark:text-[#A7B9AC]"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {quizAnswers[q.id] !== undefined && (
                      <div className="mt-1.5 text-[11px] text-[#15803d] dark:text-[#A5F02F]">{q.explanation}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>
      </div>
        </>
      )}
    </div>
  );
}


