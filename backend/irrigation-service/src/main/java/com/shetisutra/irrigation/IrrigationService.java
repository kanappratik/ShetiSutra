package com.shetisutra.irrigation;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.shetisutra.common.CurrentUser;
import java.time.LocalDate;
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
  private final IrrigationLogRepository logs;
  private final KafkaTemplate<String, String> kafka;
  private final ObjectMapper mapper;

  public IrrigationService(
      SensorReadingRepository readings,
      IrrigationLogRepository logs,
      KafkaTemplate<String, String> kafka,
      ObjectMapper mapper) {
    this.readings = readings;
    this.logs = logs;
    this.kafka = kafka;
    this.mapper = mapper;
  }

  public Map<String, Object> plan(
      String crop, String soil, double acres, String method, String stage,
      String waterAvailability, Double moisture, Double rainMm, Double tempMax) {
    if (moisture == null) {
      moisture = readings.findFirstByFarmerIdOrderByRecordedAtDesc(CurrentUser.id())
          .map(SensorReading::getSoilMoisture)
          .orElse(null);
    }
    return IrrigationPlanner.plan(crop, soil, acres, method, stage, waterAvailability, moisture, rainMm, tempMax);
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
    publish("irrigation.reading", Map.of(
        "farmerId", saved.getFarmerId(),
        "sensorId", saved.getSensorId(),
        "soilMoisture", saved.getSoilMoisture(),
        "summary", "Soil moisture " + saved.getSoilMoisture() + "%"));
    return saved;
  }

  public List<SensorReading> recent() {
    return readings.findTop20ByFarmerIdOrderByRecordedAtDesc(CurrentUser.id());
  }

  public IrrigationLog logWatering(
      String crop, String method, double litersApplied, double litersSaved,
      boolean skippedDueToRain, String note, LocalDate irrigatedOn) {
    IrrigationLog entry = new IrrigationLog();
    entry.setFarmerId(CurrentUser.id());
    entry.setCrop(crop == null || crop.isBlank() ? "onion" : crop.trim().toLowerCase());
    entry.setMethod(method == null || method.isBlank() ? "drip" : method.trim().toLowerCase());
    entry.setLitersApplied(Math.max(0, Math.round(litersApplied)));
    entry.setLitersSaved(Math.max(0, Math.round(litersSaved)));
    entry.setSkippedDueToRain(skippedDueToRain);
    entry.setNote(note);
    entry.setIrrigatedOn(irrigatedOn == null ? LocalDate.now() : irrigatedOn);
    IrrigationLog saved = logs.save(entry);
    publish("irrigation.reading", Map.of(
        "farmerId", saved.getFarmerId(),
        "litersApplied", saved.getLitersApplied(),
        "litersSaved", saved.getLitersSaved(),
        "summary", (skippedDueToRain ? "Skipped irrigation (rain saved " : "Irrigated " + saved.getLitersApplied() + " L (" + saved.getCrop() + ")")));
    return saved;
  }

  public Map<String, Object> historyWithSummary() {
    List<IrrigationLog> items = logs.findTop30ByFarmerIdOrderByIrrigatedOnDescIdDesc(CurrentUser.id());
    double totalApplied = items.stream().mapToDouble(IrrigationLog::getLitersApplied).sum();
    double totalSaved = items.stream().mapToDouble(IrrigationLog::getLitersSaved).sum();
    Map<String, Object> res = new LinkedHashMap<>();
    res.put("totalLitersApplied", Math.round(totalApplied));
    res.put("totalLitersSaved", Math.round(totalSaved));
    res.put("eventsCount", items.size());
    res.put("logs", items);
    return res;
  }

  private void publish(String topic, Map<String, Object> event) {
    try {
      kafka.send(topic, mapper.writeValueAsString(event));
    } catch (Exception ex) {
      log.info("{} event not published: {}", topic, ex.getMessage());
    }
  }
}
