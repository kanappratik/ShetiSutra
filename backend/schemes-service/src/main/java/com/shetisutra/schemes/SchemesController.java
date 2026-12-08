package com.shetisutra.schemes;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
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

  @GetMapping("/insurance/policies")
  public List<Map<String, Object>> policies() {
    return schemes.listInsurancePolicies();
  }

  @PostMapping("/insurance/policies")
  public Map<String, Object> createPolicy(@RequestBody PolicyRequest req) {
    return schemes.createInsurancePolicy(req);
  }

  @DeleteMapping("/insurance/policies/{id}")
  public Map<String, Object> deletePolicy(@PathVariable long id) {
    return schemes.deleteInsurancePolicy(id);
  }

  @GetMapping("/insurance/claims")
  public List<Map<String, Object>> claims() {
    return schemes.listInsuranceClaims();
  }

  @PostMapping("/insurance/claims")
  public Map<String, Object> createClaim(@RequestBody ClaimRequest req) {
    return schemes.createInsuranceClaim(req);
  }

  @PutMapping("/insurance/claims/{id}")
  public Map<String, Object> updateClaim(@PathVariable long id, @RequestBody ClaimRequest req) {
    return schemes.updateInsuranceClaim(id, req);
  }

  @DeleteMapping("/insurance/claims/{id}")
  public Map<String, Object> deleteClaim(@PathVariable long id) {
    return schemes.deleteInsuranceClaim(id);
  }

  public record PolicyRequest(
      String schemeName,
      String insurerName,
      String policyNumber,
      String crop,
      String season,
      Double acresInsured,
      Double sumInsuredInr,
      Double premiumPaidInr,
      LocalDate validFrom,
      LocalDate validTo,
      String status) {}

  public record ClaimRequest(
      Long policyId,
      String crop,
      String causeOfLoss,
      LocalDate incidentDate,
      Double affectedAcres,
      Double estimatedLossPct,
      List<String> damagePhotos,
      Map<String, Boolean> checklist,
      String applicationRef,
      String claimStatus,
      String notes) {}
}
