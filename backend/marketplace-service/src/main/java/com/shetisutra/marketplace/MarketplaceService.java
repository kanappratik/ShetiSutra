package com.shetisutra.marketplace;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class MarketplaceService {
  private static final Logger log = LoggerFactory.getLogger(MarketplaceService.class);
  private final ProductRepository products;
  private final CropListingRepository listings;
  private final MarketOrderRepository orders;
  private final MandiPriceRepository mandiPrices;
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;
  private final String dataGovApiKey;
  private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

  public MarketplaceService(
      ProductRepository products,
      CropListingRepository listings,
      MarketOrderRepository orders,
      MandiPriceRepository mandiPrices,
      KafkaTemplate<String, String> kafka,
      ObjectMapper mapper,
      @Value("${DATA_GOV_API_KEY:}") String dataGovApiKey) {
    this.products = products;
    this.listings = listings;
    this.orders = orders;
    this.mandiPrices = mandiPrices;
    this.kafka = kafka;
    this.mapper = mapper;
    this.dataGovApiKey = dataGovApiKey == null ? "" : dataGovApiKey.trim();
  }

  public List<Product> products() { return products.findAll(); }

  public List<CropListing> listings() { return listings.findTop50ByOrderByCreatedAtDesc(); }

  public CropListing sell(String crop, double quantity, double price, String district, String note, String seller) {
    CropListing listing = new CropListing();
    listing.setFarmerId(CurrentUser.id());
    listing.setSeller(seller == null || seller.isBlank() ? "Farmer" : seller);
    listing.setCrop(crop);
    listing.setQuantityQuintal(quantity);
    listing.setPricePerQuintal(price);
    listing.setDistrict(district == null ? "Pune" : district);
    listing.setNote(note);
    CropListing saved = listings.save(listing);
    publish("marketplace.listing", Map.of(
        "farmerId", saved.getFarmerId(),
        "crop", saved.getCrop(),
        "summary", saved.getCrop() + " " + saved.getQuantityQuintal() + " qtl"));
    return saved;
  }

  public MarketOrder buy(long productId, int quantity) {
    if (quantity < 1) throw new ApiException(HttpStatus.BAD_REQUEST, "Quantity must be at least 1");
    Product product = products.findById(productId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Product not found"));
    MarketOrder order = new MarketOrder();
    order.setFarmerId(CurrentUser.id());
    order.setProductId(product.getId());
    order.setProductName(product.getName());
    order.setQuantity(quantity);
    order.setAmount(Math.round(product.getPrice() * quantity * 100) / 100.0);
    MarketOrder saved = orders.save(order);
    publish("marketplace.order", Map.of(
        "farmerId", saved.getFarmerId(),
        "kind", "expense",
        "amount", saved.getAmount(),
        "category", "Input purchase",
        "crop", "",
        "note", saved.getProductName() + " x " + saved.getQuantity()));
    return saved;
  }

  public CropListing sample(String seller) {
    if (listings.countByFarmerId(CurrentUser.id()) > 0) {
      return listings.findTop50ByOrderByCreatedAtDesc().stream()
          .filter(row -> row.getFarmerId().equals(CurrentUser.id()))
          .findFirst()
          .orElseThrow();
    }
    return sell("onion", 20, 1800, "Pune", "Rabi onion, sorted", seller);
  }

  public Map<String, Object> mandiIntelligence(String crop, String state) {
    String cropFilter = crop == null || crop.isBlank() ? "all" : crop.trim().toLowerCase();
    List<Map<String, Object>> liveRecords = List.of();
    boolean agmarknetConnected = false;
    String statusMessage;

    if (!dataGovApiKey.isEmpty()) {
      liveRecords = fetchAgmarknet(cropFilter, state);
      agmarknetConnected = !liveRecords.isEmpty();
      statusMessage = agmarknetConnected
          ? "Live AGMARKNET mandi rates loaded."
          : "AGMARKNET API responded with no matching records for this filter.";
    } else {
      statusMessage = "Live AGMARKNET feed requires DATA_GOV_API_KEY in environment. Showing farmer-recorded mandi entries only (no fabricated prices).";
    }

    List<MandiPriceRecord> localRows = "all".equals(cropFilter)
        ? mandiPrices.findTop30ByOrderByPriceDateDescIdDesc()
        : mandiPrices.findTop30ByCropIgnoreCaseOrderByPriceDateDescIdDesc(cropFilter);

    List<Map<String, Object>> combined = new ArrayList<>();
    combined.addAll(liveRecords);
    for (MandiPriceRecord row : localRows) {
      Map<String, Object> m = new LinkedHashMap<>();
      m.put("id", row.getId());
      m.put("crop", row.getCrop());
      m.put("mandi", row.getMandiName());
      m.put("district", row.getDistrict());
      m.put("minPrice", row.getMinPrice());
      m.put("maxPrice", row.getMaxPrice());
      m.put("modalPrice", row.getModalPrice());
      m.put("priceDate", row.getPriceDate().toString());
      m.put("source", "farmer-recorded");
      m.put("note", row.getNote());
      combined.add(m);
    }

    Double minObserved = null;
    Double maxObserved = null;
    Double avgModal = null;
    if (!combined.isEmpty()) {
      double min = Double.MAX_VALUE;
      double max = 0;
      double sum = 0;
      for (Map<String, Object> r : combined) {
        double rMin = ((Number) r.get("minPrice")).doubleValue();
        double rMax = ((Number) r.get("maxPrice")).doubleValue();
        double rMod = ((Number) r.get("modalPrice")).doubleValue();
        min = Math.min(min, rMin);
        max = Math.max(max, rMax);
        sum += rMod;
      }
      minObserved = Math.round(min * 100.0) / 100.0;
      maxObserved = Math.round(max * 100.0) / 100.0;
      avgModal = Math.round((sum / combined.size()) * 100.0) / 100.0;
    }

    Map<String, Object> body = new LinkedHashMap<>();
    body.put("crop", cropFilter);
    body.put("agmarknetConfigured", !dataGovApiKey.isEmpty());
    body.put("agmarknetConnected", agmarknetConnected);
    body.put("integrationRequired", dataGovApiKey.isEmpty());
    body.put("message", statusMessage);
    body.put("lastUpdated", Instant.now().toString());
    body.put("minPrice", minObserved);
    body.put("maxPrice", maxObserved);
    body.put("averagePrice", avgModal);
    body.put("records", combined);
    return body;
  }

  public MandiPriceRecord logMandiPrice(
      String crop, String mandiName, String district,
      double minPrice, double maxPrice, double modalPrice, LocalDate priceDate, String note) {
    if (mandiName == null || mandiName.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Mandi name is required");
    }
    if (modalPrice <= 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Modal price must be positive");
    }
    MandiPriceRecord record = new MandiPriceRecord();
    record.setFarmerId(CurrentUser.id());
    record.setCrop(crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase());
    record.setMandiName(mandiName.trim());
    record.setDistrict(district == null ? "Pune" : district.trim());
    record.setMinPrice(minPrice > 0 ? minPrice : modalPrice);
    record.setMaxPrice(maxPrice >= modalPrice ? maxPrice : modalPrice);
    record.setModalPrice(modalPrice);
    record.setPriceDate(priceDate == null ? LocalDate.now() : priceDate);
    record.setNote(note);
    return mandiPrices.save(record);
  }

  public Map<String, Object> estimateTransport(double distanceKm, double quantityQuintal, double ratePerKmPerTon) {
    double dist = Math.max(0, distanceKm);
    double qty = Math.max(0.5, quantityQuintal);
    double rate = Math.max(5, ratePerKmPerTon);
    double tonnes = qty / 10.0;
    double baseLoading = qty * 25.0; // ₹25/quintal loading-unloading estimate
    double haulage = dist * tonnes * rate;
    double total = Math.round((baseLoading + haulage) * 100.0) / 100.0;
    double perQuintal = Math.round((total / qty) * 100.0) / 100.0;
    return Map.of(
        "distanceKm", dist,
        "quantityQuintal", qty,
        "ratePerKmPerTon", rate,
        "loadingCost", Math.round(baseLoading * 100.0) / 100.0,
        "haulageCost", Math.round(haulage * 100.0) / 100.0,
        "totalEstimatedCost", total,
        "costPerQuintal", perQuintal);
  }

  private List<Map<String, Object>> fetchAgmarknet(String crop, String state) {
    try {
      StringBuilder url = new StringBuilder(
          "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=")
          .append(URLEncoder.encode(dataGovApiKey, StandardCharsets.UTF_8))
          .append("&format=json&limit=20");
      if (!"all".equals(crop)) {
        String commodity = crop.substring(0, 1).toUpperCase() + crop.substring(1);
        url.append("&filters[commodity]=").append(URLEncoder.encode(commodity, StandardCharsets.UTF_8));
      }
      if (state != null && !state.isBlank() && !"all".equalsIgnoreCase(state)) {
        url.append("&filters[state]=").append(URLEncoder.encode(state.trim(), StandardCharsets.UTF_8));
      }
      HttpRequest req = HttpRequest.newBuilder(URI.create(url.toString())).timeout(Duration.ofSeconds(5)).GET().build();
      HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
      if (res.statusCode() != 200) return List.of();
      JsonNode records = mapper.readTree(res.body()).path("records");
      List<Map<String, Object>> out = new ArrayList<>();
      for (JsonNode n : records) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("crop", n.path("commodity").asText(crop).toLowerCase());
        m.put("mandi", n.path("market").asText("Mandi"));
        m.put("district", n.path("district").asText(""));
        m.put("minPrice", n.path("min_price").asDouble(0));
        m.put("maxPrice", n.path("max_price").asDouble(0));
        m.put("modalPrice", n.path("modal_price").asDouble(0));
        m.put("priceDate", n.path("arrival_date").asText(LocalDate.now().toString()));
        m.put("source", "AGMARKNET");
        out.add(m);
      }
      return out;
    } catch (Exception ex) {
      log.info("AGMARKNET unavailable: {}", ex.getMessage());
      return List.of();
    }
  }

  private void publish(String topic, Map<String, ?> event) {
    try {
      kafka.send(topic, mapper.writeValueAsString(event));
    } catch (Exception ex) {
      log.info("{} not published: {}", topic, ex.getMessage());
    }
  }

  @Bean
  CommandLineRunner seedProducts(ProductRepository products) {
    return args -> {
      if (products.count() > 0) return;
      add(products, "Neem oil", "Protection", 450, "1 L", "Labeled botanical spray for sucking pests");
      add(products, "Drip starter kit", "Irrigation", 8500, "1 acre", "Laterals, screen filter, and drippers");
      add(products, "Onion seed", "Seed", 280, "100 g", "Rabi variety, ask for the lot tag");
      add(products, "Vermicompost", "Fertilizer", 700, "50 kg", "Use with a soil test, not instead of one");
      add(products, "Knapsack sprayer", "Tools", 1800, "16 L", "Rinse after every spray");
      add(products, "Sticky traps", "Protection", 350, "pack of 10", "Scout sucking pests before spraying");
    };
  }

  private void add(ProductRepository products, String name, String category, double price, String unit, String detail) {
    Product product = new Product();
    product.setName(name);
    product.setCategory(category);
    product.setPrice(price);
    product.setUnit(unit);
    product.setDetail(detail);
    products.save(product);
  }
}
