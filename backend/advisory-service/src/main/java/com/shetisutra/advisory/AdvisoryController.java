package com.shetisutra.advisory;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/advisory")
public class AdvisoryController {
  private final AdvisoryService advisory;

  public AdvisoryController(AdvisoryService advisory) {
    this.advisory = advisory;
  }

  @GetMapping
  public Map<String, Object> recommend(
      @RequestParam(defaultValue = "onion") String crop,
      @RequestParam(defaultValue = "general") String issue,
      @RequestParam(defaultValue = "vegetative") String stage,
      @RequestParam(defaultValue = "loam") String soil,
      @RequestParam(required = false) String district,
      @RequestParam(required = false) Double rainMm,
      @RequestParam(required = false) Double tempMax) {
    return advisory.recommend(crop, issue, stage, soil, district, rainMm, tempMax, false);
  }

  @PostMapping("/plans")
  public Map<String, Object> save(
      @RequestParam(defaultValue = "onion") String crop,
      @RequestParam(defaultValue = "general") String issue,
      @RequestParam(defaultValue = "vegetative") String stage,
      @RequestParam(defaultValue = "loam") String soil,
      @RequestParam(required = false) String district,
      @RequestParam(required = false) Double rainMm,
      @RequestParam(required = false) Double tempMax) {
    return advisory.recommend(crop, issue, stage, soil, district, rainMm, tempMax, true);
  }

  @GetMapping("/plans")
  public List<Map<String, Object>> plans() {
    return advisory.history();
  }

  @GetMapping("/tasks")
  public List<Map<String, Object>> tasks() {
    return advisory.tasks();
  }

  @PostMapping("/tasks/generate")
  public List<Map<String, Object>> generateTasks(@RequestBody(required = false) GenerateTasksRequest req) {
    if (req == null) return advisory.generateTasks("onion", null, "loam", "drip", null);
    return advisory.generateTasks(req.crop(), req.sowingDate(), req.soil(), req.method(), req.rainMm());
  }

  @PostMapping("/tasks")
  public Map<String, Object> addTask(@RequestBody TaskCreateRequest req) {
    return advisory.addTask(req.crop(), req.category(), req.title(), req.detail(), req.dueDate());
  }

  @PutMapping("/tasks/{id}")
  public Map<String, Object> updateTask(@PathVariable long id, @RequestBody TaskUpdateRequest req) {
    return advisory.updateTask(id, req.status(), req.dueDate(), req.problemNote());
  }

  @GetMapping("/recommend-crops")
  public List<Map<String, Object>> recommendCrops(
      @RequestParam(defaultValue = "loam") String soil,
      @RequestParam(required = false) String season,
      @RequestParam(defaultValue = "moderate") String water,
      @RequestParam(required = false) String previousCrop,
      @RequestParam(required = false) String district) {
    return CropIntelligence.recommendCrops(soil, season, water, previousCrop, district);
  }

  @GetMapping("/harvest-prediction")
  public Map<String, Object> harvestPrediction(
      @RequestParam(defaultValue = "onion") String crop,
      @RequestParam(required = false) String variety,
      @RequestParam(required = false) LocalDate sowingDate,
      @RequestParam(required = false) Double avgTempC) {
    return CropIntelligence.predictHarvest(crop, variety, sowingDate, avgTempC);
  }

  @PostMapping("/soil-tests")
  public Map<String, Object> saveSoilTest(@RequestBody SoilTestRequest req) {
    return advisory.saveSoilTest(
        req.crop(), req.ph(), req.ec(), req.organicCarbon(), req.nitrogen(), req.phosphorus(), req.potassium());
  }

  @GetMapping("/soil-tests")
  public List<Map<String, Object>> soilHistory() {
    return advisory.soilHistory();
  }

  @PostMapping("/assistant")
  public Map<String, Object> assistant(@RequestBody AssistantRequest req) {
    return advisory.askAssistant(
        req.question(), req.crop(), req.soil(), req.rainMm(), req.tempMax(),
        req.profit(), req.irrigationSummary(), req.acres(), req.district(), req.stage());
  }

  @PostMapping("/automation/run")
  public Map<String, Object> runAutomation(@RequestBody(required = false) AutomationRequest req) {
    if (req == null) {
      return advisory.runAutomation("onion", null, "loam", "drip", null, null, null);
    }
    return advisory.runAutomation(
        req.crop(), req.sowingDate(), req.soil(), req.method(), req.district(), req.rainMm(), req.tempMax());
  }

  @PostMapping("/automation/setup")
  public List<Map<String, Object>> setupAutomation(@RequestBody(required = false) AutomationSetupRequest req) {
    if (req == null) {
      return advisory.setupAutomationCalendar("onion", null, "loam", "drip", "transplanting", null);
    }
    return advisory.setupAutomationCalendar(
        req.crop(), req.sowingDate(), req.soil(), req.method(), req.plantingMethod(), req.rainMm());
  }

  @GetMapping("/learning/progress")
  public Map<String, Object> learningProgress() {
    return advisory.getLearningProgress();
  }

  @PostMapping("/learning/progress")
  public Map<String, Object> saveLearningProgress(@RequestBody LearningProgressRequest req) {
    return advisory.saveLearningProgress(req.lessonId(), req.status(), req.bookmarked());
  }

  public record GenerateTasksRequest(String crop, LocalDate sowingDate, String soil, String method, Double rainMm) {}
  public record TaskCreateRequest(String crop, String category, String title, String detail, LocalDate dueDate) {}
  public record TaskUpdateRequest(String status, LocalDate dueDate, String problemNote) {}
  public record SoilTestRequest(
      String crop, Double ph, Double ec, Double organicCarbon, Double nitrogen, Double phosphorus, Double potassium) {}
  public record AssistantRequest(
      String question, String crop, String soil, Double rainMm, Double tempMax,
      Double profit, String irrigationSummary, Double acres, String district, String stage) {}
  public record AutomationRequest(
      String crop, LocalDate sowingDate, String soil, String method, String district, Double rainMm, Double tempMax) {}
  public record AutomationSetupRequest(
      String crop, LocalDate sowingDate, String soil, String method, String plantingMethod, Double rainMm) {}
  public record LearningProgressRequest(String lessonId, String status, Boolean bookmarked) {}
}
