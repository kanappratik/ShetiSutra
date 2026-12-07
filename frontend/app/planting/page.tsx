"use client";

import React, { useState } from "react";
import { Layers, Wheat, Volume2, AlertCircle, CheckCircle2, Sprout } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

interface PlantingTech {
  id: string;
  name: L10n;
  pattern: "broadcast" | "rows" | "dibbling" | "bed" | "ridge" | "intercrop" | "nursery";
  steps: string[];
  crops: string;
  seedSpacing: string;
  rowSpacing: string;
  equipment: string;
  labour: string;
  pros: string;
  cons: string;
  mistakes: string;
}

const PLANTING_TECHNIQUES: PlantingTech[] = [
  {
    id: "broadcasting",
    name: { en: "1. Broadcasting", hi: "1. छिटकवाँ बुवाई", mr: "१. फोकून पेरणी" },
    pattern: "broadcast",
    steps: [
      "Plough and harrow field into fine crumb tilth and divide into irrigation checks.",
      "Mix seeds evenly with dry sand or fine compost (1:3) for uniform distribution.",
      "Cast seeds evenly across the plot in two perpendicular passes (North-South then East-West).",
      "Cover lightly with a wooden plank (planking/rotavator shallow pass) at 2–3 cm depth.",
    ],
    crops: "Fodder maize, Lucerne, Paddy (wet direct), Mustard, Coriander",
    seedSpacing: "Irregular (approx. 10–15 cm spread)",
    rowSpacing: "Random distribution (no fixed rows)",
    equipment: "Handheld basket, tractor/bullock planker",
    labour: "Low (2–3 workers/acre)",
    pros: "Fastest coverage for large dryland plots; zero specialized drill needed.",
    cons: "15–25% higher seed rate; hard to weed or run drip between rows.",
    mistakes: "Sowing into dry cloddy topsoil without light planking leads to patchy emergence.",
  },
  {
    id: "line-sowing",
    name: { en: "2. Line Sowing", hi: "2. कतार बुवाई", mr: "२. पाभरीने / ओळ पेरणी" },
    pattern: "rows",
    steps: [
      "Level soil cleanly and mark straight lines aligned with slope.",
      "Set seed drill coulters to the recommended row width and calibration depth (3–5 cm).",
      "Drill certified, fungicide-treated seeds continuously along furrows.",
      "Seal furrow lightly with covering chain or soil packer.",
    ],
    crops: "Soybean, Wheat, Jowar, Maize, Groundnut",
    seedSpacing: "5–15 cm plant-to-plant inside row",
    rowSpacing: "22.5 cm (Wheat) to 45 cm (Soybean/Jowar)",
    equipment: "Tractor/bullock seed-cum-fertilizer drill",
    labour: "Low–Medium (mechanized drill: 2 hrs/acre)",
    pros: "Uniform depth, 20% lower seed cost, easy mechanical weeding & spraying.",
    cons: "Requires clean residue-free seedbed to avoid drill choking.",
    mistakes: "Drilling too deep (>6 cm) in heavy clay prevents delicate soybean/wheat emergence.",
  },
  {
    id: "dibbling",
    name: { en: "3. Dibbling", hi: "3. डिबलिंग (टोकन विधि)", mr: "३. टोकण पद्धत" },
    pattern: "dibbling",
    steps: [
      "Mark exact grid coordinates using marked ropes or wooden marker.",
      "Punch 3–4 cm deep holes at intersections using a dibbler peg.",
      "Drop 1–2 treated seeds per hole along with a pinch of basal fertilizer alongside.",
      "Press loose moist topsoil gently over the seed.",
    ],
    crops: "Cotton, Maize, Groundnut, Castor, Okra",
    seedSpacing: "30–60 cm",
    rowSpacing: "60–120 cm",
    equipment: "Hand dibbler, spacing rope / wheel marker",
    labour: "High (6–8 workers/acre)",
    pros: "Saves expensive hybrid seed up to 35%; uniform root space & strong stalks.",
    cons: "Time-consuming manually across large farms.",
    mistakes: "Putting Urea directly touching the seed burns the emerging radicle.",
  },
  {
    id: "transplanting",
    name: { en: "4. Transplanting", hi: "4. रोपाई विधि", mr: "४. पुनर्लागवड (रोपे लावणे)" },
    pattern: "rows",
    steps: [
      "Raise disease-free seedlings in a shaded nursery for 25–45 days.",
      "Irrigate nursery lightly 12 hours before pulling seedlings to keep roots intact.",
      "Dip seedling roots in Trichoderma / carbendazim solution before field planting.",
      "Plant upright at shallow collar depth on moist beds/ridges and water immediately.",
    ],
    crops: "Onion, Tomato, Chilli, Paddy (Rice), Brinjal",
    seedSpacing: "10–15 cm (Onion) / 45 cm (Tomato/Chilli)",
    rowSpacing: "15–20 cm (Onion) / 60–90 cm (Tomato)",
    equipment: "Hand trowels, protrays / nursery beds, root-dip tub",
    labour: "High (10–14 workers/acre)",
    pros: "Saves main-field water for 1 month; ensures 100% healthy plant stand.",
    cons: "Transplanting shock if done in harsh afternoon heat.",
    mistakes: "Planting onion seedlings deeper than 2.5 cm stunts bulb enlargement.",
  },
  {
    id: "direct-seeding",
    name: { en: "5. Direct Seeding", hi: "5. सीधी बुवाई (DSR)", mr: "५. थेट पेरणी" },
    pattern: "rows",
    steps: [
      "Prepare laser-levelled field and flush weeds after first rain (stale seedbed).",
      "Drill dry or sprouted seeds directly in moist soil using drum seeder or zero-till drill.",
      "Apply pre-emergence herbicide within 48 hours where recommended.",
      "Maintain shallow moist soil without continuous standing water.",
    ],
    crops: "Direct-Seeded Rice (DSR), Maize, Pulses",
    seedSpacing: "10–15 cm",
    rowSpacing: "20–25 cm",
    equipment: "Drum seeder or multi-crop inclined-plate planter",
    labour: "Low (eliminates nursery + puddling labour)",
    pros: "Saves 30–35% water in rice and cuts labour cost significantly.",
    cons: "Higher early weed pressure requires timely weed control.",
    mistakes: "Poor laser levelling leaves low patches submerged, drowning direct-seeded sprouts.",
  },
  {
    id: "nursery-raising",
    name: { en: "6. Nursery Raising", hi: "6. नर्सरी तैयार करना", mr: "६. रोपवाटिका निर्मिती" },
    pattern: "nursery",
    steps: [
      "Prepare 15 cm raised beds (1m wide) or 98-cell protrays filled with sterilized cocopeat + vermicompost.",
      "Sow 1–2 seeds per cell or thinly in shallow lines 5 cm apart on beds.",
      "Cover with 50% shade-net or light straw mulch and mist with micro-sprinklers/rose can.",
      "Harden seedlings by reducing water & shade 4 days before field transplanting.",
    ],
    crops: "Tomato, Chilli, Onion, Cauliflower, Papaya",
    seedSpacing: "5 cm (bed) / 1 plant per tray cell",
    rowSpacing: "8–10 cm on nursery bed",
    equipment: "Protrays, sterilized cocopeat, 50% shade-net, rose can",
    labour: "Medium (centralized care)",
    pros: "Zero damping-off losses in protrays; saves costly F1 hybrid seeds.",
    cons: "Needs daily misting attention and pest exclusion netting.",
    mistakes: "Overwatering nursery beds at night triggers Pythium damping-off wilt.",
  },
  {
    id: "raised-bed",
    name: { en: "7. Raised Bed Planting", hi: "7. उठी हुई क्यारी (BBF/बेड़)", mr: "७. गादीवाफा पद्धत (Raised Bed)" },
    pattern: "bed",
    steps: [
      "Shape 90–120 cm wide, 20–25 cm high flat beds with 30 cm drainage furrows using a bed-maker.",
      "Lay 1 or 2 inline drip lateral pipes centrally along each bed before mulching.",
      "Optionally cover bed with 25-micron silver-black plastic mulch.",
      "Plant staggered double/triple rows on top of the moistened bed.",
    ],
    crops: "Onion, Tomato, Turmeric, Chilli, Ginger, Soybean (BBF)",
    seedSpacing: "10–45 cm depending on crop",
    rowSpacing: "Bed top width 90–120 cm (2–4 rows/bed)",
    equipment: "Tractor bed-former, inline drip & optional mulch puncher",
    labour: "Low–Medium",
    pros: "Prevents root rot in heavy monsoon rain; boosts tuber/bulb size by 15–25%.",
    cons: "Requires tractor bed-shaper at field prep.",
    mistakes: "Making beds narrower than 60 cm causes edges to crumble under heavy rain.",
  },
  {
    id: "ridge-furrow",
    name: { en: "8. Ridge and Furrow", hi: "8. मेड़ और नाली विधि", mr: "८. सरी-वरंबा पद्धत" },
    pattern: "ridge",
    steps: [
      "Open deep parallel ridges & furrows at 45–90 cm spacing using a ridger.",
      "Apply basal fertilizer into the furrow bottom and lightly mix soil.",
      "Plant tubers/setts/seeds on the ridge crest or upper third side of the ridge.",
      "Earthing-up soil onto ridges at 30–40 days supports roots and prevents greening.",
    ],
    crops: "Sugarcane, Potato, Cotton, Maize, Turmeric",
    seedSpacing: "20–30 cm along ridge",
    rowSpacing: "60–90 cm ridge-to-ridge",
    equipment: "Tractor ridger / lister",
    labour: "Medium",
    pros: "Ideal moisture conservation in dry spells and fast drainage in excess rain.",
    cons: "Unsuitable on very steep slopes unless contoured.",
    mistakes: "Planting too close to furrow water line causes tuber/stem rot.",
  },
  {
    id: "precision-planting",
    name: { en: "9. Precision Planting", hi: "9. सटीक मशीनी रोपण", mr: "९. अचूक यांत्रिक पेरणी" },
    pattern: "dibbling",
    steps: [
      "Select vacuum/inclined-plate planter disc matched to seed size.",
      "Calibrate seed meter for exact single-seed drop spacing & fertilizer placement.",
      "Operate tractor at steady 4–5 km/h speed for uniform depth & zero doubles/skips.",
    ],
    crops: "Maize, Cotton, Groundnut, Soybean",
    seedSpacing: "Exact 15–30 cm metered",
    rowSpacing: "45–90 cm fixed",
    equipment: "Pneumatic/inclined-plate precision planter",
    labour: "Very Low (tractor mounted)",
    pros: "Near-100% plant population uniformity; maximizes yield per acre.",
    cons: "Higher machinery rental cost.",
    mistakes: "Driving tractor too fast (>7 km/h) causes seed bounce and uneven spacing.",
  },
  {
    id: "intercropping",
    name: { en: "10. Intercropping", hi: "10. अंतरफसली खेती", mr: "१०. आंतरपीक पद्धत" },
    pattern: "intercrop",
    steps: [
      "Pair a tall/slow main crop with a short/quick-maturing companion crop (e.g., Sugarcane + Onion/Soybean).",
      "Keep main crop row spacing wide enough (e.g., 90–120 cm) for sunlight.",
      "Sow 1–2 rows of legume or leafy short-duration crop between main rows.",
      "Harvest intercrop at 60–90 days cleanly without disturbing main crop roots.",
    ],
    crops: "Sugarcane + Onion/Potato, Cotton + Soybean/Greengram, Pigeonpea + Soybean",
    seedSpacing: "As per each component crop",
    rowSpacing: "Main 90–120 cm; intercrop 30 cm between",
    equipment: "Standard sowing/inter-cultivation tools",
    labour: "Medium",
    pros: "Extra income in first 90 days; smothers weeds & insures against single-crop failure.",
    cons: "Requires careful herbicide choice (avoid broad-spectrum killers harming one crop).",
    mistakes: "Overcrowding main crop by planting tall shading intercrops too close.",
  },
  {
    id: "relay-cropping",
    name: { en: "11. Relay Cropping", hi: "11. रिले क्रॉपिंग", mr: "११. साखळी / रिले पीक पद्धत" },
    pattern: "intercrop",
    steps: [
      "Monitor main standing crop 2–3 weeks before its final maturity/harvest.",
      "Broadcast or dibble next-season crop seed into the standing crop's residual moisture.",
      "Harvest main crop carefully leaving young seedlings of the second crop undisturbed.",
    ],
    crops: "Rice -> Lentil/Chickpea (Utera/Paira), Maize -> Potato/Toria",
    seedSpacing: "10–15 cm",
    rowSpacing: "Between standing main crop rows",
    equipment: "Manual broadcasting or narrow inter-row dibbler",
    labour: "Low–Medium",
    pros: "Captures residual monsoon soil moisture without tillage delay.",
    cons: "Care required during main-crop harvest so new sprouts aren't trampled.",
    mistakes: "Sowing too early under thick shade causes weak leggy seedlings.",
  },
  {
    id: "row-planting",
    name: { en: "12. Row Planting", hi: "12. व्यवस्थित पंक्ति रोपण", mr: "१२. सुनियोजित ओळ लागवड" },
    pattern: "rows",
    steps: [
      "Orient rows East-West where possible to maximize even canopy sunlight.",
      "Use paired-row spacing (e.g. 60-30-60 cm) so single drip lines wet two rows simultaneously.",
      "Leave wider tractor/sprayer access paths every 6–8 rows.",
    ],
    crops: "Sugarcane (Paired-row), Chilli, Cotton, Maize",
    seedSpacing: "25–45 cm",
    rowSpacing: "Paired 30/90 cm or uniform 60–75 cm",
    equipment: "Furrow marker, paired-row drip layout",
    labour: "Medium",
    pros: "Cuts drip lateral pipe cost by 40% via paired rows; easy boom spraying.",
    cons: "Requires planning before field layout.",
    mistakes: "Making inter-row space too narrow for late-season pest spraying.",
  },
];

