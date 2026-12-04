package com.shetisutra.irrigation;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.time.Instant;

@Entity
public class SensorReading {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;
  private Long farmerId;
  private String sensorId;
  private Double soilMoisture;
  private Double temperature;
  private Double latitude;
  private Double longitude;
  private Instant recordedAt = Instant.now();

  public Long getId() { return id; }
  public Long getFarmerId() { return farmerId; }
  public void setFarmerId(Long farmerId) { this.farmerId = farmerId; }
  public String getSensorId() { return sensorId; }
  public void setSensorId(String sensorId) { this.sensorId = sensorId; }
  public Double getSoilMoisture() { return soilMoisture; }
  public void setSoilMoisture(Double soilMoisture) { this.soilMoisture = soilMoisture; }
  public Double getTemperature() { return temperature; }
  public void setTemperature(Double temperature) { this.temperature = temperature; }
  public Double getLatitude() { return latitude; }
  public void setLatitude(Double latitude) { this.latitude = latitude; }
  public Double getLongitude() { return longitude; }
  public void setLongitude(Double longitude) { this.longitude = longitude; }
  public Instant getRecordedAt() { return recordedAt; }
}
