package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "farmers")
public class Farmer {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private String name;

  @Column(nullable = false, unique = true, length = 15)
  private String phone;

  @Column(length = 120)
  private String email;

  @Column(nullable = false)
  private String passwordHash;

  private Boolean notifySms = true;
  private Boolean notifyEmail = true;

  @Column(nullable = false, length = 8)
  private String language = "mr";

  private String state = "Maharashtra";
  private String district;
  private String village;
  private Double latitude = 18.15;
  private Double longitude = 74.58;
  private Double farmAreaAcres = 2.0;
  private String primaryCrop = "onion";
  private String soilType = "loam";
  private String irrigationMethod = "drip";
  private String waterSource = "borewell";
  private String plantingMethod = "transplanting";
  private String cropVariety;
  private LocalDate sowingDate;
  private String activeCrops = "onion";

  @Column(length = 4000)
  private String boundaryGeoJson;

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

  private Boolean dataVerified = false;
  private Instant verifiedAt;

  @Column(length = 120)
  private String verifiedBy;

  @Column(length = 240)
  private String verificationNote;

  public Long getId() { return id; }
  public String getName() { return name; }
  public void setName(String name) { this.name = name; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public String getEmail() { return email; }
  public void setEmail(String email) { this.email = email; }
  public String getPasswordHash() { return passwordHash; }
  public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
  public Boolean getNotifySms() { return notifySms == null ? Boolean.TRUE : notifySms; }
  public void setNotifySms(Boolean notifySms) { this.notifySms = notifySms; }
  public Boolean getNotifyEmail() { return notifyEmail == null ? Boolean.TRUE : notifyEmail; }
  public void setNotifyEmail(Boolean notifyEmail) { this.notifyEmail = notifyEmail; }
  public String getLanguage() { return language; }
  public void setLanguage(String language) { this.language = language; }
  public String getState() { return state; }
  public void setState(String state) { this.state = state; }
  public String getDistrict() { return district; }
  public void setDistrict(String district) { this.district = district; }
  public String getVillage() { return village; }
  public void setVillage(String village) { this.village = village; }
  public Double getLatitude() { return latitude; }
  public void setLatitude(Double latitude) { this.latitude = latitude; }
  public Double getLongitude() { return longitude; }
  public void setLongitude(Double longitude) { this.longitude = longitude; }
  public Double getFarmAreaAcres() { return farmAreaAcres; }
  public void setFarmAreaAcres(Double farmAreaAcres) { this.farmAreaAcres = farmAreaAcres; }
  public String getPrimaryCrop() { return primaryCrop; }
  public void setPrimaryCrop(String primaryCrop) { this.primaryCrop = primaryCrop; }
  public String getSoilType() { return soilType; }
  public void setSoilType(String soilType) { this.soilType = soilType; }
  public String getIrrigationMethod() { return irrigationMethod; }
  public void setIrrigationMethod(String irrigationMethod) { this.irrigationMethod = irrigationMethod; }
  public String getWaterSource() { return waterSource; }
  public void setWaterSource(String waterSource) { this.waterSource = waterSource; }
  public String getPlantingMethod() { return plantingMethod; }
  public void setPlantingMethod(String plantingMethod) { this.plantingMethod = plantingMethod; }
  public String getCropVariety() { return cropVariety; }
  public void setCropVariety(String cropVariety) { this.cropVariety = cropVariety; }
  public LocalDate getSowingDate() { return sowingDate; }
  public void setSowingDate(LocalDate sowingDate) { this.sowingDate = sowingDate; }
  public String getActiveCrops() { return activeCrops; }
  public void setActiveCrops(String activeCrops) { this.activeCrops = activeCrops; }
  public String getBoundaryGeoJson() { return boundaryGeoJson; }
  public void setBoundaryGeoJson(String boundaryGeoJson) { this.boundaryGeoJson = boundaryGeoJson; }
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
  public Boolean getDataVerified() { return Boolean.TRUE.equals(dataVerified); }
  public void setDataVerified(Boolean dataVerified) { this.dataVerified = Boolean.TRUE.equals(dataVerified); }
  public Instant getVerifiedAt() { return verifiedAt; }
  public void setVerifiedAt(Instant verifiedAt) { this.verifiedAt = verifiedAt; }
  public String getVerifiedBy() { return verifiedBy; }
  public void setVerifiedBy(String verifiedBy) { this.verifiedBy = verifiedBy; }
  public String getVerificationNote() { return verificationNote; }
  public void setVerificationNote(String verificationNote) { this.verificationNote = verificationNote; }
}
