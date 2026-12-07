package com.shetisutra.schemes;

import java.time.LocalDate;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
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
      Map<String, Scheme> existing = schemes.findAll().stream()
          .collect(Collectors.toMap(Scheme::getCode, Function.identity(), (a, b) -> a));

      upsert(schemes, existing, build(
          "PM-KISAN",
          "PM-KISAN Samman Nidhi",
          "पीएम-किसान सम्मान निधि",
          "पीएम-किसान सन्मान निधी",
          "Direct income support of ₹6,000 per year in three ₹2,000 installments for eligible landholding farmer families.",
          "पात्र भूमिधारक किसान परिवारों को तीन किस्तों में प्रति वर्ष ₹6,000 की सीधी आय सहायता।",
          "पात्र शेतकरी कुटुंबांना तीन हप्त्यांत दरवर्षी ₹6,000 थेट आर्थिक मदत.",
          "Cultivable landholding farmer families across India; e-KYC must be completed.",
          "भारत में कृषि भूमि धारक किसान परिवार; ई-केवाईसी अनिवार्य है।",
          "भारतातील शेती जमीन धारक शेतकरी कुटुंबे; ई-केवायसी पूर्ण असणे आवश्यक.",
          "Aadhaar card, 7/12 land extract (Satbara), Aadhaar-seeded bank passbook.",
          "आधार कार्ड, भूमि अभिलेख (7/12), आधार से जुड़ा बैंक खाता।",
          "आधार कार्ड, ७/१२ उतारा, आधार संलग्न बँक पासबुक.",
          "Register on pmkisan.gov.in or via nearest CSC center and complete biometric/OTP e-KYC.",
          "pmkisan.gov.in या नजदीकी CSC केंद्र पर पंजीकरण कर e-KYC पूरा करें।",
          "pmkisan.gov.in पोर्टलवर किंवा जवळच्या CSC केंद्रावर नोंदणी करून ई-केवायसी पूर्ण करा.",
          null,
          "Open year-round (ensure e-KYC before next installment).",
          "वर्ष भर खुला (अगली किस्त से पहले e-KYC पूरा करें)।",
          "वर्षभर सुरू (पुढील हप्त्यापूर्वी ई-केवायसी पूर्ण करा).",
          "https://pmkisan.gov.in",
          "All", "all", "income"));

      upsert(schemes, existing, build(
          "NAMO-SHETKARI",
          "Namo Shetkari Mahasanman Nidhi",
          "नमो शेतकरी महासन्मान निधि",
          "नमो शेतकरी महासन्मान निधी",
          "Additional ₹6,000 per year from Maharashtra Government for PM-KISAN beneficiaries, bringing total annual support to ₹12,000.",
          "महाराष्ट्र सरकार की ओर से पीएम-किसान लाभार्थियों को प्रति वर्ष अतिरिक्त ₹6,000 की सहायता।",
          "महाराष्ट्र शासनाकडून पीएम-किसान लाभार्थ्यांना दरवर्षी अतिरिक्त ₹6,000 मदत.",
          "Active PM-KISAN registered farmers residing in Maharashtra with verified land records.",
          "महाराष्ट्र के सक्रिय पीएम-किसान पंजीकृत किसान जिनके भूमि अभिलेख सत्यापित हैं।",
          "महाराष्ट्रातील सक्रिय पीएम-किसान नोंदणीकृत शेतकरी व सत्यापित ७/१२ असलेले खातेदार.",
          "PM-KISAN registration ID, Aadhaar, Maharashtra 7/12 & 8A extract, DBT-enabled bank account.",
          "पीएम-किसान आईडी, आधार, महाराष्ट्र 7/12 व 8अ, डीबीटी बैंक खाता।",
          "पीएम-किसान नोंदणी क्रमांक, आधार, ७/१२ व ८अ उतारा, डीबीटी बँक खाते.",
          "Automatically synced from PM-KISAN list; verify bank Aadhaar seeding and MahaDBT profile.",
          "पीएम-किसान सूची से स्वतः जुड़ता है; बैंक आधार सीडिंग और महाडीबीटी प्रोफ़ाइल जांचें।",
          "पीएम-किसान यादीतून आपोआप जोडले जाते; बँक आधार सीडिंग व महाडीबीटी प्रोफाइल तपासा.",
          null,
          "Synced with PM-KISAN installment cycles.",
          "पीएम-किसान किस्त चक्र के साथ समन्वित।",
          "पीएम-किसान हप्त्यांसोबत वितरित.",
          "https://mahadbt.maharashtra.gov.in",
          "Maharashtra", "all", "income"));

      upsert(schemes, existing, build(
          "PMFBY",
          "Pradhan Mantri Fasal Bima Yojana",
          "प्रधानमंत्री फसल बीमा योजना",
          "प्रधानमंत्री पीक विमा योजना",
          "Crop insurance covering yield loss from drought, unseasonal rain, hailstorm, and pests at subsidized farmer premiums.",
          "सूखा, बेमौसम बारिश, ओलावृष्टि और कीट से फसल नुकसान पर कम प्रीमियम में बीमा सुरक्षा।",
          "दुष्काळ, अवकाळी पाऊस, गारपीट आणि कीड यामुळे होणाऱ्या पीक नुकसानीसाठी कमी हप्त्यात विमा संरक्षण.",
          "All loanee and non-loanee farmers growing notified crops in notified talukas/circles.",
          "अधिसूचित क्षेत्रों में अधिसूचित फसल उगाने वाले सभी ऋणी और गैर-ऋणी किसान।",
          "अधिसूचित मंडळांमध्ये अधिसूचित पिके घेणारे सर्व कर्जदार व बिगर कर्जदार शेतकरी.",
          "Aadhaar, 7/12 extract, crop sowing certificate (Pik-Pahani), bank passbook.",
          "आधार, 7/12 उतारा, फसल बुवाई प्रमाणपत्र (ई-पीक पाहणी), बैंक पासबुक।",
          "आधार कार्ड, ७/१२ उतारा, ई-पीक पाहणी नोंद, बँक पासबुक.",
          "Apply via pmfby.gov.in, bank branch, or CSC center before seasonal cut-off date.",
          "मौसमी अंतिम तिथि से पहले pmfby.gov.in, बैंक शाखा या CSC से आवेदन करें।",
          "हंगामी अंतिम तारखेपूर्वी pmfby.gov.in, बँक किंवा CSC केंद्रावर अर्ज करा.",
          LocalDate.now().plusDays(25),
          "Seasonal enrollment cut-off approaches soon — verify taluka notification.",
          "मौसमी नामांकन की अंतिम तिथि निकट है — तहसील अधिसूचना जांचें।",
          "हंगामी नोंदणीची अंतिम तारीख जवळ येत आहे — तालुका अधिसूचना तपासा.",
          "https://pmfby.gov.in",
          "All", "onion,cotton,soybean,wheat,rice,jowar,maize,tomato", "insurance"));

      upsert(schemes, existing, build(
          "PMKSY-DRIP",
          "PMKSY Per Drop More Crop (Micro Irrigation)",
          "पीएमकेएसवाई प्रति बूंद अधिक फसल (सूक्ष्म सिंचाई)",
          "पीएमकेएसवाई थेंब अधिक पीक (ठिबक व तुषार सिंचन)",
          "Up to 55%–80% subsidy on drip and sprinkler irrigation sets to reduce water consumption and boost yield.",
          "पानी बचाने और उपज बढ़ाने के लिए ड्रिप व स्प्रिंकलर सिंचाई पर 55% से 80% तक सब्सिडी।",
          "पाण्याची बचत आणि उत्पादन वाढीसाठी ठिबक व तुषार सिंचनावर 55% ते 80% पर्यंत अनुदान.",
          "Farmers owning cultivable land with assured water source (up to 5 hectares eligible).",
          "सिंचाई जल स्रोत वाले भूमिधारक किसान (5 हेक्टेयर तक पात्र)।",
          "स्वतःची शेती व शाश्वत पाण्याचा स्रोत असलेले शेतकरी (५ हेक्टरपर्यंत पात्र).",
          "Aadhaar, 7/12 & 8A extract, water source proof, quotation from registered dealer.",
          "आधार, 7/12 व 8अ, जल स्रोत प्रमाण, पंजीकृत डीलर का कोटेशन।",
          "आधार, ७/१२ व ८अ उतारा, पाणी उपलब्धतेचा पुरावा, नोंदणीकृत कंपनीचे कोटेशन.",
          "Apply online on MahaDBT Farmer Portal under Micro-Irrigation before purchasing equipment.",
          "उपकरण खरीदने से पहले महाडीबीटी किसान पोर्टल पर सूक्ष्म सिंचाई के तहत आवेदन करें।",
          "संचाची खरेदी करण्यापूर्वी महाडीबीटी शेतकरी पोर्टलवर सूक्ष्म सिंचन घटकाखाली अर्ज करा.",
          LocalDate.now().plusDays(40),
          "Submit MahaDBT lottery application before seasonal allocation closes.",
          "आवंटन बंद होने से पहले महाडीबीटी आवेदन जमा करें।",
          "लॉटरी वाटप बंद होण्यापूर्वी महाडीबीटीवर अर्ज सादर करा.",
          "https://pmksy.gov.in",
          "All", "onion,tomato,cotton,sugarcane,grape", "irrigation"));

      upsert(schemes, existing, build(
          "SHET-TALE",
          "Magel Tyala Shet-Tale (Farm Pond)",
          "मागेल त्याला शेततळे (खेत तालाब)",
          "मागेल त्याला शेततळे योजना",
          "Subsidy for digging farm ponds and plastic lining in Maharashtra to secure protective irrigation during dry spells.",
          "सूखे के समय सिंचाई सुरक्षित रखने के लिए महाराष्ट्र में खेत तालाब और लाइनिंग पर अनुदान।",
          "पावसाच्या खंड काळात पिकास पाणी देण्यासाठी शेततळे व प्लॅस्टिक अस्तरीकरणासाठी अनुदान.",
          "Maharashtra farmers with at least 0.60 hectares contiguous land in suitable soil zone.",
          "महाराष्ट्र के किसान जिनके पास उपयुक्त मिट्टी में कम से कम 0.60 हेक्टेयर भूमि हो।",
          "महाराष्ट्रातील किमान ०.६० हेक्टर सलग जमीन असलेले शेतकरी.",
          "7/12 & 8A extract, Aadhaar, bank passbook, technical feasibility report.",
          "7/12 व 8अ उतारा, आधार, बैंक पासबुक, तकनीकी जांच रिपोर्ट।",
          "७/१२ व ८अ उतारा, आधार कार्ड, बँक पासबुक, तांत्रिक तपासणी अहवाल.",
          "Apply under Chief Minister Sustainable Agriculture / Farm Pond on MahaDBT portal.",
          "महाडीबीटी पोर्टल पर शेततळे घटक के अंतर्गत ऑनलाइन आवेदन करें।",
          "महाडीबीटी पोर्टलवर शेततळे घटकाखाली ऑनलाइन अर्ज करा.",
          LocalDate.now().plusDays(50),
          "Pre-monsoon farm pond approvals processed in batches.",
          "मानसून पूर्व खेत तालाब स्वीकृतियाँ बैच में जारी होती हैं।",
          "पावसाळ्यापूर्वीचे शेततळे मंजुरी अर्ज टप्प्याटप्प्याने घेतले जातात.",
          "https://mahadbt.maharashtra.gov.in",
          "Maharashtra", "all", "irrigation"));

      upsert(schemes, existing, build(
          "SOIL-HEALTH",
          "Soil Health Card Scheme",
          "मृदा स्वास्थ्य कार्ड योजना",
          "मृदा आरोग्य पत्रिका योजना",
          "Free/subsidized soil testing every two years with crop-wise NPK and micronutrient dosage recommendations.",
          "हर दो साल में मिट्टी की जाँच और फसल के अनुसार एनपीके व सूक्ष्म पोषक तत्वों की सिफारिश।",
          "दर दोन वर्षांनी माती परीक्षण आणि पिकानुसार नत्र, स्फुरद, पालाश व सूक्ष्म अन्नद्रव्यांची शिफारस.",
          "All farmers across India; samples collected at village/grid level or submitted to Krishi labs.",
          "भारत के सभी किसान; गाँव स्तर पर या कृषि प्रयोगशाला में मिट्टी का नमूना दे सकते हैं।",
          "सर्व शेतकरी; गाव पातळीवर किंवा तालुका मृदा प्रयोगशाळेत मातीचा नमुना देऊ शकतात.",
          "Aadhaar / mobile number and plot survey number (Gat No.).",
          "आधार / मोबाइल नंबर और खेत का खसरा / गट नंबर।",
          "आधार / मोबाईल क्रमांक आणि शेताचा गट क्रमांक.",
          "Submit a composite soil sample (15 cm depth) at your Taluka Agriculture Office or KVK.",
          "तालुका कृषि कार्यालय या KVK में 15 सेमी गहराई से मिट्टी का नमूना जमा करें।",
          "तालुका कृषी कार्यालय किंवा कृषी विज्ञान केंद्रात १५ सेमी खोलीचा माती नमुना जमा करा.",
          null,
          "Available before every Kharif & Rabi sowing window.",
          "हर खरीफ व रबी बुवाई से पहले उपलब्ध।",
          "प्रत्येक खरीप व रब्बी पेरणीपूर्वी उपलब्ध.",
          "https://soilhealth.dac.gov.in",
          "All", "all", "advisory"));

      upsert(schemes, existing, build(
          "KCC",
          "Kisan Credit Card (KCC)",
          "किसान क्रेडिट कार्ड (केसीसी)",
          "किसान क्रेडिट कार्ड (केसीसी)",
          "Short-term crop loans up to ₹3 lakh at effective 4% interest rate on timely repayment for seeds, fertilizer, and labor.",
          "बीज, खाद और मजदूरी के लिए समय पर भुगतान पर 4% ब्याज दर पर ₹3 लाख तक अल्पकालिक फसल ऋण।",
          "बियाणे, खते आणि मजुरीसाठी वेळेवर परतफेडीवर 4% व्याजदराने ₹3 लाखांपर्यंत अल्पमुदतीचे पीक कर्ज.",
          "Owner cultivators, tenant farmers, sharecroppers, and SHG/JLG farmers.",
          "भूमि मालिक किसान, बटाईदार, किरायेदार किसान और स्वयं सहायता समूह।",
          "जमीन मालक शेतकरी, कुळ, भाडेपट्टीदार आणि बचत गट शेतकरी.",
          "Aadhaar, PAN (if available), 7/12 extract, passport photos, bank KYC.",
          "आधार, पैन, 7/12 उतारा, पासपोर्ट फोटो, बैंक केवाईसी।",
          "आधार कार्ड, पॅन कार्ड, ७/१२ उतारा, पासपोर्ट फोटो, बँक केवायसी.",
          "Submit KCC application form at your cooperative, Gramin, or nationalized bank branch.",
          "अपनी सहकारी, ग्रामीण या राष्ट्रीयकृत बैंक शाखा में केसीसी आवेदन जमा करें।",
          "तुमच्या सहकारी, ग्रामीण किंवा राष्ट्रीयीकृत बँक शाखेत केसीसी अर्ज सादर करा.",
          null,
          "Open year-round for Kharif & Rabi crop credit limits.",
          "खरीफ व रबी फसल ऋण के लिए वर्ष भर खुला।",
          "खरीप व रब्बी पीक कर्जासाठी वर्षभर उपलब्ध.",
          "https://www.myscheme.gov.in",
          "All", "all", "credit"));

      upsert(schemes, existing, build(
          "SMAM-DRONE",
          "Kisan Drone & Farm Mechanization (SMAM)",
          "किसान ड्रोन और कृषि यंत्रीकरण (एसएमएएम)",
          "किसान ड्रोन व कृषी यांत्रिकीकरण (SMAM)",
          "Financial assistance (40%–75%) for agricultural drones, sprayers, tractors, and custom hiring centers.",
          "कृषि ड्रोन, स्प्रेयर, ट्रैक्टर और कस्टम हायरिंग केंद्रों के लिए 40% से 75% तक वित्तीय सहायता।",
          "कृषी ड्रोन, फवारणी यंत्रे, ट्रॅक्टर आणि अवजारे बँकेसाठी 40% ते 75% पर्यंत अर्थसहाय्य.",
          "Individual farmers, FPOs, Custom Hiring Centers, and rural entrepreneurs.",
          "व्यक्तिगत किसान, FPO, कस्टम हायरिंग सेंटर और ग्रामीण उद्यमी।",
          "वैयक्तिक शेतकरी, शेतकरी उत्पादक कंपन्या (FPO), व अवजारे बँक केंद्र.",
          "Aadhaar, 7/12 & 8A, bank passbook, caste certificate (if applicable), authorized dealer quote.",
          "आधार, 7/12 व 8अ, बैंक पासबुक, अधिकृत डीलर कोटेशन।",
          "आधार, ७/१२ व ८अ, बँक पासबुक, अधिकृत विक्रेत्याचे कोटेशन.",
          "Apply via agrimachinery.nic.in or MahaDBT Farm Mechanization module.",
          "agrimachinery.nic.in या महाडीबीटी कृषि यंत्रीकरण मॉड्यूल से आवेदन करें।",
          "agrimachinery.nic.in किंवा महाडीबीटी कृषी यांत्रिकीकरण विभागातून अर्ज करा.",
          LocalDate.now().plusDays(35),
          "Verify district mechanization target availability on MahaDBT.",
          "महाडीबीटी पर जिले के यंत्रीकरण लक्ष्य की उपलब्धता जांचें।",
          "महाडीबीटीवर जिल्ह्याचे यांत्रिकीकरण उद्दिष्ट तपासा.",
          "https://agrimachinery.nic.in",
          "All", "all", "mechanization"));
    };
  }

  private static void upsert(SchemeRepository repo, Map<String, Scheme> existing, Scheme fresh) {
    Scheme target = existing.get(fresh.getCode());
    if (target == null) {
      repo.save(fresh);
      return;
    }
    if (target.getEligibilityEn() == null) {
      target.setEligibilityEn(fresh.getEligibilityEn());
      target.setEligibilityHi(fresh.getEligibilityHi());
      target.setEligibilityMr(fresh.getEligibilityMr());
      target.setDocumentsEn(fresh.getDocumentsEn());
      target.setDocumentsHi(fresh.getDocumentsHi());
      target.setDocumentsMr(fresh.getDocumentsMr());
      target.setInstructionsEn(fresh.getInstructionsEn());
      target.setInstructionsHi(fresh.getInstructionsHi());
      target.setInstructionsMr(fresh.getInstructionsMr());
      target.setDeadline(fresh.getDeadline());
      target.setDeadlineNoteEn(fresh.getDeadlineNoteEn());
      target.setDeadlineNoteHi(fresh.getDeadlineNoteHi());
      target.setDeadlineNoteMr(fresh.getDeadlineNoteMr());
      repo.save(target);
    }
  }

  private static Scheme build(
      String code,
      String titleEn, String titleHi, String titleMr,
      String summaryEn, String summaryHi, String summaryMr,
      String eligibilityEn, String eligibilityHi, String eligibilityMr,
      String documentsEn, String documentsHi, String documentsMr,
      String instructionsEn, String instructionsHi, String instructionsMr,
      LocalDate deadline,
      String deadlineNoteEn, String deadlineNoteHi, String deadlineNoteMr,
      String link, String state, String crops, String category) {
    Scheme s = new Scheme();
    s.setCode(code);
    s.setTitleEn(titleEn);
    s.setTitleHi(titleHi);
    s.setTitleMr(titleMr);
    s.setSummaryEn(summaryEn);
    s.setSummaryHi(summaryHi);
    s.setSummaryMr(summaryMr);
    s.setEligibilityEn(eligibilityEn);
    s.setEligibilityHi(eligibilityHi);
    s.setEligibilityMr(eligibilityMr);
    s.setDocumentsEn(documentsEn);
    s.setDocumentsHi(documentsHi);
    s.setDocumentsMr(documentsMr);
    s.setInstructionsEn(instructionsEn);
    s.setInstructionsHi(instructionsHi);
    s.setInstructionsMr(instructionsMr);
    s.setDeadline(deadline);
    s.setDeadlineNoteEn(deadlineNoteEn);
    s.setDeadlineNoteHi(deadlineNoteHi);
    s.setDeadlineNoteMr(deadlineNoteMr);
    s.setLink(link);
    s.setState(state);
    s.setCrops(crops);
    s.setCategory(category);
    return s;
  }
}
