package com.shetisutra.finance;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

@Entity
public class LedgerEntry {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String kind;
  private String category;
  private double amount;
  private String crop;
  private String note;
  private LocalDate occurredOn = LocalDate.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getKind() { return kind; }
  public void setKind(String kind) { this.kind = kind; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
  public double getAmount() { return amount; }
  public void setAmount(double amount) { this.amount = amount; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getNote() { return note; }
  public void setNote(String note) { this.note = note; }
  public LocalDate getOccurredOn() { return occurredOn; }
  public void setOccurredOn(LocalDate occurredOn) { this.occurredOn = occurredOn; }
}
