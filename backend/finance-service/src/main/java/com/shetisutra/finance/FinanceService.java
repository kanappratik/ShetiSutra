package com.shetisutra.finance;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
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
  private final InventoryRepository inventory;
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;

  public FinanceService(
      LedgerRepository ledger,
      InventoryRepository inventory,
      KafkaTemplate<String, String> kafka,
      ObjectMapper mapper) {
    this.ledger = ledger;
    this.inventory = inventory;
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

  // ---- Smart Inventory Management ----

  public Map<String, Object> listInventory() {
    long uid = CurrentUser.id();
    List<InventoryItem> rows = inventory.findByFarmerIdOrderByUpdatedAtDesc(uid);
    LocalDate today = LocalDate.now();
    int lowStockCount = 0;
    int expiringSoonCount = 0;
    int expiredCount = 0;
    List<Map<String, Object>> views = new ArrayList<>();
    List<Map<String, Object>> alertItems = new ArrayList<>();

    for (InventoryItem item : rows) {
      Map<String, Object> v = inventoryView(item, today);
      views.add(v);
      boolean low = "LOW_STOCK".equals(v.get("stockStatus"));
      String expStatus = String.valueOf(v.get("expiryStatus"));
      if (low) lowStockCount++;
      if ("EXPIRED".equals(expStatus)) expiredCount++;
      else if ("EXPIRING_SOON".equals(expStatus)) expiringSoonCount++;
      if (low || "EXPIRED".equals(expStatus) || "EXPIRING_SOON".equals(expStatus)) {
        alertItems.add(v);
      }
    }

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("items", views);
    out.put("alerts", Map.of(
        "lowStockCount", lowStockCount,
        "expiringSoonCount", expiringSoonCount,
        "expiredCount", expiredCount,
        "alertItems", alertItems));
    return out;
  }

  public Map<String, Object> addInventoryItem(FinanceController.InventoryRequest req) {
    if (req.itemName() == null || req.itemName().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Item name is required.");
    }
    if (req.quantityPurchased() == null || req.quantityPurchased() <= 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Purchased quantity must be greater than zero.");
    }
    InventoryItem item = new InventoryItem();
    item.setFarmerId(CurrentUser.id());
    item.setItemName(req.itemName().trim());
    item.setCategory(normalizeInvCategory(req.category()));
    item.setUnit(req.unit() == null || req.unit().isBlank() ? "kg" : req.unit().trim());
    item.setQuantityPurchased(round(req.quantityPurchased()));
    item.setQuantityUsed(round(req.quantityUsed() == null ? 0.0 : Math.max(0.0, req.quantityUsed())));
    item.setLowStockThreshold(round(req.lowStockThreshold() == null ? 5.0 : Math.max(0.5, req.lowStockThreshold())));
    item.setExpiryDate(req.expiryDate());
    item.setVendor(req.vendor() == null || req.vendor().isBlank() ? null : req.vendor().trim());
    item.setBatchNo(req.batchNo() == null || req.batchNo().isBlank() ? null : req.batchNo().trim());
    item.setCropTag(req.cropTag() == null || req.cropTag().isBlank() ? null : req.cropTag().trim().toLowerCase());
    item.setUpdatedAt(Instant.now());
    InventoryItem saved = inventory.save(item);

    // Automate Expense ledger logging when totalCost is supplied
    if (req.totalCost() != null && req.totalCost() > 0) {
      save(CurrentUser.id(), "expense", item.getCategory(), req.totalCost(),
          item.getCropTag() == null ? "general" : item.getCropTag(),
          "Inventory: " + item.getItemName() + " (" + item.getQuantityPurchased() + " " + item.getUnit() + ")",
          LocalDate.now());
    }
    return inventoryView(saved, LocalDate.now());
  }

  public Map<String, Object> updateInventoryItem(long id, FinanceController.InventoryRequest req) {
    InventoryItem item = inventory.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    if (req.itemName() != null && !req.itemName().isBlank()) item.setItemName(req.itemName().trim());
    if (req.category() != null && !req.category().isBlank()) item.setCategory(normalizeInvCategory(req.category()));
    if (req.unit() != null && !req.unit().isBlank()) item.setUnit(req.unit().trim());
    if (req.quantityPurchased() != null && req.quantityPurchased() >= 0) item.setQuantityPurchased(round(req.quantityPurchased()));
    if (req.quantityUsed() != null && req.quantityUsed() >= 0) item.setQuantityUsed(round(req.quantityUsed()));
    if (req.lowStockThreshold() != null && req.lowStockThreshold() >= 0) item.setLowStockThreshold(round(req.lowStockThreshold()));
    if (req.expiryDate() != null) item.setExpiryDate(req.expiryDate());
    if (req.cropTag() != null) item.setCropTag(req.cropTag().trim().toLowerCase());
    item.setUpdatedAt(Instant.now());
    return inventoryView(inventory.save(item), LocalDate.now());
  }

  public Map<String, Object> consumeInventory(long id, double amount) {
    if (amount <= 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Consumed quantity must be positive.");
    }
    InventoryItem item = inventory.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    double nextUsed = Math.min(item.getQuantityPurchased(), item.getQuantityUsed() + amount);
    item.setQuantityUsed(round(nextUsed));
    item.setUpdatedAt(Instant.now());
    return inventoryView(inventory.save(item), LocalDate.now());
  }

  public void deleteInventoryItem(long id) {
    InventoryItem item = inventory.findByIdAndFarmerId(id, CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Inventory item not found"));
    inventory.delete(item);
  }

  public Map<String, Object> estimateUpcomingCropMaterials(String crop, double acres) {
    String c = (crop == null || crop.isBlank()) ? "onion" : crop.trim().toLowerCase(Locale.ROOT);
    double area = Math.max(0.25, acres);
    double seedPerAc = switch (c) {
      case "potato" -> 650.0;
      case "sugarcane" -> 2800.0;
      case "soybean" -> 26.0;
      case "cotton" -> 1.0;
      case "wheat" -> 42.0;
      case "tomato" -> 0.1;
      default -> 3.5;
    };
    double ureaKgPerAc = "sugarcane".equals(c) ? 200.0 : "soybean".equals(c) ? 20.0 : 90.0;
    double dapKgPerAc = "sugarcane".equals(c) ? 100.0 : 60.0;
    double mopKgPerAc = "sugarcane".equals(c) ? 80.0 : 45.0;
    double pesticideLitersPerAc = 1.5;

    List<InventoryItem> stock = inventory.findByFarmerIdOrderByUpdatedAtDesc(CurrentUser.id());
    double onHandSeed = sumMatchingStock(stock, "Seeds", c);
    double onHandFert = sumMatchingStock(stock, "Fertilizer", null);
    double onHandPest = sumMatchingStock(stock, "Pesticides", null);

    double reqSeed = round(seedPerAc * area);
    double reqFertKg = round((ureaKgPerAc + dapKgPerAc + mopKgPerAc) * area);
    double reqPest = round(pesticideLitersPerAc * area);

    List<Map<String, Object>> breakdown = List.of(
        materialRow("Certified Seed (" + c.toUpperCase() + ")", "Seeds", reqSeed, onHandSeed, "kg"),
        materialRow("NPK Fertilizers (Urea + DAP + MOP)", "Fertilizer", reqFertKg, onHandFert, "kg"),
        materialRow("Crop Protection / Bio-Spray", "Pesticides", reqPest, onHandPest, "L")
    );

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("crop", c);
    out.put("acres", area);
    out.put("ureaKg", round(ureaKgPerAc * area));
    out.put("dapKg", round(dapKgPerAc * area));
    out.put("mopKg", round(mopKgPerAc * area));
    out.put("materials", breakdown);
    return out;
  }

  private Map<String, Object> materialRow(String label, String category, double required, double onHand, String unit) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("material", label);
    m.put("category", category);
    m.put("unit", unit);
    m.put("required", required);
    m.put("inStock", round(onHand));
    m.put("toBuy", round(Math.max(0.0, required - onHand)));
    return m;
  }

  private double sumMatchingStock(List<InventoryItem> items, String category, String cropFilter) {
    double total = 0.0;
    for (InventoryItem i : items) {
      if (!category.equalsIgnoreCase(i.getCategory())) continue;
      if (cropFilter != null && i.getCropTag() != null && !i.getCropTag().isBlank()
          && !cropFilter.equalsIgnoreCase(i.getCropTag())) {
        continue;
      }
      double rem = Math.max(0.0, i.getQuantityPurchased() - i.getQuantityUsed());
      if ("bags".equalsIgnoreCase(i.getUnit())) rem *= 50.0;
      total += rem;
    }
    return total;
  }

  private String normalizeInvCategory(String raw) {
    if (raw == null) return "Seeds";
    String s = raw.trim().toLowerCase(Locale.ROOT);
    if (s.contains("fert") || s.contains("urea") || s.contains("dap") || s.contains("npk")) return "Fertilizer";
    if (s.contains("pest") || s.contains("spray") || s.contains("fung") || s.contains("neem")) return "Pesticides";
    return "Seeds";
  }

  private Map<String, Object> inventoryView(InventoryItem item, LocalDate today) {
    double remaining = round(Math.max(0.0, item.getQuantityPurchased() - item.getQuantityUsed()));
    String stockStatus = remaining <= item.getLowStockThreshold() ? "LOW_STOCK" : "OK";
    String expiryStatus = "VALID";
    Long daysToExpiry = null;
    if (item.getExpiryDate() != null) {
      daysToExpiry = ChronoUnit.DAYS.between(today, item.getExpiryDate());
      if (daysToExpiry < 0) expiryStatus = "EXPIRED";
      else if (daysToExpiry <= 30) expiryStatus = "EXPIRING_SOON";
    }
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", item.getId());
    m.put("itemName", item.getItemName());
    m.put("category", item.getCategory());
    m.put("unit", item.getUnit());
    m.put("quantityPurchased", item.getQuantityPurchased());
    m.put("quantityUsed", item.getQuantityUsed());
    m.put("remainingQuantity", remaining);
    m.put("lowStockThreshold", item.getLowStockThreshold());
    m.put("stockStatus", stockStatus);
    m.put("expiryDate", item.getExpiryDate() == null ? null : item.getExpiryDate().toString());
    m.put("daysToExpiry", daysToExpiry);
    m.put("expiryStatus", expiryStatus);
    m.put("vendor", item.getVendor());
    m.put("batchNo", item.getBatchNo());
    m.put("cropTag", item.getCropTag());
    m.put("updatedAt", item.getUpdatedAt().toString());
    return m;
  }
}
