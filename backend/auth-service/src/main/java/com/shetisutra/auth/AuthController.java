package com.shetisutra.auth;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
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
    String id = (request.identifier() != null && !request.identifier().isBlank())
        ? request.identifier()
        : request.phone();
    return auth.login(id, request.password());
  }

  @PostMapping("/otp/request")
  public Map<String, Object> requestOtp(@RequestBody OtpRequest request) {
    String id = (request.identifier() != null && !request.identifier().isBlank())
        ? request.identifier()
        : request.phone();
    return auth.requestOtp(id, request.email(), request.purpose(), request.lang());
  }

  @PostMapping("/otp/verify")
  public Map<String, Object> verifyOtp(@Valid @RequestBody OtpVerifyRequest request) {
    return auth.verifyOtp(request);
  }

  @PostMapping("/forgot-password/request")
  public Map<String, Object> forgotPasswordRequest(@RequestBody ForgotPasswordRequest request) {
    String id = (request.identifier() != null && !request.identifier().isBlank())
        ? request.identifier()
        : request.phone();
    return auth.requestPasswordReset(id, request.lang());
  }

  @PostMapping("/forgot-password/reset")
  public Map<String, Object> forgotPasswordReset(@Valid @RequestBody ResetPasswordRequest request) {
    return auth.resetPassword(request);
  }

  @PostMapping("/notifications/send-update")
  public Map<String, Object> sendUpdate(@RequestBody(required = false) SendUpdateRequest request) {
    return auth.sendFarmUpdate(
        request == null ? new SendUpdateRequest(null, null, null, null, null) : request);
  }

  @PostMapping("/notifications/auto-reminders")
  public Map<String, Object> autoReminders(@RequestBody(required = false) AutoReminderRequest request) {
    return auth.syncAutoReminders(
        request == null ? null : request.rainMm(),
        request == null ? null : request.tempMax());
  }

  @GetMapping("/notifications")
  public List<Map<String, Object>> notifications() {
    return auth.notificationHistory();
  }

  @GetMapping("/users/directory")
  public List<Map<String, Object>> usersDirectory() {
    return auth.listUsersDirectory();
  }

  @GetMapping("/documents")
  public List<Map<String, Object>> documents() {
    return auth.listDocuments();
  }

  @PostMapping("/documents")
  public Map<String, Object> saveDocument(@RequestBody DocumentSaveRequest request) {
    return auth.saveDocument(request);
  }

  @DeleteMapping("/documents/{id}")
  public Map<String, Object> deleteDocument(@PathVariable Long id) {
    return auth.deleteDocument(id);
  }

  @GetMapping("/admin/status")
  public Map<String, Object> adminStatus() {
    return auth.adminStatus();
  }

  @PostMapping("/admin/register")
  public Map<String, Object> adminRegister(@Valid @RequestBody AdminRegisterRequest request) {
    return auth.registerAdmin(request);
  }

  @PostMapping("/admin/login")
  public Map<String, Object> adminLogin(@Valid @RequestBody AdminLoginRequest request) {
    return auth.loginAdmin(request);
  }

  @GetMapping("/admin/farmers")
  public List<Map<String, Object>> adminListFarmers() {
    return auth.listFarmersForAdmin();
  }

  @GetMapping("/admin/farmers/{id}/documents")
  public List<Map<String, Object>> adminFarmerDocuments(@PathVariable Long id) {
    return auth.listFarmerDocumentsForAdmin(id);
  }

  @PostMapping("/admin/farmers/{id}/verify")
  public Map<String, Object> adminVerifyFarmer(
      @PathVariable Long id, @RequestBody(required = false) AdminVerifyRequest request) {
    return auth.verifyFarmerByAdmin(id, request);
  }

  @DeleteMapping("/admin/farmers/{id}")
  public Map<String, Object> adminDeleteFarmer(
      @PathVariable Long id, @RequestParam(required = false) String reason) {
    return auth.deleteFarmerByAdmin(id, reason);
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
      String email,
      String language,
      String state,
      String district,
      String village,
      Double latitude,
      Double longitude,
      Double farmAreaAcres,
      String primaryCrop,
      String soilType,
      String irrigationMethod,
      String waterSource,
      String plantingMethod,
      String cropVariety,
      LocalDate sowingDate,
      String activeCrops,
      String boundaryGeoJson,
      Boolean notifySms,
      Boolean notifyEmail) {}

  public record LoginRequest(
      String identifier,
      String phone,
      @NotBlank String password) {}

  public record OtpRequest(
      String identifier,
      String phone,
      String email,
      String purpose,
      String lang) {}

  public record OtpVerifyRequest(
      String identifier,
      String phone,
      @NotBlank String otp) {}

  public record ForgotPasswordRequest(
      String identifier,
      String phone,
      String lang) {}

  public record ResetPasswordRequest(
      @NotBlank String identifier,
      @NotBlank String otp,
      @Size(min = 6, max = 72) String newPassword) {}

  public record SendUpdateRequest(
      String category,
      String subject,
      String message,
      List<String> channels,
      String lang) {}

  public record AutoReminderRequest(Double rainMm, Double tempMax) {}

  public record AdminVerifyRequest(
      Boolean verified,
      String note) {}

  public record AdminRegisterRequest(
      @NotBlank String name,
      @NotBlank String email,
      String notificationEmail,
      @Size(min = 6, max = 72) String password) {}

  public record AdminLoginRequest(
      @NotBlank String email,
      @NotBlank String password) {}

  public record DocumentSaveRequest(
      String docType,
      String fileName,
      String aadhaarMasked,
      String panMasked,
      String surveyOrGatNumber,
      String bankIfsc,
      String bankAccountMasked,
      String landArea,
      String holderName,
      String rawSnippet,
      String previewDataUrl) {}

  public record ProfileRequest(
      String name,
      String email,
      String language,
      String state,
      String district,
      String village,
      Double latitude,
      Double longitude,
      Double farmAreaAcres,
      String primaryCrop,
      String soilType,
      String irrigationMethod,
      String waterSource,
      String plantingMethod,
      String cropVariety,
      LocalDate sowingDate,
      String activeCrops,
      String boundaryGeoJson,
      Boolean notifySms,
      Boolean notifyEmail) {}
}