interface CropGuide {
  id: string;
  name: L10n;
  varieties: string;
  landPrep: string;
  planting: string;
  nutrition: string;
  water: string;
  protection: string;
  harvest: string;
}

const CROP_GUIDES: CropGuide[] = [
  {
    id: "onion",
    name: { en: "Onion", hi: "प्याज", mr: "कांदा" },
    varieties: "Bhima Shakti (Rabi), Bhima Super / N-53 (Kharif), Bhima Kiran",
    landPrep: "2–3 ploughings + 8 t/acre well-rotted FYM + BBF raised beds (120 cm wide).",
    planting: "Transplant 40–45 day seedlings at 15 × 10 cm (shallow 2 cm depth).",
    nutrition: "Basal 20:20:20 kg NPK/acre + split top-dressings at 30 & 45 DAT + Sulphur 10 kg/acre.",
    water: "Drip/micro-sprinkler every 2–4 days; STOP watering 12–15 days before harvest.",
    protection: "Watch for Thrips + Purple Blotch after rain; rotate Mancozeb/Azoxystrobin only above threshold.",
    harvest: "110–130 DAT when 50–70% necks fall over naturally; cure in shade 5–7 days.",
  },
  {
    id: "tomato",
    name: { en: "Tomato", hi: "टमाटर", mr: "टोमॅटो" },
    varieties: "Arka Rakshak, Phule Raja, Abhinav (determinate/semi-determinate hybrids)",
    landPrep: "Deep ploughing + 10 t/acre compost + raised beds with silver-black mulch.",
    planting: "Transplant 25-day protray seedlings at 90 × 45 cm; stake plants with bamboo/wire.",
    nutrition: "Fertigation splits via drip + Calcium Nitrate & Boron at flowering/fruiting.",
    water: "Daily/alternate drip maintaining uniform moisture to avoid blossom-end rot & fruit cracking.",
    protection: "Pheromone traps for Tuta/Fruit Borer; yellow sticky traps for whitefly (Leaf Curl vector).",
    harvest: "Starts 65–75 DAT at breaker/pink stage for distant mandi transport.",
  },
  {
    id: "potato",
    name: { en: "Potato", hi: "आलू", mr: "बटाटा" },
    varieties: "Kufri Jyoti, Kufri Pukhraj, Kufri Chipsona-1",
    landPrep: "Fine crumbly loam tilth + 8 t/acre FYM; ridges & furrows at 60 cm.",
    planting: "Plant 30–40g healthy sprouted tubers (2–3 eyes) at 60 × 20 cm on ridges.",
    nutrition: "50% N + full P & K basal; remaining N at 30-day earthing-up.",
    water: "Critical stages: stolon formation & tuber bulking; avoid cracking soil.",
    protection: "Mancozeb/Metalaxyl preventive cover during cool cloudy Late Blight weather.",
    harvest: "90–105 DAP after haulm yellowing & skin hardening; cure indoors before storage.",
  },
  {
    id: "sugarcane",
    name: { en: "Sugarcane", hi: "गन्ना", mr: "ऊस" },
    varieties: "Co-86032 (Neera), CoM-0265 (Phule 265), Co-0238",
    landPrep: "Deep subsoiling + 10 t/acre pressmud/FYM + paired-row furrows (90–150 cm).",
    planting: "Two-budded sets treated in Carbendazim + Acetobacter; eye-to-eye placement.",
    nutrition: "100:45:45 kg/acre split in 4 doses up to 120 days + Zinc/Iron in calcareous black soil.",
    water: "Subsurface or inline drip cuts water 50% and lifts cane tonnage significantly.",
    protection: "Earthing up at 120 days; Trichogramma cards for early shoot & internode borers.",
    harvest: "12–14 months (Adsali 16–18m) when Brix reading reaches 18–20°.",
  },
  {
    id: "cotton",
    name: { en: "Cotton", hi: "कपास", mr: "कापूस" },
    varieties: "Regional BG-II hybrids recommended by ICAR-CICR Nagpur",
    landPrep: "Summer deep ploughing + ridge & furrow on medium-deep black cotton soil.",
    planting: "Dibble 90 × 45–60 cm at onset of steady monsoon (>65 mm rainfall).",
    nutrition: "40:20:20 kg NPK/acre splits + 2% DAP/19:19:19 + MgSO4 spray at boll stage.",
    water: "1–2 protective irrigations at square & boll filling boost yield 30%.",
    protection: "Install 5 pheromone traps/acre from 45 DAS for Pink Bollworm monitoring.",
    harvest: "Pick clean dry open bolls in morning; store seed cotton away from moisture.",
  },
  {
    id: "soybean",
    name: { en: "Soybean", hi: "सोयाबीन", mr: "सोयाबीन" },
    varieties: "JS-335, JS-9305, MACS-1188, Phule Sangam (KDS-726)",
    landPrep: "1 ploughing + 2 harrowings; Broad-Bed Furrow (BBF) protects from waterlogging.",
    planting: "Treat seeds with Rhizobium + PSB + Trichoderma; drill at 45 × 5–7 cm (25–30 kg/acre).",
    nutrition: "Low-dose starter 8:24:12 NPK + 10 kg Sulphur/acre (fixes own Nitrogen).",
    water: "Rainfed Kharif; give 1 life-saving irrigation at pod-filling if dry spell >15 days.",
    protection: "Weed free first 35 days; yellow sticky + light traps for Girdle Beetle / Spodoptera.",
    harvest: "95–105 DAS when 95% pods turn brown/golden to avoid shattering losses.",
  },
  {
    id: "wheat",
    name: { en: "Wheat", hi: "गेहूँ", mr: "गहू" },
    varieties: "HD-2967, Lokwan, MACS-6222, Phule Samadhan",
    landPrep: "Good pre-sowing irrigation + 2 harrowings for level seedbed.",
    planting: "Line sow at 22.5 cm rows, 4–5 cm depth (40 kg/acre seed rate) Nov 1–25 optimal.",
    nutrition: "50% N + full P/K basal; remaining N at Crown Root Initiation (21 DAS) & boot stage.",
    water: "Critical stages: 21 DAS (CRI), 45 DAS (Tillering), 65 DAS (Flowering), 85 DAS (Milking).",
    protection: "Control Phalaris/broadleaf weeds at 25–30 DAS; watch for Black/Brown Rust.",
    harvest: "115–125 DAS when grain moisture falls to ~20% and straw turns golden brittle.",
  },
  {
    id: "rice",
    name: { en: "Rice (Paddy)", hi: "धान", mr: "भात" },
    varieties: "Indrayani, Ambemohar, Phule Samruddhi, Sahyadri Hybrid",
    landPrep: "Nursery raised 21–25 days; puddle main field with green manure (Dhaincha).",
    planting: "Transplant 2–3 seedlings/hill at 20 × 15 cm shallow depth (or SRI 25 × 25 cm single).",
    nutrition: "Split Nitrogen (Basal, Active Tillering, Panicle Initiation) + Zinc Sulphate 10 kg/acre.",
    water: "Alternate wetting & drying (AWD 2–5 cm) saves water without reducing grain yield.",
    protection: "Monitor Stem Borer & Blast disease; drain field 10 days before harvest.",
    harvest: "120–135 days when 85% panicle spikelets turn straw-yellow.",
  },
  {
    id: "maize",
    name: { en: "Maize", hi: "मक्का", mr: "मका" },
    varieties: "Rajarshi, Karveer, DKC-9108, Bio-9681",
    landPrep: "Plough + harrow + ridges & furrows at 60–75 cm.",
    planting: "Dibble/precision-plant 60 × 20 cm on side of ridge (8 kg/acre seed).",
    nutrition: "3 equal N splits (Basal, Knee-high 30d, Tasseling 50d) + Zinc for healthy cobs.",
    water: "Knee-high, tasseling & silking are zero-tolerance moisture stress stages.",
    protection: "Check whorl at 15–35 DAS for Fall Armyworm; apply whorl sand+neem/Emamectin if >10% damaged.",
    harvest: "100–110 DAS when cob husks turn dry brown and grain black-layer forms.",
  },
  {
    id: "chilli",
    name: { en: "Chilli", hi: "मिर्च", mr: "मिरची" },
    varieties: "Phule Jyoti, Byadgi, Teja, Sitara",
    landPrep: "Raised beds 90 cm wide + FYM 8 t/acre + silver-black mulch + inline drip.",
    planting: "Transplant 35-day hardened seedlings at 60 × 45 cm in evening hours.",
    nutrition: "Balanced NPK fertigation + foliar 0:52:34 & Micronutrients at flowering.",
    water: "Steady drip irrigation; never let field stay waterlogged (triggers Fusarium wilt).",
    protection: "Yellow/blue sticky traps + neem oil spray for thrips & mites causing leaf curl.",
    harvest: "Green picking begins 60–70 DAT; red dry chillies picked 90–120 DAT.",
  },
  {
    id: "turmeric",
    name: { en: "Turmeric", hi: "हल्दी", mr: "हळद" },
    varieties: "Salem, Rajapuri, Phule Swarupa, Prathibha",
    landPrep: "Deep chiselling + 12 t/acre FYM + broad raised beds (120 cm wide, 25 cm high).",
    planting: "Plant disease-free mother/finger rhizomes (30–40g) at 30 × 20 cm depth 5–7 cm May–June.",
    nutrition: "Heavy Potassium & Organic carbon feeder; top-dress + earth-up at 60 & 90 DAP.",
    water: "Drip/micro-sprinkler prevents rhizome rot; stop water 20 days prior to digging.",
    protection: "Treat seed rhizomes in Trichoderma + Quinalphos; mulch beds with paddy straw.",
    harvest: "8–9 months when leaves dry completely yellow-brown; boil & sun-dry rhizomes.",
  },
  {
    id: "groundnut",
    name: { en: "Groundnut", hi: "मूंगफली", mr: "भुईमूग" },
    varieties: "Phule Unnati, TAG-24, TG-37A, SB-XI",
    landPrep: "Loose sandy-loam tilth + BBF beds (no hard surface crust so pegs penetrate).",
    planting: "Line sow at 30 × 10 cm (40–45 kg kernels/acre treated with Rhizobium & Thiram).",
    nutrition: "Gypsum 150–200 kg/acre at flowering (40 DAS) is vital for well-filled pods!",
    water: "Sprinkler or drip at flowering, pegging & pod formation stages; avoid over-irrigation.",
    protection: "Watch for Tikka leaf spot & white grub; do NOT weed manually after pegging starts.",
    harvest: "110–120 DAS when inner pod shells darken cleanly (75–80% mature pods).",
  },
];

