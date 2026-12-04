package com.shetisutra.weather;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class ForecastSnapshot {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private Double latitude;
  private Double longitude;
  private String crop;
  private String source;
  @Column(length = 8000)
  private String body;
  private Instant createdAt = Instant.now();

  public Long getId() { return id; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public void setLatitude(Double latitude) { this.latitude = latitude; }
  public void setLongitude(Double longitude) { this.longitude = longitude; }
  public void setCrop(String crop) { this.crop = crop; }
  public void setSource(String source) { this.source = source; }
  public String getBody() { return body; }
  public void setBody(String body) { this.body = body; }
  public Instant getCreatedAt() { return createdAt; }
}
