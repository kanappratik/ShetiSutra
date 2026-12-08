package com.shetisutra.finance;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "inventory_items")
public class InventoryItem {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long farmerId;

  @Column(nullable = false, length = 120)
  private String itemName;

  @Column(nullable = false, length = 32)
  private String category; // Seeds | Fertilizer | Pesticides

  @Column(nullable = false, length = 24)
  private String unit = "kg"; // kg | L | bags | packets

  private double quantityPurchased;
  private double quantityUsed = 0.0;
  private double lowStockThreshold = 5.0;

  private LocalDate expiryDate;

  @Column(length = 120)
  private String vendor;

  @Column(length = 64)
  private String batchNo;

  @Column(length = 48)
  private String cropTag;

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getItemName() { return itemName; }
  public void setItemName(String itemName) { this.itemName = itemName; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
  public String getUnit() { return unit; }
  public void setUnit(String unit) { this.unit = unit; }
  public double getQuantityPurchased() { return quantityPurchased; }
  public void setQuantityPurchased(double quantityPurchased) { this.quantityPurchased = quantityPurchased; }
  public double getQuantityUsed() { return quantityUsed; }
  public void setQuantityUsed(double quantityUsed) { this.quantityUsed = quantityUsed; }
  public double getLowStockThreshold() { return lowStockThreshold; }
  public void setLowStockThreshold(double lowStockThreshold) { this.lowStockThreshold = lowStockThreshold; }
  public LocalDate getExpiryDate() { return expiryDate; }
  public void setExpiryDate(LocalDate expiryDate) { this.expiryDate = expiryDate; }
  public String getVendor() { return vendor; }
  public void setVendor(String vendor) { this.vendor = vendor; }
  public String getBatchNo() { return batchNo; }
  public void setBatchNo(String batchNo) { this.batchNo = batchNo; }
  public String getCropTag() { return cropTag; }
  public void setCropTag(String cropTag) { this.cropTag = cropTag; }
  public Instant getUpdatedAt() { return updatedAt; }
  public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
