package com.shetisutra.marketplace;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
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

  public record ListingRequest(String crop, double quantityQuintal, double pricePerQuintal, String district, String note, String seller) {}
  public record OrderRequest(long productId, int quantity) {}
}
