package com.shetisutra.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService auth;

  public AuthController(AuthService auth) {
    this.auth = auth;
  }

  @PostMapping("/register")
  public Map<String, Object> register(@Valid @RequestBody RegisterRequest request) {
    return auth.register(request);
  }

  @PostMapping("/login")
  public Map<String, Object> login(@Valid @RequestBody LoginRequest request) {
    return auth.login(request.phone(), request.password());
  }

  @GetMapping("/me")
  public Map<String, Object> me() {
    return auth.me();
  }

  @PutMapping("/me")
  public Map<String, Object> update(@RequestBody ProfileRequest request) {
    return auth.update(request);
  }

  public record RegisterRequest(
      @NotBlank String name,
      @Pattern(regexp = "\\d{10}", message = "must be a 10 digit mobile number") String phone,
      @Size(min = 6, max = 72) String password,
      String language,
      String state,
      String district,
      String village,
      Double latitude,
      Double longitude,
      Double farmAreaAcres,
      String primaryCrop) {}

  public record LoginRequest(
      @NotBlank String phone,
      @NotBlank String password) {}

  public record ProfileRequest(
      String name,
      String language,
      String state,
      String district,
      String village,
      Double latitude,
      Double longitude,
      Double farmAreaAcres,
      String primaryCrop) {}
}
