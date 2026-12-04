package com.shetisutra.common;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {
  private final String service;

  public HealthController(@Value("${spring.application.name:shetisutra}") String service) {
    this.service = service;
  }

  @GetMapping("/api/health")
  public Map<String, String> health() {
    return Map.of("service", service, "status", "UP");
  }
}
