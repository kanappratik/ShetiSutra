package com.shetisutra.schemes;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.L10n;
import java.time.Duration;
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
  private final StringRedisTemplate redis;
  private final ObjectMapper mapper;

  public SchemesService(
      SchemeRepository schemes,
      SavedSchemeRepository saved,
      StringRedisTemplate redis,
      ObjectMapper mapper) {
    this.schemes = schemes;
    this.saved = saved;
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
}
