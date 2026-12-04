package com.shetisutra.schemes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Scheme {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private String code;
  private String titleEn;
  private String titleHi;
  private String titleMr;
  @Column(length = 2000)
  private String summaryEn;
  @Column(length = 2000)
  private String summaryHi;
  @Column(length = 2000)
  private String summaryMr;
  private String link;
  private String state;
  private String crops;
  private String category;

  public Long getId() { return id; }
  public String getCode() { return code; }
  public void setCode(String code) { this.code = code; }
  public String getTitleEn() { return titleEn; }
  public void setTitleEn(String titleEn) { this.titleEn = titleEn; }
  public String getTitleHi() { return titleHi; }
  public void setTitleHi(String titleHi) { this.titleHi = titleHi; }
  public String getTitleMr() { return titleMr; }
  public void setTitleMr(String titleMr) { this.titleMr = titleMr; }
  public String getSummaryEn() { return summaryEn; }
  public void setSummaryEn(String summaryEn) { this.summaryEn = summaryEn; }
  public String getSummaryHi() { return summaryHi; }
  public void setSummaryHi(String summaryHi) { this.summaryHi = summaryHi; }
  public String getSummaryMr() { return summaryMr; }
  public void setSummaryMr(String summaryMr) { this.summaryMr = summaryMr; }
  public String getLink() { return link; }
  public void setLink(String link) { this.link = link; }
  public String getState() { return state; }
  public void setState(String state) { this.state = state; }
  public String getCrops() { return crops; }
  public void setCrops(String crops) { this.crops = crops; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
}
