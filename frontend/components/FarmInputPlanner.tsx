"use client";

import React, { useState } from "react";
import { Layers, Package, Ruler, ShieldCheck, Sprout } from "lucide-react";
import { Lang, L10n, pickL10n } from "@/lib/i18n";

interface CropInputSpec {
  id: string;
  label: L10n;
  seedKgPerAc: number;
  defaultRowCm: number;
  defaultPlantCm: number;
  ureaBagsPerAc: number;
  dapBagsPerAc: number;
  mopBagsPerAc: number;
  companionCrop: L10n;
  companionBenefit: L10n;
}

const CROP_INPUT_SPECS: CropInputSpec[] = [
  {
    id: "onion",
    label: { en: "Onion", hi: "प्याज", mr: "कांदा" },
    seedKgPerAc: 3.5,
    defaultRowCm: 15,
    defaultPlantCm: 10,
    ureaBagsPerAc: 1.8,
    dapBagsPerAc: 1.2,
    mopBagsPerAc: 0.8,
    companionCrop: { en: "Coriander + Marigold Border", hi: "धनिया + गेंदा बॉर्डर", mr: "कोथिंबीर + झेंडू बांधावर" },
    companionBenefit: {
      en: "Marigold traps Thrips & root nematodes naturally; coriander adds early cash flow in 35 days.",
      hi: "गेंदा थ्रिप्स व जड़ कृमि को रोकता है; धनिया 35 दिनों में अतिरिक्त आय देता है।",
      mr: "झेंडूमुळे फुलकिडे व सूत्रकृमी नियंत्रित होतात; कोथिंबीर ३५ दिवसांत जादा उत्पन्न देते.",
    },
  },
  {
    id: "potato",
    label: { en: "Potato", hi: "आलू", mr: "बटाटा" },
    seedKgPerAc: 650,
    defaultRowCm: 60,
    defaultPlantCm: 20,
    ureaBagsPerAc: 2.0,
    dapBagsPerAc: 1.5,
    mopBagsPerAc: 1.2,
    companionCrop: { en: "Fenugreek (Methi) + Marigold", hi: "मेथी + गेंदा", mr: "मेथी + झेंडू" },
    companionBenefit: {
      en: "Inter-row Methi suppresses early weeds cleanly while Marigold shields tubers against soil pests.",
      hi: "मेथी खरपतवार दबाती है और गेंदा कंद को मिट्टी के कीटों से बचाता है।",
      mr: "मेथी तण नियंत्रणात ठेवते आणि झेंडू बटाट्याचे कीटकांपासून रक्षण करतो.",
    },
  },
  {
    id: "sugarcane",
    label: { en: "Sugarcane", hi: "गन्ना", mr: "ऊस" },
    seedKgPerAc: 2800,
    defaultRowCm: 120,
    defaultPlantCm: 30,
    ureaBagsPerAc: 4.0,
    dapBagsPerAc: 2.0,
    mopBagsPerAc: 1.6,
    companionCrop: { en: "Soybean or Onion Intercrop", hi: "सोयाबीन या प्याज अंतरफसल", mr: "सोयाबीन किंवा कांदा आंतरपीक" },
    companionBenefit: {
      en: "Earns bonus harvest in the first 90 days while broad canopy cuts pump power & weed cost by 35%.",
      hi: "शुरुआती 90 दिनों में बोनस उपज मिलती है और खरपतवार खर्च 35% घटता है।",
      mr: "पहिल्या ९० दिवसांत जादा उत्पन्न मिळते आणि तण व पाणी खर्च ३५% वाचतो.",
    },
  },
  {
    id: "soybean",
    label: { en: "Soybean", hi: "सोयाबीन", mr: "सोयाबीन" },
    seedKgPerAc: 26,
    defaultRowCm: 45,
    defaultPlantCm: 5,
    ureaBagsPerAc: 0.4,
    dapBagsPerAc: 1.1,
    mopBagsPerAc: 0.5,
    companionCrop: { en: "Tur (Pigeon Pea) 4:2 Strip + Castor", hi: "अरहर (तुअर) 4:2 पट्टी + अरंडी", mr: "तूर ४:२ ओळ + एरंडी" },
    companionBenefit: {
      en: "Trap rows attract Spodoptera caterpillars away from soybean leaves and hedge monsoon risk.",
      hi: "अरंडी व तुअर इल्लियों को मुख्य सोयाबीन से दूर रखते हैं व दोहरी आमदनी देते हैं।",
      mr: "तूर व एरंडीमुळे लष्करी अळीचा प्रादुर्भाव टळतो व दुहेरी उत्पन्न मिळते.",
    },
  },
  {
    id: "cotton",
    label: { en: "Cotton", hi: "कपास", mr: "कापूस" },
    seedKgPerAc: 0.9,
    defaultRowCm: 90,
    defaultPlantCm: 60,
    ureaBagsPerAc: 2.2,
    dapBagsPerAc: 1.2,
    mopBagsPerAc: 1.0,
    companionCrop: { en: "Green Gram (Moong) + Bhendi Trap", hi: "मूंग + भिंडी ट्रैप लाइन", mr: "मूग + भेंडी सापळा पीक" },
    companionBenefit: {
      en: "Bhendi perimeter traps bollworms naturally while Moong fixes nitrogen directly in cotton root zone.",
      hi: "भिंडी सुंडी को फँसाती है और मूंग मिट्टी में प्राकृतिक नाइट्रोजन बढ़ाता है।",
      mr: "भेंडी बोंडअळीला आकृष्ट करते आणि मूग मुळांशी नैसर्गिक नत्र स्थिर करतो.",
    },
  },
  {
    id: "wheat",
    label: { en: "Wheat", hi: "गेहूँ", mr: "गहू" },
    seedKgPerAc: 42,
    defaultRowCm: 22.5,
    defaultPlantCm: 5,
    ureaBagsPerAc: 2.1,
    dapBagsPerAc: 1.1,
    mopBagsPerAc: 0.5,
    companionCrop: { en: "Mustard 9:1 Border Strips", hi: "सरसों 9:1 पट्टी", mr: "मोहरी ९:१ बांधावर" },
    companionBenefit: {
      en: "Mustard blooms draw ladybird beetles that eat wheat aphids organically without extra pesticide sprays.",
      hi: "सरसों के फूल मित्र कीटों को आकर्षित कर माहू को प्राकृतिक रूप से खत्म करते हैं।",
      mr: "मोहरीच्या फुलांमुळे मित्र किडे येतात व मावा किडीचा नैसर्गिक बंदोबस्त होतो.",
    },
  },
  {
    id: "tomato",
    label: { en: "Tomato", hi: "टमाटर", mr: "टोमॅटो" },
    seedKgPerAc: 0.08,
    defaultRowCm: 90,
    defaultPlantCm: 45,
    ureaBagsPerAc: 2.3,
    dapBagsPerAc: 1.5,
    mopBagsPerAc: 1.2,
    companionCrop: { en: "African Marigold (1:14 Rows)", hi: "अफ्रीकी गेंदा (1:14 कतार)", mr: "झेंडू (१४:१ ओळ)" },
    companionBenefit: {
      en: "Scientifically cuts fruit borer infestation by up to 50% and suppresses root-knot nematodes.",
      hi: "फल छेदक कीट प्रकोप को 50% तक घटाता है व जड़ गाँठ रोग से बचाता है।",
      mr: "फळ पोखरणाऱ्या अळीचा त्रास ५०% कमी होतो व मुळांवरील गाठी टळतात.",
    },
  },
];

