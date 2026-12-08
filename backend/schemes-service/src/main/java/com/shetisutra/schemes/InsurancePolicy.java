package com.shetisutra.schemes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "insurance_policies")
public class InsurancePolicy {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long farmerId;

  @Column(nullable = false, length = 120)
  private String schemeName = "PMFBY";

  @Column(length = 120)
  private String insurerName;

  @Column(nullable = false, length = 80)
  private String policyNumber;

  @Column(nullable = false, length = 48)
  private String crop;

  @Column(length = 32)
  private String season = "Kharif";

  private double acresInsured = 2.0;
  private double sumInsuredInr = 40000;
  private double premiumPaidInr = 800;

  private LocalDate validFrom;
  private LocalDate validTo;

  @Column(length = 32)
  private String status = "Active";

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getSchemeName() { return schemeName; }
  public void setSchemeName(String schemeName) { this.schemeName = schemeName; }
  public String getInsurerName() { return insurerName; }
  public void setInsurerName(String insurerName) { this.insurerName = insurerName; }
  public String getPolicyNumber() { return policyNumber; }
  public void setPolicyNumber(String policyNumber) { this.policyNumber = policyNumber; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getSeason() { return season; }
  public void setSeason(String season) { this.season = season; }
  public double getAcresInsured() { return acresInsured; }
  public void setAcresInsured(double acresInsured) { this.acresInsured = acresInsured; }
  public double getSumInsuredInr() { return sumInsuredInr; }
  public void setSumInsuredInr(double sumInsuredInr) { this.sumInsuredInr = sumInsuredInr; }
  public double getPremiumPaidInr() { return premiumPaidInr; }
  public void setPremiumPaidInr(double premiumPaidInr) { this.premiumPaidInr = premiumPaidInr; }
  public LocalDate getValidFrom() { return validFrom; }
  public void setValidFrom(LocalDate validFrom) { this.validFrom = validFrom; }
  public LocalDate getValidTo() { return validTo; }
  public void setValidTo(LocalDate validTo) { this.validTo = validTo; }
  public String getStatus() { return status; }
  public void setStatus(String status) { this.status = status; }
  public Instant getCreatedAt() { return createdAt; }
  public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
