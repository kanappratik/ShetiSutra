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
@Table(name = "insurance_claims")
public class InsuranceClaim {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long farmerId;

  private Long policyId;

  @Column(nullable = false, length = 48)
  private String crop;

  @Column(nullable = false, length = 80)
  private String causeOfLoss; // Unseasonal Rain | Hailstorm | Drought | Flood | Pest Outbreak

  private LocalDate incidentDate;
  private double affectedAcres = 1.0;
  private double estimatedLossPct = 40.0;
  private double estimatedClaimInr = 0.0;

  @Column(columnDefinition = "TEXT")
  private String damagePhotosJson;

  @Column(columnDefinition = "TEXT")
  private String checklistJson;

  @Column(length = 80)
  private String applicationRef;

  @Column(nullable = false, length = 40)
  private String claimStatus = "Draft"; // Draft | Intimated (72h) | Survey Pending | Docs Submitted | Approved | Settled

  @Column(length = 600)
  private String notes;

  @Column(nullable = false)
  private Instant updatedAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public Long getPolicyId() { return policyId; }
  public void setPolicyId(Long policyId) { this.policyId = policyId; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getCauseOfLoss() { return causeOfLoss; }
  public void setCauseOfLoss(String causeOfLoss) { this.causeOfLoss = causeOfLoss; }
  public LocalDate getIncidentDate() { return incidentDate; }
  public void setIncidentDate(LocalDate incidentDate) { this.incidentDate = incidentDate; }
  public double getAffectedAcres() { return affectedAcres; }
  public void setAffectedAcres(double affectedAcres) { this.affectedAcres = affectedAcres; }
  public double getEstimatedLossPct() { return estimatedLossPct; }
  public void setEstimatedLossPct(double estimatedLossPct) { this.estimatedLossPct = estimatedLossPct; }
  public double getEstimatedClaimInr() { return estimatedClaimInr; }
  public void setEstimatedClaimInr(double estimatedClaimInr) { this.estimatedClaimInr = estimatedClaimInr; }
  public String getDamagePhotosJson() { return damagePhotosJson; }
  public void setDamagePhotosJson(String damagePhotosJson) { this.damagePhotosJson = damagePhotosJson; }
  public String getChecklistJson() { return checklistJson; }
  public void setChecklistJson(String checklistJson) { this.checklistJson = checklistJson; }
  public String getApplicationRef() { return applicationRef; }
  public void setApplicationRef(String applicationRef) { this.applicationRef = applicationRef; }
  public String getClaimStatus() { return claimStatus; }
  public void setClaimStatus(String claimStatus) { this.claimStatus = claimStatus; }
  public String getNotes() { return notes; }
  public void setNotes(String notes) { this.notes = notes; }
  public Instant getUpdatedAt() { return updatedAt; }
  public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
