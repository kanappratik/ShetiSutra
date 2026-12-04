package com.shetisutra.irrigation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

@Service
public class IrrigationService {
  private static final Logger log = LoggerFactory.getLogger(IrrigationService.class);
  private final SensorReadingRepository readings;
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;

  public IrrigationService(SensorReadingRepository readings, KafkaTemplate<String, String> kafka, ObjectMapper mapper) {
    this.readings = readings;
    this.kafka = kafka;
    this.mapper = mapper;
  }

  public Map<String, Object> plan(String crop, String soil, double acres, String method, Double moisture, Double rainMm) {
    if (moisture == null) {
      moisture = readings.findFirstByFarmerIdOrderByRecordedAtDesc(CurrentUser.id())
          .map(SensorReading::getSoilMoisture)
          .orElse(null);
    }
    return IrrigationPlanner.plan(crop, soil, acres, method, moisture, rainMm);
  }

  public SensorReading record(String sensorId, double moisture, Double temperature, Double latitude, Double longitude) {
    SensorReading reading = new SensorReading();
    reading.setFarmerId(CurrentUser.id());
    reading.setSensorId(sensorId == null || sensorId.isBlank() ? "field-1" : sensorId);
    reading.setSoilMoisture(moisture);
    reading.setTemperature(temperature);
    reading.setLatitude(latitude);
    reading.setLongitude(longitude);
    SensorReading saved = readings.save(reading);
    try {
      Map<String, Object> event = new LinkedHashMap<>();
      event.put("farmerId", saved.getFarmerId());
      event.put("sensorId", saved.getSensorId());
      event.put("soilMoisture", saved.getSoilMoisture());
      event.put("summary", "Soil moisture " + saved.getSoilMoisture() + "%");
      kafka.send("irrigation.reading", mapper.writeValueAsString(event));
    } catch (Exception ex) {
      log.info("sensor event not published: {}", ex.getMessage());
    }
    return saved;
  }

  public List<SensorReading> recent() {
    return readings.findTop20ByFarmerIdOrderByRecordedAtDesc(CurrentUser.id());
  }
}
