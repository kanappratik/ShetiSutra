package com.shetisutra.irrigation;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "irrigation_logs")
public class IrrigationLog {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String crop;
  private String method;
  private double litersApplied;
  private double litersSaved;
  private boolean skippedDueToRain;
  private String note;
  private LocalDate irrigatedOn = LocalDate.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getMethod() { return method; }
  public void setMethod(String method) { this.method = method; }
  public double getLitersApplied() { return litersApplied; }
  public void setLitersApplied(double litersApplied) { this.litersApplied = litersApplied; }
  public double getLitersSaved() { return litersSaved; }
  public void setLitersSaved(double litersSaved) { this.litersSaved = litersSaved; }
  public boolean isSkippedDueToRain() { return skippedDueToRain; }
  public void setSkippedDueToRain(boolean skippedDueToRain) { this.skippedDueToRain = skippedDueToRain; }
  public String getNote() { return note; }
  public void setNote(String note) { this.note = note; }
  public LocalDate getIrrigatedOn() { return irrigatedOn; }
  public void setIrrigatedOn(LocalDate irrigatedOn) { this.irrigatedOn = irrigatedOn; }
}
