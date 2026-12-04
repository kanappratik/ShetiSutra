package com.shetisutra.analytics;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {
  private final AnalyticsService analytics;

  public AnalyticsController(AnalyticsService analytics) {
    this.analytics = analytics;
  }

  @GetMapping("/overview")
  public Map<String, Object> overview() {
    return analytics.overview();
  }

  @GetMapping("/history")
  public List<FarmEvent> history() {
    return analytics.history();
  }

  @PostMapping("/events")
  public FarmEvent record(@RequestBody EventRequest request) {
    return analytics.recordEvent(
        request.eventType(),
        request.crop(),
        request.severity(),
        request.metricValue(),
        request.latitude(),
        request.longitude(),
        request.summary(),
        request.details());
  }

  @PostMapping("/sample")
  public Map<String, Object> sample() {
    return analytics.sample();
  }

  public record EventRequest(
      String eventType,
      String crop,
      String severity,
      Double metricValue,
      Double latitude,
      Double longitude,
      String summary,
      String details) {}
}
