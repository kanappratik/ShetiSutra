package com.shetisutra.finance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
    return save(CurrentUser.id(), kind, category, amount, crop, note, date == null ? LocalDate.now() : date);
  }

  public List<LedgerEntry> list() {
    return ledger.findByFarmerIdOrderByOccurredOnDesc(CurrentUser.id());
  }

  public Map<String, Object> summary() {
    double income = 0;
    double expense = 0;
    Map<String, Double> byCategory = new LinkedHashMap<>();
    for (LedgerEntry entry : list()) {
      if ("income".equals(entry.getKind())) income += entry.getAmount();
      else expense += entry.getAmount();
      byCategory.merge(entry.getCategory(), entry.getAmount(), Double::sum);
    }
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("income", round(income));
    body.put("expense", round(expense));
    body.put("profit", round(income - expense));
    body.put("byCategory", byCategory);
    return body;
  }

  public void sample() {
    if (ledger.countByFarmerId(CurrentUser.id()) > 0) return;
    long id = CurrentUser.id();
    save(id, "expense", "Seed", 4000, "onion", "Rabi seed", LocalDate.now().minusDays(90));
    save(id, "expense", "Fertilizer", 12000, "onion", "Compost and split nitrogen", LocalDate.now().minusDays(80));
    save(id, "expense", "Labour", 18000, "onion", "Weeding and harvest", LocalDate.now().minusDays(20));
    save(id, "expense", "Irrigation", 6000, "onion", "Diesel and drip repair", LocalDate.now().minusDays(40));
    save(id, "income", "Crop sale", 82000, "onion", "20 qtl at Baramati", LocalDate.now().minusDays(5));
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
