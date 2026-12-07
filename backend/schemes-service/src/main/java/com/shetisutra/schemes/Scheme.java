package com.shetisutra.schemes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.LocalDate;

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
  @Column(length = 1500)
  private String eligibilityEn;
  @Column(length = 1500)
  private String eligibilityHi;
  @Column(length = 1500)
  private String eligibilityMr;
  @Column(length = 1200)
  private String documentsEn;
  @Column(length = 1200)
  private String documentsHi;
  @Column(length = 1200)
  private String documentsMr;
  @Column(length = 1500)
  private String instructionsEn;
  @Column(length = 1500)
  private String instructionsHi;
  @Column(length = 1500)
  private String instructionsMr;
  private LocalDate deadline;
  private String deadlineNoteEn;
  private String deadlineNoteHi;
  private String deadlineNoteMr;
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
  public String getEligibilityEn() { return eligibilityEn; }
  public void setEligibilityEn(String eligibilityEn) { this.eligibilityEn = eligibilityEn; }
  public String getEligibilityHi() { return eligibilityHi; }
  public void setEligibilityHi(String eligibilityHi) { this.eligibilityHi = eligibilityHi; }
  public String getEligibilityMr() { return eligibilityMr; }
  public void setEligibilityMr(String eligibilityMr) { this.eligibilityMr = eligibilityMr; }
  public String getDocumentsEn() { return documentsEn; }
  public void setDocumentsEn(String documentsEn) { this.documentsEn = documentsEn; }
  public String getDocumentsHi() { return documentsHi; }
  public void setDocumentsHi(String documentsHi) { this.documentsHi = documentsHi; }
  public String getDocumentsMr() { return documentsMr; }
  public void setDocumentsMr(String documentsMr) { this.documentsMr = documentsMr; }
  public String getInstructionsEn() { return instructionsEn; }
  public void setInstructionsEn(String instructionsEn) { this.instructionsEn = instructionsEn; }
  public String getInstructionsHi() { return instructionsHi; }
  public void setInstructionsHi(String instructionsHi) { this.instructionsHi = instructionsHi; }
  public String getInstructionsMr() { return instructionsMr; }
  public void setInstructionsMr(String instructionsMr) { this.instructionsMr = instructionsMr; }
  public LocalDate getDeadline() { return deadline; }
  public void setDeadline(LocalDate deadline) { this.deadline = deadline; }
  public String getDeadlineNoteEn() { return deadlineNoteEn; }
  public void setDeadlineNoteEn(String deadlineNoteEn) { this.deadlineNoteEn = deadlineNoteEn; }
  public String getDeadlineNoteHi() { return deadlineNoteHi; }
  public void setDeadlineNoteHi(String deadlineNoteHi) { this.deadlineNoteHi = deadlineNoteHi; }
  public String getDeadlineNoteMr() { return deadlineNoteMr; }
  public void setDeadlineNoteMr(String deadlineNoteMr) { this.deadlineNoteMr = deadlineNoteMr; }
  public String getLink() { return link; }
  public void setLink(String link) { this.link = link; }
  public String getState() { return state; }
  public void setState(String state) { this.state = state; }
  public String getCrops() { return crops; }
  public void setCrops(String crops) { this.crops = crops; }
  public String getCategory() { return category; }
  public void setCategory(String category) { this.category = category; }
}
