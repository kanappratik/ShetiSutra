package com.shetisutra.advisory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "soil_tests")
public class SoilTestRecord {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String crop;
  private Double ph;
  private Double ec;
  private Double organicCarbon;
  private Double nitrogen;
  private Double phosphorus;
  private Double potassium;
  @Column(length = 120)
  private String labName;
  @Column(length = 80)
  private String sampleCode;
  @Column(length = 160)
  private String fileName;
  @Column(columnDefinition = "TEXT")
  private String previewDataUrl;
  private Boolean verifiedByFarmer = false;
  @Column(length = 2000)
  private String recommendationEn;
  @Column(length = 2000)
  private String recommendationHi;
  @Column(length = 2000)
  private String recommendationMr;
  private Instant testedAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public Double getPh() { return ph; }
  public void setPh(Double ph) { this.ph = ph; }
  public Double getEc() { return ec; }
  public void setEc(Double ec) { this.ec = ec; }
  public Double getOrganicCarbon() { return organicCarbon; }
  public void setOrganicCarbon(Double organicCarbon) { this.organicCarbon = organicCarbon; }
  public Double getNitrogen() { return nitrogen; }
  public void setNitrogen(Double nitrogen) { this.nitrogen = nitrogen; }
  public Double getPhosphorus() { return phosphorus; }
  public void setPhosphorus(Double phosphorus) { this.phosphorus = phosphorus; }
  public Double getPotassium() { return potassium; }
  public void setPotassium(Double potassium) { this.potassium = potassium; }
  public String getLabName() { return labName; }
  public void setLabName(String labName) { this.labName = labName; }
  public String getSampleCode() { return sampleCode; }
  public void setSampleCode(String sampleCode) { this.sampleCode = sampleCode; }
  public String getFileName() { return fileName; }
  public void setFileName(String fileName) { this.fileName = fileName; }
  public String getPreviewDataUrl() { return previewDataUrl; }
  public void setPreviewDataUrl(String previewDataUrl) { this.previewDataUrl = previewDataUrl; }
  public Boolean getVerifiedByFarmer() { return verifiedByFarmer; }
  public void setVerifiedByFarmer(Boolean verifiedByFarmer) { this.verifiedByFarmer = verifiedByFarmer; }
  public String getRecommendationEn() { return recommendationEn; }
  public void setRecommendationEn(String recommendationEn) { this.recommendationEn = recommendationEn; }
  public String getRecommendationHi() { return recommendationHi; }
  public void setRecommendationHi(String recommendationHi) { this.recommendationHi = recommendationHi; }
  public String getRecommendationMr() { return recommendationMr; }
  public void setRecommendationMr(String recommendationMr) { this.recommendationMr = recommendationMr; }
  public Instant getTestedAt() { return testedAt; }
}
