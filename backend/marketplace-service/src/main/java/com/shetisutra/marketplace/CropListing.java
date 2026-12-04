package com.shetisutra.marketplace;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class CropListing {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String seller;
  private String crop;
  private double quantityQuintal;
  private double pricePerQuintal;
  private String district;
  private String note;
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getSeller() { return seller; }
  public void setSeller(String seller) { this.seller = seller; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public double getQuantityQuintal() { return quantityQuintal; }
  public void setQuantityQuintal(double quantityQuintal) { this.quantityQuintal = quantityQuintal; }
  public double getPricePerQuintal() { return pricePerQuintal; }
  public void setPricePerQuintal(double pricePerQuintal) { this.pricePerQuintal = pricePerQuintal; }
  public String getDistrict() { return district; }
  public void setDistrict(String district) { this.district = district; }
  public String getNote() { return note; }
  public void setNote(String note) { this.note = note; }
  public Instant getCreatedAt() { return createdAt; }
}
