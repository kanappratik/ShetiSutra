package com.shetisutra.finance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class FinanceService {
  private static final Logger log = LoggerFactory.getLogger(FinanceService.class);
  private final LedgerRepository ledger;
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;

  public FinanceService(LedgerRepository ledger, KafkaTemplate<String, String> kafka, ObjectMapper mapper) {
    this.ledger = ledger;
    this.kafka = kafka;
    this.mapper = mapper;
  }

  public LedgerEntry add(String kind, String category, double amount, String crop, String note, LocalDate date) {
    if (!"income".equals(kind) && !"expense".equals(kind)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Kind must be income or expense");
    }
    if (amount <= 0) throw new ApiException(HttpStatus.BAD_REQUEST, "Amount must be greater than zero");
    String resolvedCat = autoCategorize(kind, category, note);
    return save(CurrentUser.id(), kind, resolvedCat, amount, crop, note, date == null ? LocalDate.now() : date);
  }

  public List<LedgerEntry> list() {
    return ledger.findByFarmerIdOrderByOccurredOnDesc(CurrentUser.id());
  }

  public void delete(long id) {
    LedgerEntry entry = ledger.findById(id)
        .filter(e -> e.getFarmerId().equals(CurrentUser.id()))
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Transaction not found"));
    ledger.delete(entry);
  }

  public Map<String, Object> summary(double acres) {
    List<LedgerEntry> rows = list();
    double income = 0;
    double expense = 0;
    Map<String, Double> byCategory = new LinkedHashMap<>();
    Map<String, Map<String, Double>> byCrop = new LinkedHashMap<>();
    Map<String, Map<String, Double>> monthly = new TreeMap<>();
    DateTimeFormatter ym = DateTimeFormatter.ofPattern("yyyy-MM");

    for (LedgerEntry entry : rows) {
      boolean isIncome = "income".equals(entry.getKind());
      if (isIncome) income += entry.getAmount();
      else expense += entry.getAmount();

      byCategory.merge(entry.getCategory(), entry.getAmount(), Double::sum);

      String cropKey = (entry.getCrop() == null || entry.getCrop().isBlank()) ? "general" : entry.getCrop().toLowerCase();
      Map<String, Double> cropStats = byCrop.computeIfAbsent(cropKey, k -> new LinkedHashMap<>(Map.of(
          "income", 0.0, "expense", 0.0, "profit", 0.0)));
      cropStats.merge(isIncome ? "income" : "expense", entry.getAmount(), Double::sum);
      cropStats.put("profit", round(cropStats.get("income") - cropStats.get("expense")));

      if (entry.getOccurredOn() != null) {
        String monthKey = entry.getOccurredOn().format(ym);
        Map<String, Double> mStats = monthly.computeIfAbsent(monthKey, k -> new LinkedHashMap<>(Map.of(
            "income", 0.0, "expense", 0.0)));
        mStats.merge(isIncome ? "income" : "expense", entry.getAmount(), Double::sum);
      }
    }

    double area = Math.max(acres, 0.1);
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("hasData", !rows.isEmpty());
    body.put("transactionCount", rows.size());
    body.put("income", round(income));
    body.put("expense", round(expense));
    body.put("profit", round(income - expense));
    body.put("costPerAcre", rows.isEmpty() ? 0.0 : round(expense / area));
    body.put("byCategory", byCategory);
    body.put("byCrop", byCrop);
    body.put("monthlyTrend", monthly);
    return body;
  }

  public void sample() {
    if (ledger.countByFarmerId(CurrentUser.id()) > 0) return;
    long id = CurrentUser.id();
    save(id, "expense", "Seeds", 4000, "onion", "Rabi seed (sample)", LocalDate.now().minusDays(90));
    save(id, "expense", "Fertilizer", 12000, "onion", "Compost and split nitrogen (sample)", LocalDate.now().minusDays(80));
    save(id, "expense", "Labour", 18000, "onion", "Weeding and harvest (sample)", LocalDate.now().minusDays(20));
    save(id, "expense", "Irrigation", 6000, "onion", "Diesel and drip repair (sample)", LocalDate.now().minusDays(40));
    save(id, "income", "Crop sale", 82000, "onion", "20 qtl at Baramati (sample)", LocalDate.now().minusDays(5));
  }

  static String autoCategorize(String kind, String category, String note) {
    if (category != null && !category.isBlank() && !"general".equalsIgnoreCase(category.trim())) {
      return category.trim();
    }
    if ("income".equals(kind)) return "Crop sale";
    String text = ((note == null ? "" : note) + " " + (category == null ? "" : category)).toLowerCase(Locale.ROOT);
    if (text.contains("seed") || text.contains("beej") || text.contains("बियाण")) return "Seeds";
    if (text.contains("urea") || text.contains("dap") || text.contains("npk") || text.contains("compost") || text.contains("fertil") || text.contains("खत")) return "Fertilizer";
    if (text.contains("neem") || text.contains("spray") || text.contains("pesticide") || text.contains("fungicide")) return "Pesticides";
    if (text.contains("drip") || text.contains("irrig") || text.contains("diesel") || text.contains("pump")) return "Irrigation";
    if (text.contains("labour") || text.contains("labor") || text.contains("weed") || text.contains("harvest") || text.contains("मजूर")) return "Labour";
    if (text.contains("tractor") || text.contains("tool") || text.contains("equip") || text.contains("sprayer")) return "Equipment";
    return "General";
  }

  @KafkaListener(topics = "marketplace.order")
  public void onPurchase(String payload) {
    try {
      JsonNode node = mapper.readTree(payload);
      long farmerId = node.path("farmerId").asLong();
      if (farmerId == 0) return;
      save(farmerId, "expense", node.path("category").asText("Input purchase"),
          node.path("amount").asDouble(), node.path("crop").asText(""),
          node.path("note").asText("Marketplace purchase"), LocalDate.now());
    } catch (Exception ex) {
      log.warn("purchase skipped: {}", ex.getMessage());
    }
  }

  private LedgerEntry save(long farmerId, String kind, String category, double amount, String crop, String note, LocalDate date) {
    LedgerEntry entry = new LedgerEntry();
    entry.setFarmerId(farmerId);
    entry.setKind(kind);
    entry.setCategory(category == null || category.isBlank() ? "General" : category);
    entry.setAmount(round(amount));
    entry.setCrop(crop == null ? "" : crop);
    entry.setNote(note);
    entry.setOccurredOn(date);
    LedgerEntry saved = ledger.save(entry);
    try {
      Map<String, Object> event = new LinkedHashMap<>();
      event.put("farmerId", farmerId);
      event.put("kind", kind);
      event.put("amount", saved.getAmount());
      event.put("category", saved.getCategory());
      event.put("crop", saved.getCrop());
      event.put("note", note == null ? "" : note);
      event.put("summary", kind + " " + saved.getCategory() + " ₹" + saved.getAmount());
      kafka.send("finance.recorded", mapper.writeValueAsString(event));
    } catch (Exception ex) {
      log.info("ledger event not published: {}", ex.getMessage());
    }
    return saved;
  }

  private double round(double value) {
    return Math.round(value * 100) / 100.0;
  }
}
