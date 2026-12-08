package com.shetisutra.advisory;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.L10n;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdvisoryService {
  private static final Logger log = LoggerFactory.getLogger(AdvisoryService.class);
  private final AdvisoryPlanRepository plans;
  private final FarmTaskRepository tasks;
  private final SoilTestRepository soilTests;
  private final LearningProgressRepository learningProgress;
  private final CommunityChannelRepository communityChannels;
  private final CommunityPostRepository communityPosts;
  private final CommunityReplyRepository communityReplies;
  private final DirectMessageRepository directMessages;
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public AdvisoryService(
      AdvisoryPlanRepository plans,
      FarmTaskRepository tasks,
      SoilTestRepository soilTests,
      LearningProgressRepository learningProgress,
      CommunityChannelRepository communityChannels,
      CommunityPostRepository communityPosts,
      CommunityReplyRepository communityReplies,
      DirectMessageRepository directMessages,
      StringRedisTemplate redis,
      ObjectMapper mapper) {
    this.plans = plans;
    this.tasks = tasks;
    this.soilTests = soilTests;
    this.learningProgress = learningProgress;
    this.communityChannels = communityChannels;
    this.communityPosts = communityPosts;
    this.communityReplies = communityReplies;
    this.directMessages = directMessages;
    this.redis = redis;
    this.mapper = mapper;
  }

  public Map<String, Object> recommend(
      String crop,
      String issue,
      String stage,
      String soil,
      String district,
      Double rainMm,
      Double tempMax,
      boolean save) {
    SoilTestRecord latestSoil = soilTests.findFirstByFarmerIdOrderByTestedAtDesc(CurrentUser.id()).orElse(null);
    boolean canCache = latestSoil == null && rainMm == null && tempMax == null && (district == null || district.isBlank());
    String key = "advisory:v2:" + crop + ":" + issue + ":" + stage + ":" + (soil == null ? "loam" : soil);

    Map<String, Object> advice = canCache ? readCache(key) : null;
    if (advice == null) {
      advice = AdvisoryCatalog.advise(crop, issue, stage, soil, district, rainMm, tempMax, latestSoil);
      if (canCache) writeCache(key, advice);
    }
    if (save) {
      savePlan(CurrentUser.id(), crop, issue, stage, advice);
    }
    return advice;
  }

  public List<Map<String, Object>> history() {
    List<Map<String, Object>> rows = new ArrayList<>();
    for (AdvisoryPlan plan : plans.findTop20ByFarmerIdOrderByCreatedAtDesc(CurrentUser.id())) {
      try {
        @SuppressWarnings("unchecked")
        Map<String, Object> body = mapper.readValue(plan.getBody(), Map.class);
        body.put("id", plan.getId());
        body.put("createdAt", plan.getCreatedAt().toString());
        rows.add(body);
      } catch (Exception ex) {
        log.warn("could not read saved advisory {}", plan.getId());
      }
    }
    return rows;
  }

  public List<Map<String, Object>> tasks() {
    return tasks.findByFarmerIdOrderByDueDateAscIdAsc(CurrentUser.id()).stream()
        .map(AdvisoryService::taskView)
        .toList();
  }

  public List<Map<String, Object>> generateTasks(String crop, LocalDate sowingDate, String soil, String method, Double rainMm) {
    long farmerId = CurrentUser.id();
    List<FarmTask> existing = tasks.findByFarmerIdOrderByDueDateAscIdAsc(farmerId);
    if (!existing.isEmpty()) {
      return existing.stream().map(AdvisoryService::taskView).toList();
    }
    return buildCropLifecycleCalendar(farmerId, crop, sowingDate, soil, method, "transplanting", rainMm);
  }

  public List<Map<String, Object>> setupAutomationCalendar(
      String crop, LocalDate sowingDate, String soil, String method, String plantingMethod, Double rainMm) {
    long farmerId = CurrentUser.id();
    tasks.deleteByFarmerIdAndAutoGeneratedTrue(farmerId);
    return buildCropLifecycleCalendar(farmerId, crop, sowingDate, soil, method, plantingMethod, rainMm);
  }

  private List<Map<String, Object>> buildCropLifecycleCalendar(
      long farmerId, String crop, LocalDate sowingDate, String soil, String method, String plantingMethod, Double rainMm) {
    String cropId = crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase();
    String soilLabel = (soil == null || soil.isBlank() ? "loam" : soil).replace('_', ' ');
    String irrMethod = (method == null || method.isBlank() ? "drip" : method).replace('_', ' ');
    String plantMeth = (plantingMethod == null || plantingMethod.isBlank() ? "transplanting" : plantingMethod).replace('_', ' ');
    LocalDate today = LocalDate.now();
    LocalDate anchor = sowingDate != null ? sowingDate : today.minusDays(35);
    boolean wet = rainMm != null && rainMm >= 10;

    Map<String, Object> harvest = CropIntelligence.predictHarvest(cropId, "", anchor, null);
    int totalDays = ((Number) harvest.get("estimatedDaysToMaturity")).intValue();

    // 10 crop-lifecycle calendar milestones grounded to sowingDate
    List<FarmTask> lifecycle = new ArrayList<>();
    lifecycle.add(calendarTask(farmerId, cropId, "land_prep", anchor.minusDays(7), today,
        "Land preparation & FYM incorporation",
        "खेत की तैयारी और गोबर खाद मिलाना",
        "शेत मशागत व शेणखत मिसळणे",
        "Deep plough, harrow to fine tilth, and incorporate 4–5 t/acre well-rotted FYM.",
        "गहरी जुताई कर भुरभुरी मिट्टी बनाएं और 4–5 टन सड़ी गोबर खाद मिलाएं।",
        "खोल नांगरणी करून भुसभुशीत वाफे तयार करा व एकरी ४-५ टन शेणखत द्या."));

    lifecycle.add(calendarTask(farmerId, cropId, "sowing", anchor, today,
        "Sowing / nursery setup (" + plantMeth + ")",
        "बुवाई / नर्सरी तैयारी (" + plantMeth + ")",
        "पेरणी / रोपवाटिका तयारी (" + plantMeth + ")",
        "Treat certified seeds against damping-off and sow using " + plantMeth + " spacing.",
        "प्रमाणित बीज उपचारित कर " + plantMeth + " विधि से बुवाई करें।",
        "प्रमाणित बियाणास बीजप्रक्रिया करून " + plantMeth + " पद्धतीने लागवड करा."));

    lifecycle.add(calendarTask(farmerId, cropId, "transplanting", anchor.plusDays(Math.max(7, Math.round(totalDays * 0.14f))), today,
        "Thinning / transplanting & gap filling",
        "रोपाई / विरलीकरण व खाली स्थान भरना",
        "लागवड / विरळणी व नांग्या भरणे",
        "Ensure uniform plant stand and apply light irrigation right after establishing.",
        "समान पौध दूरी बनाए रखें और रोपाई के तुरंत बाद हल्की सिंचाई दें।",
        "एकसमान अंतर ठेवा आणि लागवडीनंतर लगेच हलके पाणी द्या."));

    lifecycle.add(calendarTask(farmerId, cropId, "irrigation", today, today,
        wet ? "Skip irrigation & check drainage" : "Irrigate " + cropId + " (" + irrMethod + ")",
        wet ? "सिंचाई टालें और जलनिकास जांचें" : cropId + " की सिंचाई करें (" + irrMethod + ")",
        wet ? "पाणी देणे टाळा व निचरा तपासा" : cropId + "ला पाणी द्या (" + irrMethod + ")",
        wet ? "Expected rainfall (" + Math.round(rainMm) + "mm) covers root moisture today." : "Run morning root-zone irrigation and verify emitter/channel flow.",
        wet ? "अपेक्षित बारिश से नमी पूरी होगी।" : "सुबह जड़ क्षेत्र में सिंचाई करें।",
        wet ? "अपेक्षित पावसामुळे ओलावा राहील." : "पहाटे मुळाशी पाणी द्या."));

    lifecycle.add(calendarTask(farmerId, cropId, "nutrition", today.plusDays(2), today,
        "Basal / split fertilizer dose (" + soilLabel + " soil)",
        "विभाजित खाद की खुराक (" + soilLabel + ")",
        "खताचा विभाजित हप्ता (" + soilLabel + " जमीन)",
        "Follow split NPK & micronutrient doses based on Soil Health Card guidelines.",
        "मृदा स्वास्थ्य कार्ड अनुसार विभाजित NPK और सूक्ष्म पोषक तत्व दें।",
        "माती आरोग्य पत्रिकेनुसार नत्र-स्फुरद-पालाश व सूक्ष्म अन्नद्रव्ये द्या."));

    lifecycle.add(calendarTask(farmerId, cropId, "weeding", anchor.plusDays(Math.round(totalDays * 0.25f)), today,
        "First manual weeding / inter-cultivation",
        "पहली निराई-गुड़ाई / खरपतवार नियंत्रण",
        "पहिली खुरपणी व तण नियंत्रण",
        "Clear competing weeds during the critical 20–35 day crop-weed competition window.",
        "फसल की शुरुआती 20–35 दिन की अवस्था में खरपतवार निकालें।",
        "पिकाच्या सुरुवातीच्या २०-३५ दिवसांत तणमुक्त ठेवा."));

    lifecycle.add(calendarTask(farmerId, cropId, "scouting", today, today,
        "Pest inspection & sticky traps check",
        "कीट निगरानी व स्टिकी ट्रैप जांच",
        "कीड पाहणी व चिकट सापळे तपासणी",
        "Walk 2 diagonal rows inspecting lower leaves for thrips, aphids, or borers.",
        "खेत की 2 कतारों में निचली पत्तियों पर रस चूसक कीटों की जांच करें।",
        "शेतातील २ ओळींमधून पानांमागे रस शोषक किडींची तपासणी करा."));

    lifecycle.add(calendarTask(farmerId, cropId, "protection", today.plusDays(3), today,
        "Disease monitoring & leaf scan",
        "रोग निगरानी व पत्ती AI जांच",
        "रोग निरीक्षण व पान तपासणी",
        "Photograph any leaf spots or blight in Disease AI before selecting spray.",
        "किसी भी पत्ती के धब्बे की फोटो रोग AI में जांच कर सही उपाय चुनें।",
        "पानावर डाग दिसल्यास रोग AI मध्ये फोटो तपासूनच फवारणी करा."));

    lifecycle.add(calendarTask(farmerId, cropId, "flowering", anchor.plusDays(Math.round(totalDays * 0.52f)), today,
        "Flowering & fruiting nutrition boost",
        "फूल व फल अवस्था पोषण खुराक",
        "फुलोरा व फळधारणा पोषण",
        "Maintain steady moisture stress-free irrigation + potash boost during flowering.",
        "फूल अवस्था में नमी की कमी न होने दें और पोटाश संतुलन बनाए रखें।",
        "फुलोरा अवस्थेत पाण्याचा ताण देऊ नका आणि पालाश खताची मात्रा पूर्ण करा."));

    LocalDate harvestDate = LocalDate.parse(String.valueOf(harvest.get("expectedHarvestDate")));
    lifecycle.add(calendarTask(farmerId, cropId, "harvest", harvestDate.minusDays(5), today,
        "Harvesting & pre-harvest interval check",
        "कटाई तैयारी व पूर्व-कटाई अंतराल जांच",
        "काढणी पूर्वतयारी व फवारणी विश्रांती काळ",
        "Stop chemical sprays 7–10 days before harvest (" + harvestDate + "); arrange dry grading.",
        "कटाई (" + harvestDate + ") से 7–10 दिन पहले छिड़काव बंद करें और ग्रेडिंग तैयारी करें।",
        "काढणीपूर्वी (" + harvestDate + ") ७-१० दिवस रासायनिक फवारणी थांबवा व प्रतवारी करा."));

    lifecycle.forEach(tasks::save);
    return tasks();
  }

  private static FarmTask calendarTask(
      long farmerId, String crop, String category, LocalDate targetDate, LocalDate today,
      String titleEn, String titleHi, String titleMr,
      String detailEn, String detailHi, String detailMr) {
    FarmTask t = task(farmerId, crop, category, titleEn, titleHi, titleMr, detailEn, detailHi, detailMr, targetDate);
    if (targetDate.isBefore(today.minusDays(3))) {
      t.setStatus("completed");
    }
    t.setAutoGenerated(true);
    return t;
  }

  public Map<String, Object> addTask(String crop, String category, String title, String detail, LocalDate dueDate) {
    if (title == null || title.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Task title is required");
    }
    FarmTask t = task(
        CurrentUser.id(),
        crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase(),
        category == null || category.isBlank() ? "general" : category.trim().toLowerCase(),
        title.trim(), title.trim(), title.trim(),
        detail == null ? "" : detail.trim(),
        detail == null ? "" : detail.trim(),
        detail == null ? "" : detail.trim(),
        dueDate == null ? LocalDate.now() : dueDate);
    t.setAutoGenerated(false);
    return taskView(tasks.save(t));
  }

  public Map<String, Object> updateTask(long id, String status, LocalDate dueDate) {
    return updateTask(id, status, dueDate, null);
  }

  public Map<String, Object> updateTask(long id, String status, LocalDate dueDate, String problemNote) {
    FarmTask t = tasks.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Task not found"));
    if (status != null && !status.isBlank()) t.setStatus(status.trim().toLowerCase());
    if (dueDate != null) t.setDueDate(dueDate);
    if (problemNote != null) t.setProblemNote(problemNote.isBlank() ? null : problemNote.trim());
    return taskView(tasks.save(t));
  }

  public Map<String, Object> saveSoilTest(
      String crop, Double ph, Double ec, Double oc, Double n, Double p, Double k,
      String labName, String sampleCode, String fileName, String previewDataUrl, Boolean verifiedByFarmer) {
    Map<String, Object> eval = CropIntelligence.evaluateSoil(ph, ec, oc, n, p, k, crop);
    L10n rec = (L10n) eval.get("recommendation");
    SoilTestRecord recRow = new SoilTestRecord();
    recRow.setFarmerId(CurrentUser.id());
    recRow.setCrop(crop == null ? "onion" : crop.trim().toLowerCase());
    recRow.setPh(ph);
    recRow.setEc(ec);
    recRow.setOrganicCarbon(oc);
    recRow.setNitrogen(n);
    recRow.setPhosphorus(p);
    recRow.setPotassium(k);
    recRow.setLabName(blankOrNull(labName, 115));
    recRow.setSampleCode(blankOrNull(sampleCode, 75));
    recRow.setFileName(blankOrNull(fileName, 155));
    if (previewDataUrl != null && previewDataUrl.startsWith("data:image/") && previewDataUrl.length() <= 450_000) {
      recRow.setPreviewDataUrl(previewDataUrl);
    }
    boolean isVerified = Boolean.TRUE.equals(verifiedByFarmer);
    recRow.setVerifiedByFarmer(isVerified);
    recRow.setRecommendationEn(rec.en());
    recRow.setRecommendationHi(rec.hi());
    recRow.setRecommendationMr(rec.mr());
    SoilTestRecord saved = soilTests.save(recRow);
    return soilTestView(saved, eval);
  }

  public Map<String, Object> verifySoilTest(
      long id, String crop, Double ph, Double ec, Double oc, Double n, Double p, Double k,
      String labName, String sampleCode) {
    SoilTestRecord row = soilTests.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Soil test report not found"));
    if (crop != null && !crop.isBlank()) row.setCrop(crop.trim().toLowerCase());
    if (ph != null) row.setPh(ph);
    if (ec != null) row.setEc(ec);
    if (oc != null) row.setOrganicCarbon(oc);
    if (n != null) row.setNitrogen(n);
    if (p != null) row.setPhosphorus(p);
    if (k != null) row.setPotassium(k);
    if (labName != null) row.setLabName(blankOrNull(labName, 115));
    if (sampleCode != null) row.setSampleCode(blankOrNull(sampleCode, 75));
    row.setVerifiedByFarmer(true);

    Map<String, Object> eval = CropIntelligence.evaluateSoil(
        row.getPh(), row.getEc(), row.getOrganicCarbon(),
        row.getNitrogen(), row.getPhosphorus(), row.getPotassium(), row.getCrop());
    L10n rec = (L10n) eval.get("recommendation");
    row.setRecommendationEn(rec.en());
    row.setRecommendationHi(rec.hi());
    row.setRecommendationMr(rec.mr());
    SoilTestRecord saved = soilTests.save(row);
    return soilTestView(saved, eval);
  }

  public Map<String, Object> deleteSoilTest(long id) {
    SoilTestRecord row = soilTests.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Soil test report not found"));
    soilTests.delete(row);
    return Map.of("deleted", true, "id", id);
  }

  public List<Map<String, Object>> soilHistory() {
    return soilTests.findTop25ByFarmerIdOrderByTestedAtDesc(CurrentUser.id()).stream()
        .map(row -> soilTestView(row, CropIntelligence.evaluateSoil(
            row.getPh(), row.getEc(), row.getOrganicCarbon(),
            row.getNitrogen(), row.getPhosphorus(), row.getPotassium(), row.getCrop())))
        .toList();
  }

  public Map<String, Object> compareSoilTests(Long baseId, Long latestId) {
    List<SoilTestRecord> history = soilTests.findTop25ByFarmerIdOrderByTestedAtDesc(CurrentUser.id());
    if (history.size() < 2) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Save at least two soil test reports in your locker to compare results.");
    }
    SoilTestRecord newer = latestId != null
        ? soilTests.findByIdAndFarmerId(latestId, CurrentUser.id()).orElse(history.get(0))
        : history.get(0);
    SoilTestRecord older = baseId != null
        ? soilTests.findByIdAndFarmerId(baseId, CurrentUser.id()).orElse(history.get(1))
        : (history.get(1).getId().equals(newer.getId()) ? history.get(0) : history.get(1));

    Map<String, Object> deltas = new LinkedHashMap<>();
    deltas.put("phDelta", deltaRound(newer.getPh(), older.getPh()));
    deltas.put("ecDelta", deltaRound(newer.getEc(), older.getEc()));
    deltas.put("ocDelta", deltaRound(newer.getOrganicCarbon(), older.getOrganicCarbon()));
    deltas.put("nDelta", deltaRound(newer.getNitrogen(), older.getNitrogen()));
    deltas.put("pDelta", deltaRound(newer.getPhosphorus(), older.getPhosphorus()));
    deltas.put("kDelta", deltaRound(newer.getPotassium(), older.getPotassium()));

    List<String> summaryPoints = new ArrayList<>();
    if (newer.getOrganicCarbon() != null && older.getOrganicCarbon() != null) {
      double ocD = newer.getOrganicCarbon() - older.getOrganicCarbon();
      if (ocD >= 0.05) summaryPoints.add("Organic Carbon improved (+ " + round2(ocD) + "%). Keep compost/green manuring.");
      else if (ocD <= -0.05) summaryPoints.add("Organic Carbon dropped (" + round2(ocD) + "%). Add 3 t/acre FYM/vermicompost.");
    }
    if (newer.getNitrogen() != null && older.getNitrogen() != null && newer.getNitrogen() < older.getNitrogen() - 15) {
      summaryPoints.add("Nitrogen depleted by " + round2(older.getNitrogen() - newer.getNitrogen()) + " kg/ha — rotate with Soybean/Moong or split Urea.");
    }
    if (newer.getPh() != null && (newer.getPh() > 8.1 || newer.getPh() < 5.6)) {
      summaryPoints.add("pH (" + newer.getPh() + ") needs soil amendment (Gypsum for alkaline >8.1, Agri Lime for acidic <5.6).");
    }
    if (summaryPoints.isEmpty()) {
      summaryPoints.add("Soil nutrient balance is steady across both lab tests. Maintain Soil Health Card split doses.");
    }

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("baseline", soilTestView(older, null));
    out.put("latest", soilTestView(newer, null));
    out.put("deltas", deltas);
    out.put("insights", summaryPoints);
    return out;
  }

  private static Map<String, Object> soilTestView(SoilTestRecord row, Map<String, Object> eval) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", row.getId());
    m.put("crop", row.getCrop());
    m.put("ph", row.getPh());
    m.put("ec", row.getEc());
    m.put("organicCarbon", row.getOrganicCarbon());
    m.put("nitrogen", row.getNitrogen());
    m.put("phosphorus", row.getPhosphorus());
    m.put("potassium", row.getPotassium());
    m.put("labName", row.getLabName());
    m.put("sampleCode", row.getSampleCode());
    m.put("fileName", row.getFileName());
    m.put("previewDataUrl", row.getPreviewDataUrl());
    m.put("verifiedByFarmer", Boolean.TRUE.equals(row.getVerifiedByFarmer()));
    m.put("recommendation", L10n.of(row.getRecommendationEn(), row.getRecommendationHi(), row.getRecommendationMr()));
    if (eval != null && eval.containsKey("statuses")) {
      m.put("statuses", eval.get("statuses"));
    }
    m.put("testedAt", row.getTestedAt().toString());
    return m;
  }

  private static Double deltaRound(Double a, Double b) {
    if (a == null || b == null) return null;
    return round2(a - b);
  }

  private static double round2(double v) {
    return Math.round(v * 100.0) / 100.0;
  }

  private static String blankOrNull(String v, int maxLen) {
    if (v == null || v.isBlank()) return null;
    String s = v.trim();
    return s.length() > maxLen ? s.substring(0, maxLen) : s;
  }

  // ---- Farmer Community & Expert Connect (Discord-style Channels) ----

  public List<Map<String, Object>> listCommunityChannels(boolean includeArchived) {
    seedDefaultChannelsIfEmpty();
    seedInitialCommunityIfEmpty();
    boolean showAll = includeArchived && CurrentUser.isAdmin();
    List<CommunityChannel> rows = showAll
        ? communityChannels.findAllByOrderByPinnedDescIdAsc()
        : communityChannels.findByArchivedFalseOrderByPinnedDescIdAsc();
    return rows.stream().map(this::channelView).toList();
  }

  public Map<String, Object> createCommunityChannel(AdvisoryController.CommunityChannelRequest req) {
    long uid = CurrentUser.id();
    seedDefaultChannelsIfEmpty();
    if (req.name() == null || req.name().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Community name is required.");
    }
    String rawName = req.name().trim();
    if (rawName.length() > 75) rawName = rawName.substring(0, 75);

    String baseSlug = rawName.toLowerCase()
        .replaceAll("[^a-z0-9]+", "-")
        .replaceAll("^-+|-+$", "");
    if (baseSlug.isBlank()) {
      baseSlug = "community-" + (System.currentTimeMillis() % 100000);
    }
    if (baseSlug.length() > 54) {
      baseSlug = baseSlug.substring(0, 54);
    }
    String slug = baseSlug;
    int suffix = 2;
    while (communityChannels.existsBySlug(slug)) {
      slug = baseSlug + "-" + suffix++;
    }

    String jwtName = CurrentUser.claims().get("name") != null
        ? CurrentUser.claims().get("name").toString()
        : (CurrentUser.isAdmin() ? "Admin" : "Farmer");

    CommunityChannel ch = new CommunityChannel();
    ch.setSlug(slug);
    ch.setName(rawName);
    ch.setDescription(blankOrNull(req.description(), 230) != null
        ? blankOrNull(req.description(), 230)
        : "Farmer discussion & crop support community");
    ch.setCategory(blankOrNull(req.category(), 45) != null
        ? blankOrNull(req.category(), 45).toLowerCase()
        : "general");
    ch.setCreatedById(uid);
    ch.setCreatedByName(jwtName);
    ch.setCreatedByRole(CurrentUser.isAdmin() ? "admin" : "farmer");
    ch.setPinned(CurrentUser.isAdmin() && Boolean.TRUE.equals(req.pinned()));
    ch.setLocked(false);
    ch.setArchived(false);
    return channelView(communityChannels.save(ch));
  }

  public Map<String, Object> updateCommunityChannel(String slug, AdvisoryController.CommunityChannelUpdateRequest req) {
    if (!CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Admin authentication required to manage communities.");
    }
    seedDefaultChannelsIfEmpty();
    CommunityChannel ch = communityChannels.findBySlug(slug.trim().toLowerCase())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community channel not found."));
    if (req.name() != null && !req.name().isBlank()) {
      ch.setName(blankOrNull(req.name(), 75));
    }
    if (req.description() != null && !req.description().isBlank()) {
      ch.setDescription(blankOrNull(req.description(), 230));
    }
    if (req.category() != null && !req.category().isBlank()) {
      ch.setCategory(blankOrNull(req.category(), 45).toLowerCase());
    }
    if (req.pinned() != null) ch.setPinned(req.pinned());
    if (req.locked() != null) ch.setLocked(req.locked());
    if (req.archived() != null) ch.setArchived(req.archived());
    return channelView(communityChannels.save(ch));
  }

  @Transactional
  public Map<String, Object> deleteCommunityChannel(String slug) {
    long uid = CurrentUser.id();
    seedDefaultChannelsIfEmpty();
    String cleanSlug = slug.trim().toLowerCase();
    CommunityChannel ch = communityChannels.findBySlug(cleanSlug)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Community channel not found."));
    boolean isCreatorFarmer = !CurrentUser.isAdmin()
        && "farmer".equals(ch.getCreatedByRole())
        && ch.getCreatedById().equals(uid);
    if (!CurrentUser.isAdmin() && !isCreatorFarmer) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Only Admin or the creator can remove this community.");
    }
    List<CommunityPost> channelPosts = communityPosts.findByChannel(cleanSlug);
    for (CommunityPost p : channelPosts) {
      communityReplies.deleteByPostId(p.getId());
    }
    communityPosts.deleteAll(channelPosts);
    communityChannels.delete(ch);
    return Map.of("deleted", true, "slug", cleanSlug, "removedPosts", channelPosts.size());
  }

  private Map<String, Object> channelView(CommunityChannel ch) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", ch.getId());
    m.put("slug", ch.getSlug());
    m.put("name", ch.getName());
    m.put("description", ch.getDescription());
    m.put("category", ch.getCategory());
    m.put("createdById", ch.getCreatedById());
    m.put("createdByName", ch.getCreatedByName());
    m.put("createdByRole", ch.getCreatedByRole());
    m.put("pinned", ch.isPinned());
    m.put("locked", ch.isLocked());
    m.put("archived", ch.isArchived());
    m.put("postCount", communityPosts.countByChannel(ch.getSlug()));
    m.put("createdAt", ch.getCreatedAt().toString());
    return m;
  }

  private void seedDefaultChannelsIfEmpty() {
    if (communityChannels.count() > 0) return;
    Object[][] defaults = {
      {"ask-experts", "ask-agri-experts", "Direct Q&A with agronomists", "expert-qa", true},
      {"crop-problems", "crop-problems", "Upload pest & leaf symptoms", "crop-help", true},
      {"general-farming", "general-farming", "Share harvest & farm tips", "general", false},
      {"local-district", "local-district-talk", "District weather & mandi chat", "regional", false},
      {"natural-organic", "natural-and-organic", "Jeevamrit & bio-inputs", "organic", false}
    };
    for (Object[] d : defaults) {
      CommunityChannel ch = new CommunityChannel();
      ch.setSlug((String) d[0]);
      ch.setName((String) d[1]);
      ch.setDescription((String) d[2]);
      ch.setCategory((String) d[3]);
      ch.setCreatedById(0L);
      ch.setCreatedByName("ShetiSutra Desk");
      ch.setCreatedByRole("admin");
      ch.setPinned((Boolean) d[4]);
      communityChannels.save(ch);
    }
  }

  public List<Map<String, Object>> listCommunityPosts(String channel, String district, String query) {
    seedDefaultChannelsIfEmpty();
    seedInitialCommunityIfEmpty();
    List<CommunityPost> raw = (channel != null && !channel.isBlank() && !"all".equalsIgnoreCase(channel))
        ? communityPosts.findTop50ByChannelOrderByCreatedAtDesc(channel.trim().toLowerCase())
        : communityPosts.findTop50ByOrderByCreatedAtDesc();

    String distFilter = district == null ? "" : district.trim().toLowerCase();
    String qFilter = query == null ? "" : query.trim().toLowerCase();

    List<Map<String, Object>> out = new ArrayList<>();
    for (CommunityPost p : raw) {
      if (!distFilter.isEmpty() && (p.getDistrict() == null || !p.getDistrict().toLowerCase().contains(distFilter))) {
        continue;
      }
      if (!qFilter.isEmpty()) {
        String hay = (p.getTitle() + " " + p.getContent() + " " + (p.getCrop() == null ? "" : p.getCrop())).toLowerCase();
        if (!hay.contains(qFilter)) continue;
      }
      out.add(communityPostView(p));
    }
    return out;
  }

  public Map<String, Object> createCommunityPost(AdvisoryController.CommunityPostRequest req) {
    long uid = CurrentUser.id();
    if (req.title() == null || req.title().isBlank() || req.content() == null || req.content().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Post title and description are required.");
    }
    String channel = blankOrNull(req.channel(), 60);
    if (channel == null) channel = "general-farming";
    channel = channel.toLowerCase();

    seedDefaultChannelsIfEmpty();
    CommunityChannel targetCh = communityChannels.findBySlug(channel).orElse(null);
    if (targetCh != null && targetCh.isLocked() && !CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "This community channel is locked by Admin for posting.");
    }

    String jwtName = CurrentUser.claims().get("name") != null ? CurrentUser.claims().get("name").toString() : "Farmer";
    String authorName = blankOrNull(req.authorName(), 95);
    if (authorName == null) authorName = jwtName;

    CommunityPost post = new CommunityPost();
    post.setChannel(channel);
    post.setFarmerId(uid);
    post.setAuthorName(authorName);
    post.setAuthorRole(CurrentUser.isAdmin() ? "expert" : "farmer");
    post.setDistrict(blankOrNull(req.district(), 75));
    post.setCrop(blankOrNull(req.crop(), 45));
    post.setTitle(req.title().trim().length() > 175 ? req.title().trim().substring(0, 175) : req.title().trim());
    post.setContent(req.content().trim().length() > 2450 ? req.content().trim().substring(0, 2450) : req.content().trim());
    if (req.imageDataUrl() != null && req.imageDataUrl().startsWith("data:image/") && req.imageDataUrl().length() <= 450_000) {
      post.setImageDataUrl(req.imageDataUrl());
    }
    CommunityPost saved = communityPosts.save(post);

    // Auto-reply with immediate Agronomy Expert guidance in Q&A / Crop Problem channels
    if ("ask-experts".equals(channel) || "crop-problems".equals(channel)) {
      String cropKey = saved.getCrop() != null ? saved.getCrop().toLowerCase() : "onion";
      Map<String, Object> adv = AdvisoryCatalog.advise(cropKey, "general", "vegetative");
      L10n treat = (L10n) adv.get("treatment");
      L10n irr = (L10n) adv.get("irrigation");
      CommunityReply autoExpert = new CommunityReply();
      autoExpert.setPostId(saved.getId());
      autoExpert.setAuthorId(0L);
      autoExpert.setAuthorName("Dr. ShetiSutra KVK Desk (Agronomist)");
      autoExpert.setAuthorRole("expert");
      autoExpert.setExpertVerified(true);
      autoExpert.setContent(
          "Preliminary Agronomy Response for " + cropKey.toUpperCase() + ": "
              + (treat != null ? treat.en() + " " : "")
              + (irr != null ? "Watering note: " + irr.en() : "")
              + " Regional KVK specialists & peer farmers can add further replies below.");
      communityReplies.save(autoExpert);
    }

    return communityPostView(saved);
  }

  public Map<String, Object> addCommunityReply(long postId, AdvisoryController.CommunityReplyRequest req) {
    CommunityPost post = communityPosts.findById(postId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Discussion thread not found"));
    if (req.content() == null || req.content().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Reply text is required");
    }
    String jwtName = CurrentUser.claims().get("name") != null ? CurrentUser.claims().get("name").toString() : "Farmer";
    String authorName = blankOrNull(req.authorName(), 95);
    if (authorName == null) authorName = jwtName;
    boolean isExpert = CurrentUser.isAdmin() || Boolean.TRUE.equals(req.asExpert());

    CommunityReply reply = new CommunityReply();
    reply.setPostId(post.getId());
    reply.setAuthorId(CurrentUser.id());
    reply.setAuthorName(authorName);
    reply.setAuthorRole(isExpert ? "expert" : "farmer");
    reply.setExpertVerified(isExpert);
    reply.setContent(req.content().trim().length() > 2450 ? req.content().trim().substring(0, 2450) : req.content().trim());
    communityReplies.save(reply);
    return communityPostView(post);
  }

  public Map<String, Object> upvoteCommunityPost(long postId) {
    CurrentUser.id();
    CommunityPost post = communityPosts.findById(postId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found"));
    post.setUpvotes(post.getUpvotes() + 1);
    return communityPostView(communityPosts.save(post));
  }

  public Map<String, Object> resolveCommunityPost(long postId) {
    long uid = CurrentUser.id();
    CommunityPost post = communityPosts.findById(postId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found"));
    if (!post.getFarmerId().equals(uid) && !CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Only author or expert/admin can mark resolved");
    }
    post.setResolved(!post.isResolved());
    return communityPostView(communityPosts.save(post));
  }

  @Transactional
  public Map<String, Object> deleteCommunityPost(long postId) {
    long uid = CurrentUser.id();
    CommunityPost post = communityPosts.findById(postId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Post not found"));
    if (!post.getFarmerId().equals(uid) && !CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Only author or admin can delete this post");
    }
    communityReplies.deleteByPostId(postId);
    communityPosts.delete(post);
    return Map.of("deleted", true, "id", postId);
  }

  @Transactional
  public Map<String, Object> deleteCommunityReply(long postId, long replyId) {
    long uid = CurrentUser.id();
    CommunityReply reply = communityReplies.findById(replyId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Reply not found"));
    if (!reply.getPostId().equals(postId)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Reply does not belong to this post");
    }
    if (!reply.getAuthorId().equals(uid) && !CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Only author or Admin can remove this reply");
    }
    communityReplies.delete(reply);
    return Map.of("deleted", true, "id", replyId);
  }

  private Map<String, Object> communityPostView(CommunityPost p) {
    List<Map<String, Object>> replyList = communityReplies.findByPostIdOrderByCreatedAtAsc(p.getId()).stream()
        .map(r -> {
          Map<String, Object> rm = new LinkedHashMap<>();
          rm.put("id", r.getId());
          rm.put("postId", r.getPostId());
          rm.put("authorId", r.getAuthorId());
          rm.put("authorName", r.getAuthorName());
          rm.put("authorRole", r.getAuthorRole());
          rm.put("expertVerified", r.isExpertVerified());
          rm.put("content", r.getContent());
          rm.put("createdAt", r.getCreatedAt().toString());
          return rm;
        })
        .toList();

    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", p.getId());
    m.put("channel", p.getChannel());
    m.put("farmerId", p.getFarmerId());
    m.put("authorName", p.getAuthorName());
    m.put("authorRole", p.getAuthorRole());
    m.put("district", p.getDistrict());
    m.put("crop", p.getCrop());
    m.put("title", p.getTitle());
    m.put("content", p.getContent());
    m.put("imageDataUrl", p.getImageDataUrl());
    m.put("upvotes", p.getUpvotes());
    m.put("resolved", p.isResolved());
    m.put("replyCount", replyList.size());
    m.put("replies", replyList);
    m.put("createdAt", p.getCreatedAt().toString());
    return m;
  }

  private void seedInitialCommunityIfEmpty() {
    if (communityPosts.count() > 0) return;

    CommunityPost p1 = new CommunityPost();
    p1.setChannel("ask-experts");
    p1.setFarmerId(0L);
    p1.setAuthorName("Rameshwar Patil");
    p1.setAuthorRole("farmer");
    p1.setDistrict("Nashik");
    p1.setCrop("onion");
    p1.setTitle("White tip necrosis on 45-day Rabi Onion after fog — which spray?");
    p1.setContent("Lower leaves show yellowing tips with concentric purple lesions after 2 days of morning dew near Lasalgaon.");
    p1.setUpvotes(14);
    p1 = communityPosts.save(p1);

    CommunityReply r1 = new CommunityReply();
    r1.setPostId(p1.getId());
    r1.setAuthorId(0L);
    r1.setAuthorName("Dr. Deshmukh (KVK Plant Pathology)");
    r1.setAuthorRole("expert");
    r1.setExpertVerified(true);
    r1.setContent("This looks like early Purple Blotch (Alternaria porri) + Thrips injury. Spray Mancozeb 2.5g/L + Fipronil 1.5ml/L with sticking agent in evening hours. Avoid flood irrigation for 4 days.");
    communityReplies.save(r1);

    CommunityPost p2 = new CommunityPost();
    p2.setChannel("general-farming");
    p2.setFarmerId(0L);
    p2.setAuthorName("Sandeep Pawar");
    p2.setAuthorRole("farmer");
    p2.setDistrict("Sangli");
    p2.setCrop("sugarcane");
    p2.setTitle("Trash mulching + Subsurface Drip saved 42% pump hours in Sangli");
    p2.setContent("Replaced flood watering with 5ft paired-row drip and sugarcane trash mulch. Weed cost dropped ₹5,500/acre and Brix readings rose by 1.4 points.");
    p2.setUpvotes(23);
    communityPosts.save(p2);

    CommunityPost p3 = new CommunityPost();
    p3.setChannel("local-district");
    p3.setFarmerId(0L);
    p3.setAuthorName("Kavita Shinde");
    p3.setAuthorRole("farmer");
    p3.setDistrict("Pune");
    p3.setCrop("tomato");
    p3.setTitle("Unseasonal hail advisory near Baramati — check PMFBY 72-hr intimation");
    p3.setContent("Any farmer facing wind or hail lodging today remember to verify moisture & drainage early in your district channel.");
    p3.setUpvotes(19);
    communityPosts.save(p3);
  }

  public List<Map<String, Object>> listDmConversations() {
    long uid = CurrentUser.id();
    List<DirectMessage> all = directMessages.findRecentForUser(uid);
    Map<Long, Map<String, Object>> peers = new LinkedHashMap<>();
    for (DirectMessage m : all) {
      long peerId = m.getSenderId().equals(uid) ? m.getRecipientId() : m.getSenderId();
      String peerName = m.getSenderId().equals(uid) ? m.getRecipientName() : m.getSenderName();
      if (!peers.containsKey(peerId)) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("peerId", peerId);
        row.put("peerName", peerName);
        row.put("lastMessage", m.getContent());
        row.put("lastAt", m.getCreatedAt().toString());
        peers.put(peerId, row);
      }
    }
    return new ArrayList<>(peers.values());
  }

  public List<Map<String, Object>> getDirectMessages(long peerId) {
    long uid = CurrentUser.id();
    return directMessages.findThread(uid, peerId).stream()
        .map(AdvisoryService::dmView)
        .toList();
  }

  public Map<String, Object> sendDirectMessage(long peerId, AdvisoryController.DmRequest req) {
    long uid = CurrentUser.id();
    if (req.content() == null || req.content().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Message cannot be empty.");
    }
    String jwtName = CurrentUser.claims().get("name") != null ? CurrentUser.claims().get("name").toString() : "Farmer";
    String senderName = blankOrNull(req.senderName(), 95);
    if (senderName == null) senderName = jwtName;
    String recipientName = blankOrNull(req.recipientName(), 95);
    if (recipientName == null) recipientName = "Farmer #" + peerId;

    DirectMessage dm = new DirectMessage();
    dm.setSenderId(uid);
    dm.setSenderName(senderName);
    dm.setRecipientId(peerId);
    dm.setRecipientName(recipientName);
    dm.setContent(req.content().trim().length() > 2450 ? req.content().trim().substring(0, 2450) : req.content().trim());
    if (req.imageDataUrl() != null && req.imageDataUrl().startsWith("data:image/") && req.imageDataUrl().length() <= 450_000) {
      dm.setImageDataUrl(req.imageDataUrl());
    }
    return dmView(directMessages.save(dm));
  }

  public Map<String, Object> deleteDirectMessage(long dmId) {
    long uid = CurrentUser.id();
    DirectMessage dm = directMessages.findById(dmId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Message not found"));
    if (!dm.getSenderId().equals(uid) && !CurrentUser.isAdmin()) {
      throw new ApiException(HttpStatus.FORBIDDEN, "Only sender can delete this message");
    }
    directMessages.delete(dm);
    return Map.of("deleted", true, "id", dmId);
  }

  private static Map<String, Object> dmView(DirectMessage m) {
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("id", m.getId());
    out.put("senderId", m.getSenderId());
    out.put("senderName", m.getSenderName());
    out.put("recipientId", m.getRecipientId());
    out.put("recipientName", m.getRecipientName());
    out.put("content", m.getContent());
    out.put("imageDataUrl", m.getImageDataUrl());
    out.put("createdAt", m.getCreatedAt().toString());
    return out;
  }

  public Map<String, Object> askAssistant(
      String question, String crop, String soil, Double rainMm, Double tempMax,
      Double profit, String irrigationSummary, Double acres, String district, String stage) {
    SoilTestRecord latestSoil = soilTests.findFirstByFarmerIdOrderByTestedAtDesc(CurrentUser.id()).orElse(null);
    return CropIntelligence.answerQuestion(
        question, crop, soil, rainMm, tempMax, profit, irrigationSummary, latestSoil, acres, district, stage);
  }

  public Map<String, Object> runAutomation(
      String crop, LocalDate sowingDate, String soil, String method, String district, Double rainMm, Double tempMax) {
    String cropId = crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase();
    String soilId = soil == null || soil.isBlank() ? "loam" : soil.trim().toLowerCase();
    Map<String, Object> harvest = CropIntelligence.predictHarvest(cropId, "", sowingDate, tempMax);
    String stage = String.valueOf(harvest.getOrDefault("currentStage", "vegetative"));

    List<Map<String, Object>> taskList = generateTasks(cropId, sowingDate, soilId, method, rainMm);
    boolean rainSkip = rainMm != null && rainMm >= 10;
    boolean heatWarning = tempMax != null && tempMax >= 37;

    LocalDate today = LocalDate.now();
    boolean needsWaterToday = !rainSkip && taskList.stream().anyMatch(t ->
        "irrigation".equals(t.get("category"))
            && "pending".equals(t.get("status"))
            && String.valueOf(t.get("dueDate")).compareTo(today.toString()) <= 0);
    boolean needsFertilizerSoon = taskList.stream().anyMatch(t ->
        "nutrition".equals(t.get("category"))
            && "pending".equals(t.get("status"))
            && String.valueOf(t.get("dueDate")).compareTo(today.plusDays(3).toString()) <= 0);

    Map<String, Object> advice = recommend(cropId, "general", stage, soilId, district, rainMm, tempMax, false);

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("crop", cropId);
    out.put("autoStage", stage);
    out.put("nextStage", harvest.get("nextStage"));
    out.put("daysElapsed", harvest.get("daysElapsed"));
    out.put("estimatedDaysToMaturity", harvest.get("estimatedDaysToMaturity"));
    out.put("progressPct", harvest.get("progressPct"));
    out.put("progressExplanation", harvest.get("progressExplanation"));
    out.put("daysRemaining", harvest.get("daysRemaining"));
    out.put("expectedHarvestDate", harvest.get("expectedHarvestDate"));
    out.put("wateringRecommendation", advice.get("irrigation"));
    out.put("fertilizerRecommendation", advice.get("fertilizer"));
    out.put("rainSkippedIrrigation", rainSkip);
    out.put("heatWarning", heatWarning);
    out.put("needsWaterToday", needsWaterToday);
    out.put("needsFertilizerSoon", needsFertilizerSoon);
    out.put("tasks", taskList);
    out.put("advisory", advice);
    out.put("ranAt", Instant.now().toString());
    return out;
  }

  public Map<String, Object> getLearningProgress() {
    List<LearningProgress> rows = learningProgress.findByFarmerIdOrderByLastViewedAtDesc(CurrentUser.id());
    List<String> viewed = rows.stream().map(LearningProgress::getLessonId).toList();
    List<String> completed = rows.stream()
        .filter(r -> "completed".equals(r.getStatus()))
        .map(LearningProgress::getLessonId)
        .toList();
    List<String> saved = rows.stream()
        .filter(LearningProgress::isBookmarked)
        .map(LearningProgress::getLessonId)
        .toList();
    Map<String, Object> res = new LinkedHashMap<>();
    res.put("viewedIds", viewed);
    res.put("completedIds", completed);
    res.put("savedIds", saved);
    res.put("viewedCount", viewed.size());
    res.put("completedCount", completed.size());
    res.put("savedCount", saved.size());
    return res;
  }

  public Map<String, Object> saveLearningProgress(String lessonId, String status, Boolean bookmarked) {
    if (lessonId == null || lessonId.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "lessonId is required");
    }
    String cleanId = lessonId.trim();
    LearningProgress row = learningProgress.findByFarmerIdAndLessonId(CurrentUser.id(), cleanId)
        .orElseGet(() -> {
          LearningProgress lp = new LearningProgress();
          lp.setFarmerId(CurrentUser.id());
          lp.setLessonId(cleanId);
          return lp;
        });
    row.setLastViewedAt(Instant.now());
    if (status != null && !status.isBlank()) {
      String st = status.trim().toLowerCase();
      row.setStatus(st);
      if ("completed".equals(st) && row.getCompletedAt() == null) {
        row.setCompletedAt(Instant.now());
      }
    }
    if (bookmarked != null) {
      row.setBookmarked(bookmarked);
    }
    learningProgress.save(row);
    return getLearningProgress();
  }

  @Scheduled(cron = "0 0 6 * * *")
  public void dailyTaskReminderSweep() {
    log.info("Daily farm activity reminder sweep completed (total tracked tasks: {})", tasks.count());
  }

  @KafkaListener(topics = "disease.detected")
  public void onDisease(String payload) {
    try {
      JsonNode node = mapper.readTree(payload);
      long farmerId = node.path("farmerId").asLong();
      if (farmerId == 0) return;
      String crop = node.path("crop").asText("onion");
      String issue = node.path("condition").asText("unclear");
      Map<String, Object> advice = AdvisoryCatalog.advise(crop, issue, "vegetative");
      savePlan(farmerId, crop, issue, "vegetative", advice);
      if (!"healthy".equals(issue) && !"unclear".equals(issue)) {
        tasks.save(task(farmerId, crop, "protection",
            "Follow up on detected " + issue.replace('_', ' ') + " in " + crop,
            crop + " में " + issue + " का उपचार करें",
            crop + " मधील " + issue.replace('_', ' ') + " साठी उपाययोजना करा",
            "Check Advisory plan and verify treatment dose with Krishi Sevak.",
            "सलाह योजना देखें और कृषि सेवक से मात्रा की पुष्टि करें।",
            "सल्ला पहा आणि कृषी सेवकांकडून मात्रा तपासा.",
            LocalDate.now()));
      }
    } catch (Exception ex) {
      log.warn("disease event skipped: {}", ex.getMessage());
    }
  }

  private void savePlan(long farmerId, String crop, String issue, String stage, Map<String, Object> advice) {
    try {
      AdvisoryPlan plan = new AdvisoryPlan();
      plan.setFarmerId(farmerId);
      plan.setCrop(crop);
      plan.setIssue(issue);
      plan.setStage(stage);
      plan.setBody(mapper.writeValueAsString(advice));
      plans.save(plan);
    } catch (Exception ex) {
      throw new IllegalStateException("Could not save advisory", ex);
    }
  }

  private static FarmTask task(
      long farmerId, String crop, String category,
      String titleEn, String titleHi, String titleMr,
      String detailEn, String detailHi, String detailMr,
      LocalDate dueDate) {
    FarmTask t = new FarmTask();
    t.setFarmerId(farmerId);
    t.setCrop(crop);
    t.setCategory(category);
    t.setTitleEn(titleEn);
    t.setTitleHi(titleHi);
    t.setTitleMr(titleMr);
    t.setDetailEn(detailEn);
    t.setDetailHi(detailHi);
    t.setDetailMr(detailMr);
    t.setDueDate(dueDate);
    t.setStatus("pending");
    return t;
  }

  private static Map<String, Object> taskView(FarmTask t) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("id", t.getId());
    body.put("crop", t.getCrop());
    body.put("category", t.getCategory());
    body.put("title", L10n.of(t.getTitleEn(), t.getTitleHi(), t.getTitleMr()));
    body.put("detail", L10n.of(t.getDetailEn(), t.getDetailHi(), t.getDetailMr()));
    body.put("dueDate", t.getDueDate() == null ? null : t.getDueDate().toString());
    body.put("status", t.getStatus());
    body.put("problemNote", t.getProblemNote());
    body.put("autoGenerated", t.isAutoGenerated());
    return body;
  }

  // ---- Daily Agriculture & Farming News Feed (updates daily by IST date, supports mr/hi/en) ----

  public Map<String, Object> getDailyAgriNews(String crop, String district, String lang) {
    LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));
    String cropClean = (crop == null || crop.isBlank()) ? "onion" : crop.trim().toLowerCase(Locale.ROOT);
    String distClean = (district == null || district.isBlank()) ? "Maharashtra" : district.trim();
    String langClean = "mr".equalsIgnoreCase(lang) ? "mr" : ("hi".equalsIgnoreCase(lang) ? "hi" : "en");
    String dateIso = today.toString();
    Locale dateLoc = switch (langClean) {
      case "mr" -> Locale.forLanguageTag("mr-IN");
      case "hi" -> Locale.forLanguageTag("hi-IN");
      default -> Locale.ENGLISH;
    };
    String dateLabel = today.format(DateTimeFormatter.ofPattern("EEE, dd MMM yyyy", dateLoc));

    String cacheKey = "agri:news:daily:" + dateIso + ":" + cropClean + ":" + langClean;
    Map<String, Object> cached = readCache(cacheKey);
    if (cached != null && !cached.isEmpty()) {
      return cached;
    }

    List<Map<String, Object>> items = new ArrayList<>(fetchLiveAgriRss(dateLabel, langClean));
    boolean liveFeed = !items.isEmpty();

    // Supplement or provide full day-rotated curated agriculture & farming bulletins for today in chosen language
    List<Map<String, Object>> rotated = curatedDailyNewsForDate(today, cropClean, distClean, dateLabel, langClean);
    for (Map<String, Object> item : rotated) {
      if (items.size() >= 6) break;
      items.add(item);
    }

    String sourceLabel = switch (langClean) {
      case "mr" -> liveFeed ? "थेट कृषी बातम्या + दैनिक डेस्क" : "दैनिक कृषी डेस्क (" + dateIso + ")";
      case "hi" -> liveFeed ? "लाइव कृषि समाचार + दैनिक डेस्क" : "दैनिक कृषि डेस्क (" + dateIso + ")";
      default -> liveFeed ? "Live Agri RSS + Daily Desk" : "Daily Agri Desk (" + dateIso + ")";
    };

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("date", dateIso);
    out.put("dateLabel", dateLabel);
    out.put("lang", langClean);
    out.put("sourceType", sourceLabel);
    out.put("cropFocus", cropClean);
    out.put("region", distClean);
    out.put("updatedAt", Instant.now().toString());
    out.put("items", items);

    try {
      redis.opsForValue().set(cacheKey, mapper.writeValueAsString(out), Duration.ofHours(6));
    } catch (Exception ignored) {
      // Redis cache optional
    }
    return out;
  }

  private List<Map<String, Object>> fetchLiveAgriRss(String dateLabel, String langClean) {
    List<Map<String, Object>> out = new ArrayList<>();
    try {
      String rssUrl = switch (langClean) {
        case "mr" -> "https://news.google.com/rss/search?q=%E0%A4%B6%E0%A5%87%E0%A4%A4%E0%A5%80+%E0%A4%AA%E0%A5%80%E0%A4%95+%E0%A4%AC%E0%A4%BE%E0%A4%9C%E0%A4%BE%E0%A4%B0%E0%A4%AD%E0%A4%BE%E0%A4%B5+%E0%A4%95%E0%A5%83%E0%A4%B7%E0%A5%80&hl=mr&gl=IN&ceid=IN:mr";
        case "hi" -> "https://news.google.com/rss/search?q=%E0%A4%96%E0%A5%87%E0%A4%A4%E0%A5%80+%E0%A4%AB%E0%A4%B8%E0%A4%B2+%E0%A4%AE%E0%A4%82%E0%A4%A1%E0%A5%80+%E0%A4%95%E0%A5%83%E0%A4%B7%E0%A4%BF&hl=hi&gl=IN&ceid=IN:hi";
        default -> "https://news.google.com/rss/search?q=Indian+agriculture+farming+crops+mandi&hl=en-IN&gl=IN&ceid=IN:en";
      };
      HttpClient client = HttpClient.newBuilder()
          .connectTimeout(Duration.ofMillis(2200))
          .followRedirects(HttpClient.Redirect.NORMAL)
          .build();
      HttpRequest req = HttpRequest.newBuilder()
          .uri(URI.create(rssUrl))
          .timeout(Duration.ofMillis(2500))
          .header("User-Agent", "ShetiSutra/1.0")
          .GET()
          .build();
      HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
      if (resp.statusCode() != 200 || resp.body() == null || resp.body().isBlank()) {
        return out;
      }

      DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
      dbf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
      dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
      Document doc = dbf.newDocumentBuilder()
          .parse(new ByteArrayInputStream(resp.body().getBytes(StandardCharsets.UTF_8)));
      NodeList nodes = doc.getElementsByTagName("item");
      String liveCat = switch (langClean) {
        case "mr" -> "ताज्या कृषी बातम्या";
        case "hi" -> "ताज़ा कृषि समाचार";
        default -> "Live Agri News";
      };
      for (int i = 0; i < Math.min(nodes.getLength(), 5); i++) {
        if (!(nodes.item(i) instanceof Element el)) continue;
        String title = tagText(el, "title");
        String link = tagText(el, "link");
        String source = tagText(el, "source");
        if (title.isBlank()) continue;
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", "rss-" + i);
        item.put("category", liveCat);
        item.put("title", title);
        item.put("summary", switch (langClean) {
          case "mr" -> dateLabel + " रोजी प्रकाशित" + (source.isBlank() ? "." : " • " + source + ".");
          case "hi" -> dateLabel + " को प्रकाशित" + (source.isBlank() ? "।" : " • " + source + "।");
          default -> "Published for " + dateLabel + (source.isBlank() ? "" : " via " + source) + ".";
        });
        item.put("source", source.isBlank() ? "Agri News Wire" : source);
        item.put("url", link);
        item.put("publishedDate", dateLabel);
        out.add(item);
      }
    } catch (Exception ignored) {
      // Fall back cleanly to daily rotated bulletins
    }
    return out;
  }

  private static String tagText(Element parent, String tag) {
    NodeList nl = parent.getElementsByTagName(tag);
    if (nl.getLength() == 0 || nl.item(0) == null) return "";
    return nl.item(0).getTextContent() == null ? "" : nl.item(0).getTextContent().trim();
  }

  private List<Map<String, Object>> curatedDailyNewsForDate(
      LocalDate today, String crop, String district, String dateLabel, String langClean) {
    String cropCap = crop.substring(0, 1).toUpperCase(Locale.ROOT) + crop.substring(1);
    String cropMr = switch (crop) {
      case "onion" -> "कांदा";
      case "potato" -> "बटाटा";
      case "sugarcane" -> "ऊस";
      case "soybean" -> "सोयाबीन";
      case "cotton" -> "कापूस";
      case "wheat" -> "गहू";
      case "tomato" -> "टोमॅटो";
      default -> cropCap;
    };
    String cropHi = switch (crop) {
      case "onion" -> "प्याज";
      case "potato" -> "आलू";
      case "sugarcane" -> "गन्ना";
      case "soybean" -> "सोयाबीन";
      case "cotton" -> "कपास";
      case "wheat" -> "गेहूँ";
      case "tomato" -> "टमाटर";
      default -> cropCap;
    };

    String[][] poolEn = {
      {"Mandi & MSP", cropCap + " Arrivals Steady Across " + district + " & Western APMC Mandis Today",
        "Graded lots and low-moisture produce fetched a 10–14% premium in morning auctions on " + dateLabel + ".", "Agmarknet Desk"},
      {"Govt Schemes", "PM-KISAN & Drip Micro-Irrigation Subsidy Window Update for " + dateLabel,
        "Verified 7/12 Satbara farmers can sync Aadhaar e-KYC and apply directly for 55–80% Per Drop More Crop subsidy.", "Krishi Vibhag"},
      {"Weather & Spray", "Calm Morning Wind Window Favoring Foliar & Micronutrient Sprays in " + district,
        "Agronomy bulletin advises completing preventive fungicide and neem oil sprays before 9:30 AM to maximize leaf absorption.", "IMD AgroMet"},
      {"Crop Advisory", "ICAR " + cropCap + " Nutrition & Split Nitrogen Advisory for Current Season",
        "Pairing Soil Health Card NPK doses with bio-slurry improves root uptake and reduces urea leaching by up to 22%.", "ICAR KVK"},
      {"Crop Insurance", "PMFBY Weather & Unseasonal Hail Claim 72-Hour Intimation Reminder",
        "Farmers experiencing localized hail or heavy showers can upload geotagged crop photos inside Insurance Assistant.", "PMFBY Desk"},
      {"Agri-Tech", "Kisan Drone Nano-Urea & Solar Pump Cluster Expansion Announced",
        "FPOs across rural clusters are expanding shared drone spraying and solar micro-grid subsidies this week.", "AgriTech India"},
      {"Soil & Inputs", "Organic Carbon & Bio-Fertilizer Consortium Adoption Rises 18%",
        "Applying PSB + Azotobacter + vermicompost ahead of top-dressing boosts soil microbial resilience and yield quality.", "Soil Health Mission"},
      {"Export & Trade", "Cold-Storage & Shade-Cured Onion / Vegetable Shelf-Life Best Practices",
        "Proper curing and ventilated grading ahead of mandi dispatch cuts post-harvest spoilage losses significantly.", "APEDA / NHRDF"},
      {"Smart Water", "Mulching & Automated Drip Scheduling Cuts Pump Electricity Usage by 35%",
        "Crop-stage ET-based irrigation prevents root hypoxia while conserving groundwater tables during peak sunlight.", "Water Mission"}
    };

    String[][] poolMr = {
      {"बाजारभाव व MSP", "आज " + district + " आणि प्रमुख बाजार समित्यांमध्ये " + cropMr + " आवक व दर स्थिर",
        dateLabel + " रोजी सकाळच्या लिलावात प्रतवारी केलेल्या व कोरड्या मालाला १०–१४% जादा दर मिळाला.", "अॅगमार्कनेट डेस्क"},
      {"सरकारी योजना", "पीएम-किसान व ठिबक सिंचन अनुदान अर्जाची आजची माहिती (" + dateLabel + ")",
        "७/१२ व आधार ई-केवायसी पूर्ण असलेल्या शेतकऱ्यांना सूक्ष्म सिंचनावर ५५–८०% अनुदान थेट मिळू शकते.", "कृषी विभाग"},
      {"हवामान व फवारणी", district + " मध्ये सकाळच्या शांत वाऱ्यात फवारणीसाठी अनुकूल हवामान",
        "कृषी हवामान केंद्रानुसार बुरशीनाशक व निंबोळी अर्काची फवारणी सकाळी ९:३० पूर्वी करणे फायदेशीर ठरेल.", "IMD कृषी हवामान"},
      {"पीक सल्ला", "ICAR तर्फे " + cropMr + " पिकासाठी नत्र व सूक्ष्म अन्नद्रव्य व्यवस्थापन सल्ला",
        "माती आरोग्य पत्रिकेनुसार NPK आणि जीवामृत वापरल्यास मुळांची शोषण क्षमता २२% पर्यंत वाढते.", "ICAR KVK"},
      {"पीक विमा", "PMFBY अवकाळी पाऊस व गारपीट नुकसानीची ७२ तासांत पूर्वसूचना",
        "नुकसान झाल्यास शेतकऱ्यांनी विमा सहाय्यकात तात्काळ फोटो व तक्रार नोंदवावी.", "PMFBY डेस्क"},
      {"कृषी तंत्रज्ञान", "किसान ड्रोन नॅनो-युरिया फवारणी आणि सौर कृषी पंप गट विस्तार",
        "शेतकरी उत्पादक कंपन्यांमार्फत ड्रोन भाडेतत्त्वावर व सौर पंप अनुदान मोहीम सुरू आहे.", "अॅग्रीटेक भारत"},
      {"माती व खते", "सेंद्रिय कर्ब आणि जैविक खतांच्या वापरात १८% वाढ",
        "PSB + अॅझोटोबॅक्टर व गांडूळ खत वापरल्याने जमिनीची सुपीकता व उत्पादन दर्जा सुधारतो.", "मृदा आरोग्य अभियान"},
      {"साठवणूक व निर्यात", cropMr + " व भाजीपाला टिकवणूक क्षमता वाढवण्यासाठी प्रतवारी मार्गदर्शन",
        "योग्य सुकवणी व हवेशीर चाळ पद्धतीमुळे विक्रीपूर्वी होणारे नुकसान मोठ्या प्रमाणात टळते.", "APEDA / NHRDF"},
      {"जल व्यवस्थापन", "आच्छादन व स्वयंचलित ठिबक नियोजनामुळे पंप वीज खर्चात ३५% बचत",
        "पिकाच्या गरजेनुसार पाणी दिल्यास मुळे सडत नाहीत आणि भूजल पातळी टिकून राहते.", "जल संधारण अभियान"}
    };

    String[][] poolHi = {
      {"मंडी व MSP", "आज " + district + " और प्रमुख कृषि मंडियों में " + cropHi + " की आवक व भाव स्थिर",
        dateLabel + " की सुबह की नीलामी में ग्रेड किए हुए व सूखे माल को 10–14% बेहतर भाव मिला।", "एगमार्कनेट डेस्क"},
      {"सरकारी योजनाएँ", "पीएम-किसान व ड्रिप सिंचाई सब्सिडी आवेदन का आज का अपडेट (" + dateLabel + ")",
        "सत्यापित 7/12 व आधार ई-केवाईसी वाले किसान सूक्ष्म सिंचाई पर 55–80% अनुदान का लाभ ले सकते हैं।", "कृषि विभाग"},
      {"मौसम व छिड़काव", district + " में सुबह शांत हवा के बीच छिड़काव के लिए अनुकूल समय",
        "कृषि मौसम सलाह के अनुसार फफूँदनाशी व नीम तेल का छिड़काव सुबह 9:30 से पहले करें।", "IMD एग्रोमेट"},
      {"फसल सलाह", "ICAR द्वारा " + cropHi + " फसल के लिए पोषण व विभाजित नाइट्रोजन सलाह",
        "मृदा स्वास्थ्य कार्ड के अनुसार NPK व जैविक खाद देने से जड़ अवशोषण क्षमता 22% बढ़ती है।", "ICAR KVK"},
      {"फसल बीमा", "PMFBY बेमौसम बारिश व ओलावृष्टि नुकसान की 72 घंटे में सूचना अनिवार्य",
        "नुकसान होने पर किसान बीमा सहायक में तुरंत खेत की फोटो के साथ दावा दर्ज करें।", "PMFBY डेस्क"},
      {"कृषि तकनीक", "किसान ड्रोन नैनो-यूरिया छिड़काव और सोलर पंप क्लस्टर विस्तार",
        "ग्रामीण एफपीओ के माध्यम से साझा ड्रोन छिड़काव व सौर पंप सब्सिडी उपलब्ध कराई जा रही है।", "एग्रीटेक इंडिया"},
      {"मिट्टी व उर्वरक", "जैविक कार्बन व जीवाणु खाद के उपयोग में 18% की बढ़ोतरी",
        "PSB + एजोटोबैक्टर व वर्मीकंपोस्ट के उपयोग से मिट्टी की उर्वरता और गुणवत्ता मजबूत होती है।", "मृदा स्वास्थ्य मिशन"},
      {"भंडारण व निर्यात", cropHi + " व सब्जियों की शेल्फ-लाइफ बढ़ाने हेतु ग्रेडिंग व छाया सुखाई",
        "मंडी भेजने से पहले सही ग्रेडिंग और हवादार भंडारण से फसल खराब होने का नुकसान घटता है।", "APEDA / NHRDF"},
      {"स्मार्ट जल", "मल्चिंग व स्वचालित ड्रिप शेड्यूल से पंप बिजली खर्च में 35% बचत",
        "फसल अवस्था के अनुसार सिंचाई से जड़ गलन रुकती है और भूजल स्तर सुरक्षित रहता है।", "जल मिशन"}
    };

    String[][] pool = switch (langClean) {
      case "mr" -> poolMr;
      case "hi" -> poolHi;
      default -> poolEn;
    };

    int offset = (int) Math.floorMod(today.toEpochDay(), pool.length);
    List<Map<String, Object>> list = new ArrayList<>();
    for (int i = 0; i < 6; i++) {
      String[] row = pool[(offset + i) % pool.length];
      Map<String, Object> item = new LinkedHashMap<>();
      item.put("id", "daily-" + today + "-" + langClean + "-" + i);
      item.put("category", row[0]);
      item.put("title", row[1]);
      item.put("summary", row[2]);
      item.put("source", row[3]);
      item.put("url", "");
      item.put("publishedDate", dateLabel);
      list.add(item);
    }
    return list;
  }

  private Map<String, Object> readCache(String key) {
    try {
      String cached = redis.opsForValue().get(key);
      if (cached == null) return null;
      @SuppressWarnings("unchecked")
      Map<String, Object> value = mapper.readValue(cached, Map.class);
      return value;
    } catch (Exception ex) {
      return null;
    }
  }

  private void writeCache(String key, Map<String, Object> advice) {
    try {
      redis.opsForValue().set(key, mapper.writeValueAsString(advice), Duration.ofHours(12));
    } catch (Exception ignored) {
      // Advisory still works if Redis is down.
    }
  }
}
