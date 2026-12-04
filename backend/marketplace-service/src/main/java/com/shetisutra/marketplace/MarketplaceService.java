package com.shetisutra.marketplace;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;

  public MarketplaceService(ProductRepository products, CropListingRepository listings, MarketOrderRepository orders,
      KafkaTemplate<String, String> kafka, ObjectMapper mapper) {
    this.products = products;
    this.listings = listings;
    this.orders = orders;
    this.kafka = kafka;
    this.mapper = mapper;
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
