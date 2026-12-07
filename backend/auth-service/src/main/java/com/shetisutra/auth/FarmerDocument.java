package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/**
 * Smart Farmer Document Vault entity stored in PostgreSQL,
 * holding OCR-extracted verified scheme identifiers for 1-click auto-fill across portals.
 */
@Entity
@Table(name = "farmer_documents")
public class FarmerDocument {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long farmerId;

  @Column(nullable = false, length = 100)
  private String docType;

  @Column(nullable = false, length = 180)
  private String fileName;

  @Column(length = 40)
  private String aadhaarMasked;

  @Column(length = 30)
  private String panMasked;

  @Column(length = 60)
  private String surveyOrGatNumber;

  @Column(length = 30)
  private String bankIfsc;

  @Column(length = 40)
  private String bankAccountMasked;

  @Column(length = 60)
  private String landArea;

  @Column(length = 120)
  private String holderName;

  @Column(length = 500)
  private String rawSnippet;

  @Column(columnDefinition = "TEXT")
  private String previewDataUrl;

  private Boolean verifiedByOcr = true;

  @Column(nullable = false)
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getDocType() { return docType; }
  public void setDocType(String docType) { this.docType = docType; }
  public String getFileName() { return fileName; }
  public void setFileName(String fileName) { this.fileName = fileName; }
  public String getAadhaarMasked() { return aadhaarMasked; }
  public void setAadhaarMasked(String aadhaarMasked) { this.aadhaarMasked = aadhaarMasked; }
  public String getPanMasked() { return panMasked; }
  public void setPanMasked(String panMasked) { this.panMasked = panMasked; }
  public String getSurveyOrGatNumber() { return surveyOrGatNumber; }
  public void setSurveyOrGatNumber(String surveyOrGatNumber) { this.surveyOrGatNumber = surveyOrGatNumber; }
  public String getBankIfsc() { return bankIfsc; }
  public void setBankIfsc(String bankIfsc) { this.bankIfsc = bankIfsc; }
  public String getBankAccountMasked() { return bankAccountMasked; }
  public void setBankAccountMasked(String bankAccountMasked) { this.bankAccountMasked = bankAccountMasked; }
  public String getLandArea() { return landArea; }
  public void setLandArea(String landArea) { this.landArea = landArea; }
  public String getHolderName() { return holderName; }
  public void setHolderName(String holderName) { this.holderName = holderName; }
  public String getRawSnippet() { return rawSnippet; }
  public void setRawSnippet(String rawSnippet) { this.rawSnippet = rawSnippet; }
  public String getPreviewDataUrl() { return previewDataUrl; }
  public void setPreviewDataUrl(String previewDataUrl) { this.previewDataUrl = previewDataUrl; }
  public Boolean getVerifiedByOcr() { return verifiedByOcr; }
  public void setVerifiedByOcr(Boolean verifiedByOcr) { this.verifiedByOcr = verifiedByOcr; }
  public Instant getCreatedAt() { return createdAt; }
}
