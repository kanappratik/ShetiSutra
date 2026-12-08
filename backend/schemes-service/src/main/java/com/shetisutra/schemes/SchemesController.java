package com.shetisutra.schemes;

import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/schemes")
public class SchemesController {
  private final SchemesService schemes;

  public SchemesController(SchemesService schemes) {
    this.schemes = schemes;
  }

  @GetMapping
  public List<Map<String, Object>> list(
      @RequestParam(required = false) String state,
      @RequestParam(required = false) String crop,
      @RequestParam(required = false) String category,
      @RequestParam(required = false) String q) {
    return schemes.list(state, crop, category, q);
  }

  @GetMapping("/saved")
  public List<Map<String, Object>> saved() {
    return schemes.savedList();
  }

  @GetMapping("/alerts")
  public List<Map<String, Object>> alerts() {
    return schemes.deadlineAlerts();
  }

  @PostMapping("/{id}/save")
  public Map<String, Object> save(@PathVariable long id) {
    return schemes.save(id);
  }

  @DeleteMapping("/{id}/save")
  public Map<String, Object> unsave(@PathVariable long id) {
    return schemes.unsave(id);
  }
}
