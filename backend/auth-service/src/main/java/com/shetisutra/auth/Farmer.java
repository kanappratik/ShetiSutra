package com.shetisutra.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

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

  @Column(nullable = false)
  private String passwordHash;

  @Column(nullable = false, length = 8)
  private String language = "mr";

  private String state = "Maharashtra";
  private String district;
  private String village;
  private Double latitude = 18.15;
  private Double longitude = 74.58;
  private Double farmAreaAcres = 2.0;
  private String primaryCrop = "onion";

  public Long getId() { return id; }
  public String getName() { return name; }
  public void setName(String name) { this.name = name; }
  public String getPhone() { return phone; }
  public void setPhone(String phone) { this.phone = phone; }
  public String getPasswordHash() { return passwordHash; }
  public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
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
}