export function FarmInputPlanner({
  lang,
  initialCrop = "onion",
  initialAcres = 2,
}: {
  lang: Lang;
  initialCrop?: string;
  initialAcres?: number;
}) {
  const initialSpec = CROP_INPUT_SPECS.find((c) => c.id === initialCrop) || CROP_INPUT_SPECS[0];
  const [selectedCrop, setSelectedCrop] = useState(initialSpec.id);
  const [acres, setAcres] = useState(initialAcres > 0 ? initialAcres : 2);
  const [rowCm, setRowCm] = useState(initialSpec.defaultRowCm);
  const [plantCm, setPlantCm] = useState(initialSpec.defaultPlantCm);

  const spec = CROP_INPUT_SPECS.find((c) => c.id === selectedCrop) || CROP_INPUT_SPECS[0];

  const handleSelectCrop = (cropId: string) => {
    const next = CROP_INPUT_SPECS.find((c) => c.id === cropId) || CROP_INPUT_SPECS[0];
    setSelectedCrop(next.id);
    setRowCm(next.defaultRowCm);
    setPlantCm(next.defaultPlantCm);
  };

  const safeRow = Math.max(5, rowCm || spec.defaultRowCm);
  const safePlant = Math.max(2, plantCm || spec.defaultPlantCm);
  const rawDensityRatio = (spec.defaultRowCm * spec.defaultPlantCm) / (safeRow * safePlant);
  const densityRatio = Math.min(2.2, Math.max(0.45, rawDensityRatio));
  const fertFactor = 1 + (densityRatio - 1) * 0.45;

  const totalSeed = Number((spec.seedKgPerAc * acres * densityRatio).toFixed(1));
  const ureaBags = Math.max(0.5, Number((spec.ureaBagsPerAc * acres * fertFactor).toFixed(1)));
  const dapBags = Math.max(0.5, Number((spec.dapBagsPerAc * acres * fertFactor).toFixed(1)));
  const mopBags = Math.max(0.5, Number((spec.mopBagsPerAc * acres * fertFactor).toFixed(1)));

  return (
    <div className="card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              {pickL10n(
                {
                  en: "Seed Rate, Fertilizer Bags (50kg) & Companion Crop Bio-Shield",
                  hi: "बीज मात्रा, खाद बोरी (50kg) व सहचर सुरक्षा फसल कैलकुलेटर",
                  mr: "बियाणे मात्रा, खत गोण्या (५० किलो) व सापळा पीक जोडीदार",
                },
                lang
              )}
            </h2>
            <p className="text-[11px] text-[#4b6352] dark:text-[#98B4A0]">
              {pickL10n(
                {
                  en: "Exact per-acre seed weight, shop fertilizer bag counts & pest-repelling intercrop",
                  hi: "बुवाई से पहले प्रति एकड़ सही बीज वजन, खाद बोरियाँ व जैविक कीट सुरक्षा जानें",
                  mr: "लागवडीपूर्वीच एकरानुसार बियाणे, खताच्या गोण्या व नैसर्गिक कीड नियंत्रण पहा",
                },
                lang
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-wrap gap-1.5">
          {CROP_INPUT_SPECS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleSelectCrop(c.id)}
              className={`rounded-sm border px-2.5 py-1 text-xs font-bold transition ${
                selectedCrop === c.id
                  ? "border-[#A5F02F] bg-[#A5F02F] text-[#050805]"
                  : "border-[#c8ded0] bg-[#f4f9f5] text-[#36503e] hover:border-[#19C765] dark:border-[#163621] dark:bg-[#050805] dark:text-[#C4D6CA]"
              }`}
            >
              {pickL10n(c.label, lang)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 rounded-sm border border-[#c8ded0] bg-[#f4f9f5] px-3 py-2 dark:border-[#163621] dark:bg-[#050805]">
          <span className="shrink-0 text-xs font-bold text-[#36503e] dark:text-[#C4D6CA]">
            {pickL10n({ en: "Area:", hi: "खेत:", mr: "क्षेत्र:" }, lang)}{" "}
            <strong className="text-[#15803d] dark:text-[#A5F02F]">
              {acres} {pickL10n({ en: "ac", hi: "एकड़", mr: "एकर" }, lang)}
            </strong>
          </span>
          <input
            type="range"
            min={0.5}
            max={20}
            step={0.5}
            value={acres}
            onChange={(e) => setAcres(Number(e.target.value))}
            className="w-full accent-[#A5F02F]"
          />
        </div>
      </div>

      {/* Output Grid: Seed Rate, Spacing & 50kg Bag Counts */}
      <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
        <div className="rounded-sm border border-[#19C765]/40 bg-[#eef6f0] p-3 dark:bg-[#07180d]">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#19C765]">
            <Sprout className="h-3 w-3" />
            {pickL10n({ en: "Seed Needed", hi: "कुल बीज", mr: "लागणारे बियाणे" }, lang)}
          </div>
          <div className="mt-1 text-base font-black text-[#0D2414] dark:text-white">
            {totalSeed} {pickL10n({ en: "kg", hi: "किलो", mr: "किलो" }, lang)}
          </div>
        </div>

        <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-3 dark:border-[#163621] dark:bg-[#050805]">
          <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase text-[#789582]">
            <span className="flex items-center gap-1">
              <Ruler className="h-3 w-3" />
              {pickL10n({ en: "Row Spacing (cm)", hi: "पौध दूरी (cm)", mr: "लागवड अंतर (cm)" }, lang)}
            </span>
            {(rowCm !== spec.defaultRowCm || plantCm !== spec.defaultPlantCm) && (
              <button
                type="button"
                onClick={() => {
                  setRowCm(spec.defaultRowCm);
                  setPlantCm(spec.defaultPlantCm);
                }}
                className="text-[9px] font-extrabold text-[#19C765] hover:underline"
              >
                {pickL10n({ en: "Reset", hi: "रीसेट", mr: "रीसेट" }, lang)}
              </button>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-1">
            <input
              type="number"
              min={5}
              max={300}
              step={1}
              aria-label="Row spacing cm"
              value={rowCm}
              onChange={(e) => setRowCm(Math.max(5, Number(e.target.value) || spec.defaultRowCm))}
              className="w-14 rounded border border-[#c8ded0] bg-white px-1.5 py-0.5 text-center text-xs font-extrabold text-[#0D2414] focus:border-[#19C765] focus:outline-none dark:border-[#164028] dark:bg-[#0B120D] dark:text-white"
            />
            <span className="text-xs font-bold text-[#789582]">×</span>
            <input
              type="number"
              min={2}
              max={200}
              step={1}
              aria-label="Plant spacing cm"
              value={plantCm}
              onChange={(e) => setPlantCm(Math.max(2, Number(e.target.value) || spec.defaultPlantCm))}
              className="w-14 rounded border border-[#c8ded0] bg-white px-1.5 py-0.5 text-center text-xs font-extrabold text-[#0D2414] focus:border-[#19C765] focus:outline-none dark:border-[#164028] dark:bg-[#0B120D] dark:text-white"
            />
            <span className="text-[11px] font-bold text-[#789582]">
              {pickL10n({ en: "cm", hi: "सेमी", mr: "सेमी" }, lang)}
            </span>
          </div>
        </div>

        <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-3 dark:border-[#163621] dark:bg-[#050805]">
          <div className="text-[10px] font-bold uppercase text-[#789582]">
            {pickL10n({ en: "Urea (50kg)", hi: "यूरिया (50kg)", mr: "युरिया (५० किलो)" }, lang)}
          </div>
          <div className="mt-1 text-base font-black text-[#15803d] dark:text-[#A5F02F]">
            {ureaBags} {pickL10n({ en: "Bags", hi: "बोरी", mr: "गोण्या" }, lang)}
          </div>
        </div>

        <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-3 dark:border-[#163621] dark:bg-[#050805]">
          <div className="text-[10px] font-bold uppercase text-[#789582]">
            {pickL10n({ en: "DAP (50kg)", hi: "DAP (50kg)", mr: "DAP (५० किलो)" }, lang)}
          </div>
          <div className="mt-1 text-base font-black text-[#0D2414] dark:text-white">
            {dapBags} {pickL10n({ en: "Bags", hi: "बोरी", mr: "गोण्या" }, lang)}
          </div>
        </div>

        <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-3 dark:border-[#163621] dark:bg-[#050805]">
          <div className="text-[10px] font-bold uppercase text-[#789582]">
            {pickL10n({ en: "MOP Potash (50kg)", hi: "MOP पोटाश (50kg)", mr: "MOP पालाश (५० किलो)" }, lang)}
          </div>
          <div className="mt-1 text-base font-black text-[#0D2414] dark:text-white">
            {mopBags} {pickL10n({ en: "Bags", hi: "बोरी", mr: "गोण्या" }, lang)}
          </div>
        </div>
      </div>

      {/* Companion Pest-Shield Banner */}
      <div className="flex items-start gap-2.5 rounded-sm border border-[#19C765]/35 bg-[#eef6f0] p-3 text-xs dark:bg-[#07150c]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#19C765]" />
        <div>
          <div className="flex items-center gap-1.5 font-extrabold text-[#15803d] dark:text-[#A5F02F]">
            <Layers className="h-3.5 w-3.5" />
            {pickL10n({ en: "Recommended Companion Bio-Shield:", hi: "सहचर जैविक सुरक्षा:", mr: "शिफारस केलेले सापळा / आंतरपीक:" }, lang)}{" "}
            <span className="text-[#0D2414] dark:text-white">{pickL10n(spec.companionCrop, lang)}</span>
          </div>
          <p className="mt-0.5 leading-relaxed text-[#36503e] dark:text-[#C4D6CA]">
            {pickL10n(spec.companionBenefit, lang)}
          </p>
        </div>
      </div>
    </div>
  );
}
