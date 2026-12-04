package com.shetisutra.schemes;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication(scanBasePackages = "com.shetisutra")
public class SchemesApplication {
  public static void main(String[] args) {
    SpringApplication.run(SchemesApplication.class, args);
  }

  @Bean
  CommandLineRunner seedSchemes(SchemeRepository schemes) {
    return args -> {
      if (schemes.count() > 0) return;

      schemes.save(scheme(
          "PM-KISAN",
          "PM-KISAN Samman Nidhi",
          "पीएम-किसान सम्मान निधि",
          "पीएम-किसान सन्मान निधी",
          "Direct income support of ₹6,000 per year in three ₹2,000 installments for eligible landholding farmer families.",
          "पात्र भूमिधारक किसान परिवारों को तीन किस्तों में प्रति वर्ष ₹6,000 की सीधी आय सहायता।",
          "पात्र शेतकरी कुटुंबांना तीन हप्त्यांत दरवर्षी ₹6,000 थेट आर्थिक मदत.",
          "https://pmkisan.gov.in",
          "All",
          "all",
          "income"));

      schemes.save(scheme(
          "NAMO-SHETKARI",
          "Namo Shetkari Mahasanman Nidhi",
          "नमो शेतकरी महासन्मान निधि",
          "नमो शेतकरी महासन्मान निधी",
          "Additional ₹6,000 per year from Maharashtra Government for PM-KISAN beneficiaries, bringing total annual support to ₹12,000.",
          "महाराष्ट्र सरकार की ओर से पीएम-किसान लाभार्थियों को प्रति वर्ष अतिरिक्त ₹6,000 की सहायता।",
          "महाराष्ट्र शासनाकडून पीएम-किसान लाभार्थ्यांना दरवर्षी अतिरिक्त ₹6,000 मदत.",
          "https://mahadbt.maharashtra.gov.in",
          "Maharashtra",
          "all",
          "income"));

      schemes.save(scheme(
          "PMFBY",
          "Pradhan Mantri Fasal Bima Yojana",
          "प्रधानमंत्री फसल बीमा योजना",
          "प्रधानमंत्री पीक विमा योजना",
          "Crop insurance covering yield loss from drought, unseasonal rain, hailstorm, and pests at subsidized farmer premiums.",
          "सूखा, बेमौसम बारिश, ओलावृष्टि और कीट से फसल नुकसान पर कम प्रीमियम में बीमा सुरक्षा।",
          "दुष्काळ, अवकाळी पाऊस, गारपीट आणि कीड यामुळे होणाऱ्या पीक नुकसानीसाठी कमी हप्त्यात विमा संरक्षण.",
          "https://pmfby.gov.in",
          "All",
          "onion,cotton,soybean,wheat,rice,jowar,maize,tomato",
          "insurance"));

      schemes.save(scheme(
          "PMKSY-DRIP",
          "PMKSY Per Drop More Crop (Micro Irrigation)",
          "पीएमकेएसवाई प्रति बूंद अधिक फसल (सूक्ष्म सिंचाई)",
          "पीएमकेएसवाई थेंब अधिक पीक (ठिबक व तुषार सिंचन)",
          "Up to 55%–80% subsidy on drip and sprinkler irrigation sets to reduce water consumption and boost yield.",
          "पानी बचाने और उपज बढ़ाने के लिए ड्रिप व स्प्रिंकलर सिंचाई पर 55% से 80% तक सब्सिडी।",
          "पाण्याची बचत आणि उत्पादन वाढीसाठी ठिबक व तुषार सिंचनावर 55% ते 80% पर्यंत अनुदान.",
          "https://pmksy.gov.in",
          "All",
          "onion,tomato,cotton,sugarcane,grape",
          "irrigation"));

      schemes.save(scheme(
          "SHET-TALE",
          "Magel Tyala Shet-Tale (Farm Pond)",
          "मागेल त्याला शेततळे (खेत तालाब)",
          "मागेल त्याला शेततळे योजना",
          "Subsidy for digging farm ponds and plastic lining in Maharashtra to secure protective irrigation during dry spells.",
          "सूखे के समय सिंचाई सुरक्षित रखने के लिए महाराष्ट्र में खेत तालाब और लाइनिंग पर अनुदान।",
          "पावसाच्या खंड काळात पिकास पाणी देण्यासाठी शेततळे व प्लॅस्टिक अस्तरीकरणासाठी अनुदान.",
          "https://mahadbt.maharashtra.gov.in",
          "Maharashtra",
          "all",
          "irrigation"));

      schemes.save(scheme(
          "SOIL-HEALTH",
          "Soil Health Card Scheme",
          "मृदा स्वास्थ्य कार्ड योजना",
          "मृदा आरोग्य पत्रिका योजना",
          "Free/subsidized soil testing every two years with crop-wise NPK and micronutrient dosage recommendations.",
          "हर दो साल में मिट्टी की जाँच और फसल के अनुसार एनपीके व सूक्ष्म पोषक तत्वों की सिफारिश।",
          "दर दोन वर्षांनी माती परीक्षण आणि पिकानुसार नत्र, स्फुरद, पालाश व सूक्ष्म अन्नद्रव्यांची शिफारस.",
          "https://soilhealth.dac.gov.in",
          "All",
          "all",
          "advisory"));

      schemes.save(scheme(
          "KCC",
          "Kisan Credit Card (KCC)",
          "किसान क्रेडिट कार्ड (केसीसी)",
          "किसान क्रेडिट कार्ड (केसीसी)",
          "Short-term crop loans up to ₹3 lakh at effective 4% interest rate on timely repayment for seeds, fertilizer, and labor.",
          "बीज, खाद और मजदूरी के लिए समय पर भुगतान पर 4% ब्याज दर पर ₹3 लाख तक अल्पकालिक फसल ऋण।",
          "बियाणे, खते आणि मजुरीसाठी वेळेवर परतफेडीवर 4% व्याजदराने ₹3 लाखांपर्यंत अल्पमुदतीचे पीक कर्ज.",
          "https://www.myscheme.gov.in",
          "All",
          "all",
          "credit"));

      schemes.save(scheme(
          "SMAM-DRONE",
          "Kisan Drone & Farm Mechanization (SMAM)",
          "किसान ड्रोन और कृषि यंत्रीकरण (एसएमएएम)",
          "किसान ड्रोन व कृषी यांत्रिकीकरण (SMAM)",
          "Financial assistance (40%–75%) for agricultural drones, sprayers, tractors, and custom hiring centers.",
          "कृषि ड्रोन, स्प्रेयर, ट्रैक्टर और कस्टम हायरिंग केंद्रों के लिए 40% से 75% तक वित्तीय सहायता।",
          "कृषी ड्रोन, फवारणी यंत्रे, ट्रॅक्टर आणि अवजारे बँकेसाठी 40% ते 75% पर्यंत अर्थसहाय्य.",
          "https://agrimachinery.nic.in",
          "All",
          "all",
          "mechanization"));
    };
  }

  private static Scheme scheme(
      String code,
      String titleEn,
      String titleHi,
      String titleMr,
      String summaryEn,
      String summaryHi,
      String summaryMr,
      String link,
      String state,
      String crops,
      String category) {
    Scheme s = new Scheme();
    s.setCode(code);
    s.setTitleEn(titleEn);
    s.setTitleHi(titleHi);
    s.setTitleMr(titleMr);
    s.setSummaryEn(summaryEn);
    s.setSummaryHi(summaryHi);
    s.setSummaryMr(summaryMr);
    s.setLink(link);
    s.setState(state);
    s.setCrops(crops);
    s.setCategory(category);
    return s;
  }
}
