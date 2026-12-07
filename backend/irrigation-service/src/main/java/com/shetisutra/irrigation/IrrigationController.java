package com.shetisutra.irrigation;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/irrigation")
public class IrrigationController {
  private final IrrigationService irrigation;

  public IrrigationController(IrrigationService irrigation) {
    this.irrigation = irrigation;
  }

  @GetMapping("/plan")
  public Map<String, Object> plan(
      @RequestParam(defaultValue = "onion") String crop,
      @RequestParam(defaultValue = "loam") String soil,
      @RequestParam(defaultValue = "1") double acres,
      @RequestParam(defaultValue = "drip") String method,
      @RequestParam(defaultValue = "vegetative") String stage,
      @RequestParam(defaultValue = "moderate") String waterAvailability,
      @RequestParam(required = false) Double moisture,
      @RequestParam(required = false) Double rainMm,
      @RequestParam(required = false) Double tempMax) {
    return irrigation.plan(crop, soil, acres, method, stage, waterAvailability, moisture, rainMm, tempMax);
  }

  @PostMapping("/readings")
  public SensorReading record(@RequestBody ReadingRequest request) {
    return irrigation.record(request.sensorId(), request.soilMoisture(), request.temperature(),
        request.latitude(), request.longitude());
  }

  @GetMapping("/readings")
  public List<SensorReading> readings() {
    return irrigation.recent();
  }

  @PostMapping("/logs")
  public IrrigationLog logWatering(@RequestBody LogRequest request) {
    return irrigation.logWatering(
        request.crop(),
        request.method(),
        request.litersApplied(),
        request.litersSaved(),
        request.skippedDueToRain(),
        request.note(),
        request.irrigatedOn());
  }

  @GetMapping("/logs")
  public Map<String, Object> logs() {
    return irrigation.historyWithSummary();
  }

  public record ReadingRequest(String sensorId, double soilMoisture, Double temperature, Double latitude, Double longitude) {}
  public record LogRequest(
      String crop, String method, double litersApplied, double litersSaved,
      boolean skippedDueToRain, String note, LocalDate irrigatedOn) {}
}
