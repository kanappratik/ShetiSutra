package com.shetisutra.marketplace;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/marketplace")
public class MarketplaceController {
  private final MarketplaceService market;

  public MarketplaceController(MarketplaceService market) {
    this.market = market;
  }

  @GetMapping("/products")
  public List<Product> products() { return market.products(); }

  @GetMapping("/listings")
  public List<CropListing> listings() { return market.listings(); }

  @PostMapping("/listings")
  public CropListing sell(@RequestBody ListingRequest request) {
    return market.sell(request.crop(), request.quantityQuintal(), request.pricePerQuintal(),
        request.district(), request.note(), request.seller());
  }

  @PostMapping("/orders")
  public MarketOrder buy(@RequestBody OrderRequest request) {
    return market.buy(request.productId(), request.quantity());
  }

  @PostMapping("/sample-listing")
  public CropListing sample(@RequestBody(required = false) Map<String, String> body) {
    String seller = body == null ? "Aarav Patil" : body.getOrDefault("seller", "Aarav Patil");
    return market.sample(seller);
  }

  @GetMapping("/mandi")
  public Map<String, Object> mandi(
      @RequestParam(defaultValue = "all") String crop,
      @RequestParam(defaultValue = "Maharashtra") String state) {
    return market.mandiIntelligence(crop, state);
  }

  @PostMapping("/mandi")
  public MandiPriceRecord logMandi(@RequestBody MandiLogRequest req) {
    return market.logMandiPrice(
        req.crop(), req.mandiName(), req.district(),
        req.minPrice(), req.maxPrice(), req.modalPrice(), req.priceDate(), req.note());
  }

  @GetMapping("/transport-estimate")
  public Map<String, Object> transportEstimate(
      @RequestParam(defaultValue = "25") double distanceKm,
      @RequestParam(defaultValue = "20") double quantityQuintal,
      @RequestParam(defaultValue = "18") double ratePerKmPerTon) {
    return market.estimateTransport(distanceKm, quantityQuintal, ratePerKmPerTon);
  }

  public record ListingRequest(String crop, double quantityQuintal, double pricePerQuintal, String district, String note, String seller) {}
  public record OrderRequest(long productId, int quantity) {}
  public record MandiLogRequest(
      String crop, String mandiName, String district,
      double minPrice, double maxPrice, double modalPrice, LocalDate priceDate, String note) {}
}
