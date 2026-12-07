import { Lang } from "./i18n";

/** Official ShetiSutra WhatsApp Business Sender number (digits only: no +, spaces, or hyphens). */
export const SHETISUTRA_WHATSAPP_NUMBER = "919359801972";
export const SHETISUTRA_WHATSAPP_DISPLAY = "+91 9359801972";

export function normalizeIndianWhatsAppDigits(phone?: string | null): string {
  const digits = (phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Generates an official ShetiSutra (+91 9359801972) WhatsApp update message
 * sent by ShetiSutra to an individual registered user in Marathi, Hindi, or English.
 */
export function formatAdminNotificationWhatsApp(params: {
  farmerName: string;
  crop: string;
  district: string;
  acres: number;
  category: string;
  customNote?: string;
  lang: Lang;
}): string {
  if (params.customNote && params.customNote.trim()) {
    return params.customNote.trim();
  }
  const cat = params.category || "FARM_UPDATE";
  const categoryLine = {
    FARM_UPDATE: {
      mr: `तुमच्या ${params.district} मधील ${params.crop} (${params.acres} एकर) पिकासाठी आजचा शेती सल्ला व कार्ये तयार आहेत.`,
      hi: `आपके ${params.district} स्थित ${params.crop} (${params.acres} एकड़) के लिए आज की कृषि सलाह व कार्य तैयार हैं।`,
      en: `Today's smart farm advisory and tasks for your ${params.crop} (${params.acres} acres in ${params.district}) are ready.`,
    },
    WEATHER_ALERT: {
      mr: `${params.district} मधील हवामान, पावसाची शक्यता व फवारणीची सुरक्षित वेळ शेतीसूत्र अ‍ॅपवर तपासा.`,
      hi: `${params.district} का मौसम, बारिश अलर्ट और सुरक्षित छिड़काव समय शेतीसूत्र ऐप पर जांचें।`,
      en: `Weather forecast, rainfall alert, and safe spray window for ${params.district} are updated on ShetiSutra.`,
    },
    MANDI_ALERT: {
      mr: `${params.crop} पिकाचे ${params.district} आणि जवळच्या बाजारपेठांमधील AI बाजारभाव व सर्वोत्तम मंडी तुलना पहा.`,
      hi: `${params.crop} के लिए ${params.district} व नजदीकी मंडियों के AI मंडी भाव और तुलना देखें।`,
      en: `Updated AI Mandi price estimates and best APMC comparison for ${params.crop} near ${params.district} are live.`,
    },
    SCHEME_ALERT: {
      mr: `तुमच्या जतन केलेल्या कागदपत्रांनुसार पात्र सरकारी योजना व अर्ज तपशील शेतीसूत्र अ‍ॅपमध्ये तयार आहेत.`,
      hi: `आपके सहेजे गए दस्तावेज़ों के अनुसार पात्र सरकारी योजनाएँ व फॉर्म विवरण शेतीसूत्र में तैयार हैं।`,
      en: `Eligible government schemes and auto-filled application details from your saved vault are ready on ShetiSutra.`,
    },
    IRRIGATION: {
      mr: `तुमच्या ${params.crop} (${params.acres} एकर) साठी आजचे अचूक ठिबक पाणी वेळापत्रक तपासा.`,
      hi: `आपकी ${params.crop} (${params.acres} एकड़) के लिए आज का सटीक सिंचाई शेड्यूल देखें।`,
      en: `Today's precision irrigation water volume and schedule for ${params.crop} (${params.acres} acres) is ready.`,
    },
    DISEASE_ALERT: {
      mr: `${params.crop} पिकावरील संभाव्य कीड/रोग तपासणी आणि प्रतिबंधात्मक फवारणी सल्ला पहा.`,
      hi: `${params.crop} फसल के संभावित रोग/कीट बचाव और उपचार सलाह शेतीसूत्र पर देखें।`,
      en: `Preventive pest/disease protection check and safe spray guidance for ${params.crop} is updated.`,
    },
  }[cat] || {
    mr: `तुमच्या ${params.district} मधील ${params.crop} (${params.acres} एकर) पिकासाठी शेतीसूत्र अपडेट तयार आहे.`,
    hi: `आपके ${params.district} स्थित ${params.crop} (${params.acres} एकड़) के लिए शेतीसूत्र अपडेट तैयार है।`,
    en: `Personalized ShetiSutra update for your ${params.crop} (${params.acres} acres in ${params.district}) is ready.`,
  };

  if (params.lang === "mr") {
    return [
      `*शेतीसूत्र अधिकृत अपडेट (${SHETISUTRA_WHATSAPP_DISPLAY})*`,
      `नमस्कार ${params.farmerName} जी,`,
      categoryLine.mr,
      `अधिक माहितीसाठी शेतीसूत्र पोर्टल पहा.`,
      `— शेतीसूत्र टीम (${SHETISUTRA_WHATSAPP_DISPLAY})`,
    ].join("\n\n");
  }
  if (params.lang === "hi") {
    return [
      `*शेतीसूत्र आधिकारिक अपडेट (${SHETISUTRA_WHATSAPP_DISPLAY})*`,
      `नमस्ते ${params.farmerName} जी,`,
      categoryLine.hi,
      `अधिक जानकारी के लिए शेतीसूत्र ऐप खोलें।`,
      `— शेतीसूत्र टीम (${SHETISUTRA_WHATSAPP_DISPLAY})`,
    ].join("\n\n");
  }
  return [
    `*ShetiSutra Official Update (${SHETISUTRA_WHATSAPP_DISPLAY})*`,
    `Namaste ${params.farmerName},`,
    categoryLine.en,
    `Open ShetiSutra to view full details.`,
    `— ShetiSutra Team (${SHETISUTRA_WHATSAPP_DISPLAY})`,
  ].join("\n\n");
}