function PlantingPatternSvg({ pattern }: { pattern: PlantingTech["pattern"] }) {
  return (
    <svg viewBox="0 0 320 120" className="h-32 w-full rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805]">
      <rect x="0" y="0" width="320" height="120" fill="#050805" />
      {pattern === "broadcast" &&
        [
          [40, 28], [85, 44], [122, 24], [160, 58], [210, 32], [260, 48], [290, 26],
          [55, 78], [104, 92], [148, 86], [195, 70], [235, 96], [278, 82],
        ].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4.5" fill="#A5F02F" />)}

      {pattern === "rows" &&
        [30, 60, 90].map((y) => (
          <g key={y}>
            <line x1="20" y1={y} x2="300" y2={y} stroke="#143B25" strokeWidth="4" />
            {[40, 85, 130, 175, 220, 265].map((x) => (
              <circle key={x} cx={x} cy={y} r="4.5" fill="#19C765" />
            ))}
          </g>
        ))}

      {pattern === "dibbling" &&
        [30, 65, 100].map((y) => (
          <g key={y}>
            {[50, 115, 180, 245, 295].map((x) => (
              <g key={x}>
                <circle cx={x} cy={y} r="8" fill="none" stroke="#143B25" strokeWidth="1.5" />
                <circle cx={x} cy={y} r="4" fill="#A5F02F" />
              </g>
            ))}
          </g>
        ))}

      {pattern === "bed" && (
        <g>
          <rect x="24" y="18" width="120" height="84" rx="10" fill="#0B180E" stroke="#19C765" />
          <rect x="176" y="18" width="120" height="84" rx="10" fill="#0B180E" stroke="#19C765" />
          <line x1="84" y1="18" x2="84" y2="102" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="4 4" />
          <line x1="236" y1="18" x2="236" y2="102" stroke="#38bdf8" strokeWidth="2.5" strokeDasharray="4 4" />
          {[34, 58, 82].map((y) => (
            <g key={y}>
              <circle cx="54" cy={y} r="4" fill="#A5F02F" />
              <circle cx="114" cy={y} r="4" fill="#A5F02F" />
              <circle cx="206" cy={y} r="4" fill="#A5F02F" />
              <circle cx="266" cy={y} r="4" fill="#A5F02F" />
            </g>
          ))}
        </g>
      )}

      {pattern === "ridge" &&
        [30, 65, 100].map((y) => (
          <g key={y}>
            <path d={`M15 ${y} Q160 ${y - 8} 305 ${y}`} stroke="#19C765" strokeWidth="6" fill="none" opacity="0.5" />
            {[45, 100, 155, 210, 265].map((x) => (
              <circle key={x} cx={x} cy={y - 3} r="4.5" fill="#A5F02F" />
            ))}
          </g>
        ))}

      {pattern === "intercrop" && (
        <g>
          {[28, 92].map((y) => (
            <g key={y}>
              <line x1="20" y1={y} x2="300" y2={y} stroke="#19C765" strokeWidth="3" />
              {[40, 100, 160, 220, 280].map((x) => (
                <circle key={x} cx={x} cy={y} r="6" fill="#19C765" />
              ))}
            </g>
          ))}
          <line x1="20" y1="60" x2="300" y2="60" stroke="#A5F02F" strokeWidth="2" strokeDasharray="3 3" />
          {[55, 95, 135, 175, 215, 255].map((x) => (
            <circle key={x} cx={x} cy="60" r="3.8" fill="#A5F02F" />
          ))}
        </g>
      )}

      {pattern === "nursery" && (
        <g>
          {[32, 60, 88].map((y) => (
            <g key={y}>
              {[40, 72, 104, 136, 168, 200, 232, 264].map((x) => (
                <rect key={x} x={x - 8} y={y - 8} width="16" height="16" rx="3" fill="#0B180E" stroke="#19C765" />
              ))}
              {[40, 72, 104, 136, 168, 200, 232, 264].map((x) => (
                <circle key={`s-${x}`} cx={x} cy={y} r="3.5" fill="#A5F02F" />
              ))}
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

export default function PlantingPage() {
  const { farmer, lang } = useAuth();
  const [selectedTech, setSelectedTech] = useState<PlantingTech>(PLANTING_TECHNIQUES[6]);
  const [selectedCrop, setSelectedCrop] = useState<CropGuide>(
    CROP_GUIDES.find((c) => c.id === farmer?.primaryCrop) || CROP_GUIDES[0]
  );

  return (
    <div className="space-y-6">
      <div className="card grid items-center gap-4 p-4 sm:grid-cols-12">
        <div className="sm:col-span-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d1e3d6] dark:border-[#143B25] bg-white dark:bg-[#0B130E] px-3 py-1 text-[11px] font-bold text-[#15803d] dark:text-[#A5F02F]">
          <Layers className="h-3.5 w-3.5" />
          Planting Methods &amp; Cultivation
        </span>
        <h1 className="mt-1.5 text-2xl font-bold text-[#0D2414] dark:text-white">
          {pickL10n(
            {
              en: "12 Planting Techniques & 12 Crop Playbooks",
              hi: "12 रोपण विधियाँ व 12 फसल खेती गाइड",
              mr: "१२ लागवड पद्धती व १२ पीक मार्गदर्शिका",
            },
            lang
          )}
        </h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
          Exact spacing, visual patterns, equipment, common mistakes, and sowing-to-harvest crop guides.
        </p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] sm:col-span-4">
          <img src="/images/harvest-field.jpg" alt="Healthy cultivated farm crops" className="h-28 w-full object-cover" />
        </div>
      </div>

      {/* Part 1: 12 Planting Methods */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">12 Planting Techniques</h2>
          <button
            type="button"
            onClick={() =>
              speakText(
                `${pickL10n(selectedTech.name, lang)}. Row spacing: ${selectedTech.rowSpacing}. Seed spacing: ${selectedTech.seedSpacing}. ${selectedTech.steps.join(" ")}`,
                lang
              )
            }
            className="btn-lime min-h-0 px-3.5 py-1.5 text-xs"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Listen Steps
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:col-span-4 lg:grid-cols-1">
            {PLANTING_TECHNIQUES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTech(t)}
                className={`rounded-2xl border p-2.5 text-left text-xs font-bold transition ${
                  selectedTech.id === t.id
                    ? "border-[#A5F02F] bg-[#e3f4e8] dark:bg-[#102215] text-[#15803d] dark:text-[#A5F02F]"
                    : "border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] text-[#36503e] dark:text-[#A7B9AC] hover:border-[#19C765] hover:text-[#0D2414] dark:hover:text-white"
                }`}
              >
                {pickL10n(t.name, lang)}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-5 space-y-4 lg:col-span-8">
            <h3 className="text-lg font-extrabold text-[#0D2414] dark:text-white">{pickL10n(selectedTech.name, lang)}</h3>
            <PlantingPatternSvg pattern={selectedTech.pattern} />

            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">Step-by-Step Instructions</div>
              <ol className="list-decimal space-y-1 pl-4 text-xs text-[#36503e] dark:text-[#A7B9AC]">
                {selectedTech.steps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-[#0D2414] dark:text-white">Suitable Crops:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedTech.crops}</span></div>
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-[#0D2414] dark:text-white">Row &amp; Seed Spacing:</strong> <span className="text-[#15803d] dark:text-[#A5F02F]">{selectedTech.rowSpacing} • {selectedTech.seedSpacing}</span></div>
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-[#0D2414] dark:text-white">Equipment:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedTech.equipment}</span></div>
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-[#0D2414] dark:text-white">Labour Need:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedTech.labour}</span></div>
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-[#19C765]">Advantages:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedTech.pros}</span></div>
              <div className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3"><strong className="text-amber-300">Disadvantages:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedTech.cons}</span></div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 p-3 text-xs text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div><strong>Common Mistake to Avoid:</strong> {selectedTech.mistakes}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Part 2: Crop-Wise Complete Cultivation Guides */}
      <section id="crop-guides" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wheat className="h-5 w-5 text-[#15803d] dark:text-[#A5F02F]" />
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">Crop-Wise Cultivation Guides (12 Crops)</h2>
          </div>
          <button
            type="button"
            onClick={() =>
              speakText(
                `${pickL10n(selectedCrop.name, lang)} guide. Varieties: ${selectedCrop.varieties}. Planting: ${selectedCrop.planting}. Watering: ${selectedCrop.water}`,
                lang
              )
            }
            className="btn-secondary min-h-0 px-3.5 py-1.5 text-xs"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#15803d] dark:text-[#A5F02F]" />
            Listen Guide
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CROP_GUIDES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCrop(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                selectedCrop.id === c.id
                  ? "bg-[#A5F02F] text-[#050805]"
                  : "border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] text-[#36503e] dark:text-[#A7B9AC] hover:text-[#0D2414] dark:hover:text-white"
              }`}
            >
              {pickL10n(c.name, lang)}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#f4f9f5] dark:bg-[#0A120C] p-5 space-y-3">
          <div className="flex items-center gap-2 text-lg font-extrabold text-[#15803d] dark:text-[#A5F02F]">
            <Sprout className="h-5 w-5" />
            {pickL10n(selectedCrop.name, lang)} — End-to-End Playbook
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Recommended Varieties", value: selectedCrop.varieties },
              { label: "1. Land Preparation", value: selectedCrop.landPrep },
              { label: "2. Sowing / Planting", value: selectedCrop.planting },
              { label: "3. Fertilizer Schedule", value: selectedCrop.nutrition },
              { label: "4. Irrigation Management", value: selectedCrop.water },
              { label: "5. Pest & Disease Care", value: selectedCrop.protection },
              { label: "6. Harvest & Post-Harvest", value: selectedCrop.harvest },
            ].map((block) => (
              <div key={block.label} className="rounded-xl border border-[#d1e3d6] dark:border-[#143B25] bg-[#edf5ef] dark:bg-[#050805] p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-[#0D2414] dark:text-white mb-1">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#19C765]" />
                  {block.label}
                </div>
                <p className="text-[#36503e] dark:text-[#A7B9AC] leading-relaxed">{block.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}


