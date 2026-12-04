package com.shetisutra.finance;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/finance")
public class FinanceController {
  private final FinanceService finance;

  public FinanceController(FinanceService finance) {
    this.finance = finance;
  }

  @GetMapping("/transactions")
  public List<LedgerEntry> transactions() { return finance.list(); }

  @PostMapping("/transactions")
  public LedgerEntry add(@RequestBody EntryRequest request) {
    return finance.add(request.kind(), request.category(), request.amount(), request.crop(), request.note(), request.occurredOn());
  }

  @GetMapping("/summary")
  public Map<String, Object> summary() { return finance.summary(); }

  @PostMapping("/sample")
  public Map<String, Object> sample() {
    finance.sample();
    return finance.summary();
  }

  public record EntryRequest(String kind, String category, double amount, String crop, String note, LocalDate occurredOn) {}
}
