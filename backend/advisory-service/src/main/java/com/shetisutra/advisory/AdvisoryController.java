package com.shetisutra.advisory;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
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
      @RequestParam(defaultValue = "vegetative") String stage) {
    return advisory.recommend(crop, issue, stage, false);
  }

  @PostMapping("/plans")
  public Map<String, Object> save(
      @RequestParam(defaultValue = "onion") String crop,
      @RequestParam(defaultValue = "general") String issue,
      @RequestParam(defaultValue = "vegetative") String stage) {
    return advisory.recommend(crop, issue, stage, true);
  }

  @GetMapping("/plans")
  public List<Map<String, Object>> plans() {
    return advisory.history();
  }
}
