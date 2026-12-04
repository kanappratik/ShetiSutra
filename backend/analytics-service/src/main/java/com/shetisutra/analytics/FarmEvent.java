package com.shetisutra.analytics;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "farm_events", indexes = @Index(columnList = "farmerId,occurredAt"))
public class FarmEvent {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false)
  private Long farmerId;

  @Column(nullable = false)
  private String eventType;

  private String crop;
  private String severity;
  private Double metricValue;
  private Double latitude;
  private Double longitude;

  @Column(length = 500)
  private String summary;

  @Column(length = 2000)
  private String details;

  @Column(nullable = false)
  private Instant occurredAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getEventType() { return eventType; }
  public void setEventType(String eventType) { this.eventType = eventType; }
  public String getCrop() { return crop; }
  public void setCrop(String crop) { this.crop = crop; }
  public String getSeverity() { return severity; }
  public void setSeverity(String severity) { this.severity = severity; }
  public Double getMetricValue() { return metricValue; }
  public void setMetricValue(Double metricValue) { this.metricValue = metricValue; }
  public Double getLatitude() { return latitude; }
  public void setLatitude(Double latitude) { this.latitude = latitude; }
  public Double getLongitude() { return longitude; }
  public void setLongitude(Double longitude) { this.longitude = longitude; }
  public String getSummary() { return summary; }
  public void setSummary(String summary) { this.summary = summary; }
  public String getDetails() { return details; }
  public void setDetails(String details) { this.details = details; }
  public Instant getOccurredAt() { return occurredAt; }
  public void setOccurredAt(Instant occurredAt) { this.occurredAt = occurredAt; }
}
