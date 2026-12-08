package com.shetisutra.schemes;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.L10n;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class SchemesService {
  private static final String CACHE_KEY = "schemes:catalog:v2";
  private final SchemeRepository schemes;
  private final SavedSchemeRepository saved;
  private final InsurancePolicyRepository policies;
  private final InsuranceClaimRepository claims;
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public SchemesService(
      SchemeRepository schemes,
      SavedSchemeRepository saved,
      InsurancePolicyRepository policies,
      InsuranceClaimRepository claims,
      StringRedisTemplate redis,
      ObjectMapper mapper) {
    this.schemes = schemes;
    this.saved = saved;
    this.policies = policies;
    this.claims = claims;
    this.redis = redis;
    this.mapper = mapper;
  }

  public List<Map<String, Object>> list(String state, String crop, String category, String query) {
    Set<Long> savedIds = savedIdsForFarmer();
    List<Scheme> catalog = loadCatalog();
    List<Map<String, Object>> out = new ArrayList<>();
    for (Scheme scheme : catalog) {
      if (!matchesState(scheme, state)) continue;
      if (!matchesCrop(scheme, crop)) continue;
      if (!matchesCategory(scheme, category)) continue;
      if (!matchesQuery(scheme, query)) continue;
      out.add(toView(scheme, savedIds.contains(scheme.getId())));
    }
    return out;
  }

  public List<Map<String, Object>> savedList() {
    Set<Long> savedIds = savedIdsForFarmer();
    if (savedIds.isEmpty()) return List.of();
    List<Map<String, Object>> out = new ArrayList<>();
    for (Scheme scheme : loadCatalog()) {
      if (savedIds.contains(scheme.getId())) {
        out.add(toView(scheme, true));
      }
    }
    return out;
  }

  public List<Map<String, Object>> deadlineAlerts() {
    LocalDate today = LocalDate.now();
    List<Map<String, Object>> alerts = new ArrayList<>();
    for (Scheme scheme : loadCatalog()) {
      if (scheme.getDeadline() != null && !scheme.getDeadline().isBefore(today)) {
        long daysLeft = ChronoUnit.DAYS.between(today, scheme.getDeadline());
        if (daysLeft <= 60) {
          Map<String, Object> row = new LinkedHashMap<>();
          row.put("schemeId", scheme.getId());
          row.put("code", scheme.getCode());
          row.put("title", L10n.of(scheme.getTitleEn(), scheme.getTitleHi(), scheme.getTitleMr()));
          row.put("deadline", scheme.getDeadline().toString());
          row.put("daysLeft", daysLeft);
          row.put("note", L10n.of(
              scheme.getDeadlineNoteEn(), scheme.getDeadlineNoteHi(), scheme.getDeadlineNoteMr()));
          row.put("link", scheme.getLink());
          alerts.add(row);
        }
      }
    }
    return alerts;
  }

  public Map<String, Object> save(long schemeId) {
    Scheme scheme = schemes.findById(schemeId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Scheme not found"));
    long farmerId = CurrentUser.id();
    if (saved.findByFarmerIdAndSchemeId(farmerId, scheme.getId()).isEmpty()) {
      SavedScheme entry = new SavedScheme();
      entry.setFarmerId(farmerId);
      entry.setSchemeId(scheme.getId());
      saved.save(entry);
    }
    return Map.of("schemeId", scheme.getId(), "saved", true);
  }

  public Map<String, Object> unsave(long schemeId) {
    long farmerId = CurrentUser.id();
    saved.findByFarmerIdAndSchemeId(farmerId, schemeId).ifPresent(saved::delete);
    return Map.of("schemeId", schemeId, "saved", false);
  }

  private Set<Long> savedIdsForFarmer() {
    return saved.findByFarmerId(CurrentUser.id()).stream()
        .map(SavedScheme::getSchemeId)
        .collect(Collectors.toSet());
  }

  private List<Scheme> loadCatalog() {
    try {
      String json = redis.opsForValue().get(CACHE_KEY);
      if (json != null && !json.isBlank()) {
        return mapper.readValue(json, new TypeReference<List<Scheme>>() {});
      }
    } catch (Exception ignored) {
      // Fall back to DB when Redis is unavailable.
    }
    List<Scheme> rows = schemes.findAll();
    try {
      redis.opsForValue().set(CACHE_KEY, mapper.writeValueAsString(rows), Duration.ofHours(6));
    } catch (Exception ignored) {
      // Non-fatal if Redis is unavailable.
    }
    return rows;
  }

  static boolean matchesState(Scheme scheme, String state) {
    if (state == null || state.isBlank() || "all".equalsIgnoreCase(state)) return true;
    String s = scheme.getState() == null ? "All" : scheme.getState();
    return "All".equalsIgnoreCase(s) || s.equalsIgnoreCase(state.trim());
  }

  static boolean matchesCrop(Scheme scheme, String crop) {
    if (crop == null || crop.isBlank() || "all".equalsIgnoreCase(crop)) return true;
    String c = scheme.getCrops() == null ? "all" : scheme.getCrops().toLowerCase(Locale.ROOT);
    return c.contains("all") || c.contains(crop.trim().toLowerCase(Locale.ROOT));
  }

  static boolean matchesCategory(Scheme scheme, String category) {
    if (category == null || category.isBlank() || "all".equalsIgnoreCase(category)) return true;
    return category.trim().equalsIgnoreCase(scheme.getCategory());
  }

  static boolean matchesQuery(Scheme scheme, String query) {
    if (query == null || query.isBlank()) return true;
    String q = query.trim().toLowerCase(Locale.ROOT);
    return contains(scheme.getCode(), q)
        || contains(scheme.getTitleEn(), q)
        || contains(scheme.getTitleHi(), q)
        || contains(scheme.getTitleMr(), q)
        || contains(scheme.getSummaryEn(), q)
        || contains(scheme.getSummaryHi(), q)
        || contains(scheme.getSummaryMr(), q)
        || contains(scheme.getCrops(), q)
        || contains(scheme.getCategory(), q);
  }

  private static boolean contains(String haystack, String needle) {
    return haystack != null && haystack.toLowerCase(Locale.ROOT).contains(needle);
  }

  static Map<String, Object> toView(Scheme scheme, boolean isSaved) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("id", scheme.getId());
    body.put("code", scheme.getCode());
    body.put("title", L10n.of(scheme.getTitleEn(), scheme.getTitleHi(), scheme.getTitleMr()));
    body.put("summary", L10n.of(scheme.getSummaryEn(), scheme.getSummaryHi(), scheme.getSummaryMr()));
    body.put("eligibility", L10n.of(scheme.getEligibilityEn(), scheme.getEligibilityHi(), scheme.getEligibilityMr()));
    body.put("documents", L10n.of(scheme.getDocumentsEn(), scheme.getDocumentsHi(), scheme.getDocumentsMr()));
    body.put("instructions", L10n.of(scheme.getInstructionsEn(), scheme.getInstructionsHi(), scheme.getInstructionsMr()));
    body.put("deadline", scheme.getDeadline() == null ? null : scheme.getDeadline().toString());
    body.put("deadlineNote", L10n.of(scheme.getDeadlineNoteEn(), scheme.getDeadlineNoteHi(), scheme.getDeadlineNoteMr()));
    body.put("link", scheme.getLink());
    body.put("state", scheme.getState());
    body.put("crops", scheme.getCrops());
    body.put("category", scheme.getCategory());
    body.put("saved", isSaved);
    return body;
  }

  // ---- Crop Insurance & Claim Assistant (PMFBY / Govt Policy) ----

  public List<Map<String, Object>> listInsurancePolicies() {
    return policies.findByFarmerIdOrderByCreatedAtDesc(CurrentUser.id()).stream()
        .map(SchemesService::policyView)
        .toList();
  }

  public Map<String, Object> createInsurancePolicy(SchemesController.PolicyRequest req) {
    if (req.policyNumber() == null || req.policyNumber().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Policy number is required.");
    }
    InsurancePolicy p = new InsurancePolicy();
    p.setFarmerId(CurrentUser.id());
    p.setSchemeName(req.schemeName() == null || req.schemeName().isBlank() ? "PMFBY (Pradhan Mantri Fasal Bima Yojana)" : req.schemeName().trim());
    p.setInsurerName(req.insurerName() == null || req.insurerName().isBlank() ? "Agriculture Insurance Company (AIC)" : req.insurerName().trim());
    p.setPolicyNumber(req.policyNumber().trim());
    p.setCrop(req.crop() == null || req.crop().isBlank() ? "onion" : req.crop().trim().toLowerCase());
    p.setSeason(req.season() == null || req.season().isBlank() ? "Kharif" : req.season().trim());
    p.setAcresInsured(req.acresInsured() == null || req.acresInsured() <= 0 ? 2.0 : req.acresInsured());
    p.setSumInsuredInr(req.sumInsuredInr() == null || req.sumInsuredInr() <= 0 ? 45000.0 : req.sumInsuredInr());
    p.setPremiumPaidInr(req.premiumPaidInr() == null || req.premiumPaidInr() < 0 ? 900.0 : req.premiumPaidInr());
    p.setValidFrom(req.validFrom());
    p.setValidTo(req.validTo());
    p.setStatus(req.status() == null || req.status().isBlank() ? "Active" : req.status().trim());
    return policyView(policies.save(p));
  }

  public Map<String, Object> deleteInsurancePolicy(long id) {
    InsurancePolicy p = policies.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Insurance policy not found"));
    policies.delete(p);
    return Map.of("deleted", true, "id", id);
  }

  public List<Map<String, Object>> listInsuranceClaims() {
    return claims.findByFarmerIdOrderByUpdatedAtDesc(CurrentUser.id()).stream()
        .map(this::claimView)
        .toList();
  }

  public Map<String, Object> createInsuranceClaim(SchemesController.ClaimRequest req) {
    long uid = CurrentUser.id();
    InsurancePolicy linkedPolicy = req.policyId() != null
        ? policies.findByIdAndFarmerId(req.policyId(), uid).orElse(null)
        : null;

    double insuredAcres = linkedPolicy != null ? Math.max(0.1, linkedPolicy.getAcresInsured()) : 2.0;
    double sumInsured = linkedPolicy != null ? linkedPolicy.getSumInsuredInr() : 45000.0;
    double affAcres = Math.min(insuredAcres, Math.max(0.1, req.affectedAcres() == null ? 1.0 : req.affectedAcres()));
    double lossPct = Math.min(100.0, Math.max(5.0, req.estimatedLossPct() == null ? 40.0 : req.estimatedLossPct()));
    double estPayout = Math.round(sumInsured * (affAcres / insuredAcres) * (lossPct / 100.0));

    InsuranceClaim c = new InsuranceClaim();
    c.setFarmerId(uid);
    c.setPolicyId(linkedPolicy != null ? linkedPolicy.getId() : req.policyId());
    c.setCrop(req.crop() != null && !req.crop().isBlank()
        ? req.crop().trim().toLowerCase()
        : (linkedPolicy != null ? linkedPolicy.getCrop() : "onion"));
    c.setCauseOfLoss(req.causeOfLoss() == null || req.causeOfLoss().isBlank() ? "Unseasonal Rain" : req.causeOfLoss().trim());
    c.setIncidentDate(req.incidentDate() != null ? req.incidentDate() : LocalDate.now());
    c.setAffectedAcres(affAcres);
    c.setEstimatedLossPct(lossPct);
    c.setEstimatedClaimInr(estPayout);
    c.setApplicationRef(req.applicationRef() != null ? req.applicationRef().trim() : null);
    c.setClaimStatus(req.claimStatus() == null || req.claimStatus().isBlank() ? "Intimated (72h)" : req.claimStatus().trim());
    c.setNotes(req.notes());
    c.setDamagePhotosJson(serializeSafePhotos(req.damagePhotos()));
    c.setChecklistJson(serializeChecklist(req.checklist() != null && !req.checklist().isEmpty()
        ? req.checklist()
        : defaultChecklistMap()));
    c.setUpdatedAt(Instant.now());
    return claimView(claims.save(c));
  }

  public Map<String, Object> updateInsuranceClaim(long id, SchemesController.ClaimRequest req) {
    InsuranceClaim c = claims.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Insurance claim not found"));
    if (req.claimStatus() != null && !req.claimStatus().isBlank()) c.setClaimStatus(req.claimStatus().trim());
    if (req.applicationRef() != null) c.setApplicationRef(req.applicationRef().trim());
    if (req.notes() != null) c.setNotes(req.notes());
    if (req.affectedAcres() != null && req.affectedAcres() > 0) c.setAffectedAcres(req.affectedAcres());
    if (req.estimatedLossPct() != null && req.estimatedLossPct() > 0) c.setEstimatedLossPct(Math.min(100.0, req.estimatedLossPct()));
    if (req.damagePhotos() != null) c.setDamagePhotosJson(serializeSafePhotos(req.damagePhotos()));
    if (req.checklist() != null) c.setChecklistJson(serializeChecklist(req.checklist()));
    c.setUpdatedAt(Instant.now());
    return claimView(claims.save(c));
  }

  public Map<String, Object> deleteInsuranceClaim(long id) {
    InsuranceClaim c = claims.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Insurance claim not found"));
    claims.delete(c);
    return Map.of("deleted", true, "id", id);
  }

  private static Map<String, Boolean> defaultChecklistMap() {
    Map<String, Boolean> m = new LinkedHashMap<>();
    m.put("72-Hour Crop Loss Intimation (PMFBY / Helpline 14447)", true);
    m.put("7/12 Land Extract (Satbara) / Tenant Agreement", false);
    m.put("Insurance Policy Receipt / Proposal Copy", true);
    m.put("Aadhaar Card & Bank Passbook (DBT Linked)", false);
    m.put("Damage Field Photographs (Timestamped)", false);
    m.put("Sowing / Crop Cut Certificate (Patwari / Talathi)", false);
    return m;
  }

  private String serializeSafePhotos(List<String> photos) {
    if (photos == null || photos.isEmpty()) return "[]";
    List<String> valid = new ArrayList<>();
    for (String p : photos) {
      if (p != null && p.startsWith("data:image/") && p.length() <= 350_000 && valid.size() < 4) {
        valid.add(p);
      }
    }
    try {
      return mapper.writeValueAsString(valid);
    } catch (Exception e) {
      return "[]";
    }
  }

  private String serializeChecklist(Map<String, Boolean> list) {
    try {
      return mapper.writeValueAsString(list);
    } catch (Exception e) {
      return "{}";
    }
  }

  private static Map<String, Object> policyView(InsurancePolicy p) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", p.getId());
    m.put("schemeName", p.getSchemeName());
    m.put("insurerName", p.getInsurerName());
    m.put("policyNumber", p.getPolicyNumber());
    m.put("crop", p.getCrop());
    m.put("season", p.getSeason());
    m.put("acresInsured", p.getAcresInsured());
    m.put("sumInsuredInr", p.getSumInsuredInr());
    m.put("premiumPaidInr", p.getPremiumPaidInr());
    m.put("validFrom", p.getValidFrom() == null ? null : p.getValidFrom().toString());
    m.put("validTo", p.getValidTo() == null ? null : p.getValidTo().toString());
    m.put("status", p.getStatus());
    return m;
  }

  private Map<String, Object> claimView(InsuranceClaim c) {
    List<String> photos = List.of();
    Map<String, Boolean> checklist = defaultChecklistMap();
    try {
      if (c.getDamagePhotosJson() != null) {
        photos = mapper.readValue(c.getDamagePhotosJson(), new TypeReference<List<String>>() {});
      }
      if (c.getChecklistJson() != null && !c.getChecklistJson().isBlank()) {
        checklist = mapper.readValue(c.getChecklistJson(), new TypeReference<LinkedHashMap<String, Boolean>>() {});
      }
    } catch (Exception ignored) {
    }
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", c.getId());
    m.put("policyId", c.getPolicyId());
    m.put("crop", c.getCrop());
    m.put("causeOfLoss", c.getCauseOfLoss());
    m.put("incidentDate", c.getIncidentDate() == null ? null : c.getIncidentDate().toString());
    m.put("affectedAcres", c.getAffectedAcres());
    m.put("estimatedLossPct", c.getEstimatedLossPct());
    m.put("estimatedClaimInr", c.getEstimatedClaimInr());
    m.put("damagePhotos", photos);
    m.put("checklist", checklist);
    m.put("applicationRef", c.getApplicationRef());
    m.put("claimStatus", c.getClaimStatus());
    m.put("notes", c.getNotes());
    m.put("updatedAt", c.getUpdatedAt().toString());
    return m;
  }
}
