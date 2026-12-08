package com.shetisutra.advisory;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
        req.crop(), req.ph(), req.ec(), req.organicCarbon(), req.nitrogen(), req.phosphorus(), req.potassium(),
        req.labName(), req.sampleCode(), req.fileName(), req.previewDataUrl(), req.verifiedByFarmer());
  }

  @PutMapping("/soil-tests/{id}/verify")
  public Map<String, Object> verifySoilTest(@PathVariable long id, @RequestBody SoilTestRequest req) {
    return advisory.verifySoilTest(
        id, req.crop(), req.ph(), req.ec(), req.organicCarbon(), req.nitrogen(), req.phosphorus(), req.potassium(),
        req.labName(), req.sampleCode());
  }

  @DeleteMapping("/soil-tests/{id}")
  public Map<String, Object> deleteSoilTest(@PathVariable long id) {
    return advisory.deleteSoilTest(id);
  }

  @GetMapping("/soil-tests")
  public List<Map<String, Object>> soilHistory() {
    return advisory.soilHistory();
  }

  @GetMapping("/soil-tests/compare")
  public Map<String, Object> compareSoilTests(
      @RequestParam(required = false) Long baseId,
      @RequestParam(required = false) Long latestId) {
    return advisory.compareSoilTests(baseId, latestId);
  }

  @GetMapping("/community/channels")
  public List<Map<String, Object>> communityChannels(
      @RequestParam(defaultValue = "false") boolean includeArchived) {
    return advisory.listCommunityChannels(includeArchived);
  }

  @PostMapping("/community/channels")
  public Map<String, Object> createCommunityChannel(@RequestBody CommunityChannelRequest req) {
    return advisory.createCommunityChannel(req);
  }

  @PatchMapping("/community/channels/{slug}")
  public Map<String, Object> updateCommunityChannel(
      @PathVariable String slug,
      @RequestBody CommunityChannelUpdateRequest req) {
    return advisory.updateCommunityChannel(slug, req);
  }

  @DeleteMapping("/community/channels/{slug}")
  public Map<String, Object> deleteCommunityChannel(@PathVariable String slug) {
    return advisory.deleteCommunityChannel(slug);
  }

  @GetMapping("/community/posts")
  public List<Map<String, Object>> communityPosts(
      @RequestParam(required = false) String channel,
      @RequestParam(required = false) String district,
      @RequestParam(required = false) String q) {
    return advisory.listCommunityPosts(channel, district, q);
  }

  @PostMapping("/community/posts")
  public Map<String, Object> createCommunityPost(@RequestBody CommunityPostRequest req) {
    return advisory.createCommunityPost(req);
  }

  @PostMapping("/community/posts/{id}/replies")
  public Map<String, Object> replyCommunityPost(@PathVariable long id, @RequestBody CommunityReplyRequest req) {
    return advisory.addCommunityReply(id, req);
  }

  @DeleteMapping("/community/posts/{postId}/replies/{replyId}")
  public Map<String, Object> deleteCommunityReply(@PathVariable long postId, @PathVariable long replyId) {
    return advisory.deleteCommunityReply(postId, replyId);
  }

  @PostMapping("/community/posts/{id}/upvote")
  public Map<String, Object> upvoteCommunityPost(@PathVariable long id) {
    return advisory.upvoteCommunityPost(id);
  }

  @PostMapping("/community/posts/{id}/resolve")
  public Map<String, Object> resolveCommunityPost(@PathVariable long id) {
    return advisory.resolveCommunityPost(id);
  }

  @DeleteMapping("/community/posts/{id}")
  public Map<String, Object> deleteCommunityPost(@PathVariable long id) {
    return advisory.deleteCommunityPost(id);
  }

  @GetMapping("/community/dm/conversations")
  public List<Map<String, Object>> dmConversations() {
    return advisory.listDmConversations();
  }

  @GetMapping("/community/dm/{peerId}")
  public List<Map<String, Object>> dmThread(@PathVariable long peerId) {
    return advisory.getDirectMessages(peerId);
  }

  @PostMapping("/community/dm/{peerId}")
  public Map<String, Object> sendDm(@PathVariable long peerId, @RequestBody DmRequest req) {
    return advisory.sendDirectMessage(peerId, req);
  }

  @DeleteMapping("/community/dm/message/{dmId}")
  public Map<String, Object> deleteDm(@PathVariable long dmId) {
    return advisory.deleteDirectMessage(dmId);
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

  @GetMapping("/news/daily")
  public Map<String, Object> dailyNews(
      @RequestParam(required = false) String crop,
      @RequestParam(required = false) String district,
      @RequestParam(defaultValue = "en") String lang) {
    return advisory.getDailyAgriNews(crop, district, lang);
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
      String crop, Double ph, Double ec, Double organicCarbon, Double nitrogen, Double phosphorus, Double potassium,
      String labName, String sampleCode, String fileName, String previewDataUrl, Boolean verifiedByFarmer) {}
  public record CommunityChannelRequest(
      String name, String description, String category, Boolean pinned) {}
  public record CommunityChannelUpdateRequest(
      String name, String description, String category, Boolean pinned, Boolean locked, Boolean archived) {}
  public record CommunityPostRequest(
      String channel, String authorName, String district, String crop, String title, String content, String imageDataUrl) {}
  public record CommunityReplyRequest(String authorName, String content, Boolean asExpert) {}
  public record DmRequest(String senderName, String recipientName, String content, String imageDataUrl) {}
  public record AssistantRequest(
      String question, String crop, String soil, Double rainMm, Double tempMax,
      Double profit, String irrigationSummary, Double acres, String district, String stage) {}
  public record AutomationRequest(
      String crop, LocalDate sowingDate, String soil, String method, String district, Double rainMm, Double tempMax) {}
  public record AutomationSetupRequest(
      String crop, LocalDate sowingDate, String soil, String method, String plantingMethod, Double rainMm) {}
  public record LearningProgressRequest(String lessonId, String status, Boolean bookmarked) {}
}
