package com.shetisutra.marketplace;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "mandi_prices")
public class MandiPriceRecord {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String crop;
  private String mandiName;
  private String district;
  private double minPrice;
  private double maxPrice;
  private double modalPrice;
  private LocalDate priceDate = LocalDate.now();
  private String note;
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getMandiName() { return mandiName; }
  public void setMandiName(String mandiName) { this.mandiName = mandiName; }
  public String getDistrict() { return district; }
  public void setDistrict(String district) { this.district = district; }
  public double getMinPrice() { return minPrice; }
  public void setMinPrice(double minPrice) { this.minPrice = minPrice; }
  public double getMaxPrice() { return maxPrice; }
  public void setMaxPrice(double maxPrice) { this.maxPrice = maxPrice; }
  public double getModalPrice() { return modalPrice; }
  public void setModalPrice(double modalPrice) { this.modalPrice = modalPrice; }
  public LocalDate getPriceDate() { return priceDate; }
  public void setPriceDate(LocalDate priceDate) { this.priceDate = priceDate; }
  public String getNote() { return note; }
  public void setNote(String note) { this.note = note; }
  public Instant getCreatedAt() { return createdAt; }
}
