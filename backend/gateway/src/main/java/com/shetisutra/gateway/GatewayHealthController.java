package com.shetisutra.gateway;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
public class GatewayHealthController {
  @GetMapping("/api/health")
  public Mono<Map<String, String>> health() {
    return Mono.just(Map.of("service", "gateway", "status", "UP"));
  }
}
