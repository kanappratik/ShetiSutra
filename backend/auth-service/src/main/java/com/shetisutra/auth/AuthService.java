package com.shetisutra.auth;

import com.shetisutra.common.ApiException;
import com.shetisutra.common.CurrentUser;
import com.shetisutra.common.JwtService;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
  private static final Duration OTP_TTL = Duration.ofMinutes(5);
  private static final Duration RL_WINDOW = Duration.ofMinutes(10);
  private static final int MAX_OTP_PER_WINDOW = 6;
  private static final int MAX_VERIFY_ATTEMPTS = 5;

  private final FarmerRepository farmers;
  private final FarmerDocumentRepository farmerDocs;
  private final OtpCodeRepository otpCodes;
  private final NotificationLogRepository logs;
  private final NotificationDispatcher dispatcher;
  private final StringRedisTemplate redis;
  private final PasswordEncoder encoder;
  private final JwtService jwt;
  private final SecureRandom random = new SecureRandom();

  public AuthService(
      FarmerRepository farmers,
      FarmerDocumentRepository farmerDocs,
      OtpCodeRepository otpCodes,
      NotificationLogRepository logs,
      NotificationDispatcher dispatcher,
      StringRedisTemplate redis,
      PasswordEncoder encoder,
      JwtService jwt) {
    this.farmers = farmers;
    this.farmerDocs = farmerDocs;
    this.otpCodes = otpCodes;
    this.logs = logs;
    this.dispatcher = dispatcher;
    this.redis = redis;
    this.encoder = encoder;
    this.jwt = jwt;
  }

  public Map<String, Object> register(AuthController.RegisterRequest req) {
    String cleanPhone = req.phone() == null ? "" : req.phone().trim();
    String cleanEmail = blankToNull(req.email());
    if (farmers.existsByPhone(cleanPhone)) {
      throw new ApiException(HttpStatus.CONFLICT, "This phone number is already registered. Sign in or use Forgot Password.");
    }
    if (cleanEmail != null && farmers.existsByEmailIgnoreCase(cleanEmail)) {
      throw new ApiException(HttpStatus.CONFLICT, "This email address is already registered. Sign in or use Forgot Password.");
    }

    Farmer farmer = new Farmer();
    apply(
        farmer,
        req.name(),
        cleanEmail,
        req.language(),
        req.state(),
        req.district(),
        req.village(),
        req.latitude(),
        req.longitude(),
        req.farmAreaAcres(),
        req.primaryCrop(),
        req.soilType(),
        req.irrigationMethod(),
        req.waterSource(),
        req.plantingMethod(),
        req.cropVariety(),
        req.sowingDate(),
        req.activeCrops(),
        req.boundaryGeoJson(),
        req.notifySms(),
        req.notifyEmail());
    farmer.setPhone(cleanPhone);
    farmer.setPasswordHash(encoder.encode(req.password()));
    Farmer saved = farmers.save(farmer);

    String lang = NotificationDispatcher.normalizeLang(saved.getLanguage());
    String welcomeSubject = switch (lang) {
      case "mr" -> "शेतीसूत्र मध्ये आपले स्वागत आहे — शेतकरी खाते तयार!";
      case "hi" -> "शेतीसूत्र में आपका स्वागत है — किसान खाता तैयार!";
      default -> "Welcome to ShetiSutra — Your Farm Account is Ready!";
    };
    String welcomeMsg = switch (lang) {
      case "mr" -> "शेतीसूत्र मध्ये आपले स्वागत आहे, " + saved.getName()
          + "! तुमचे शेत प्रोफाइल (" + saved.getPrimaryCrop() + ", " + saved.getFarmAreaAcres()
          + " एकर) जतन झाले आहे. कधीही मोबाईल/ईमेल + पासवर्ड किंवा OTP ने लॉगिन करा.";
      case "hi" -> "शेतीसूत्र में आपका स्वागत है, " + saved.getName()
          + "! आपका खेत प्रोफ़ाइल (" + saved.getPrimaryCrop() + ", " + saved.getFarmAreaAcres()
          + " एकड़) सहेजा गया है। कभी भी मोबाइल/ईमेल + पासवर्ड या OTP से लॉगिन करें।";
      default -> "Welcome to ShetiSutra, " + saved.getName()
          + "! Your farm profile (" + saved.getPrimaryCrop() + ", " + saved.getFarmAreaAcres()
          + " acres) is saved. Sign in anytime using Phone/Email + Password or OTP.";
    };
    CompletableFuture.runAsync(() -> {
      try {
        if (dispatcher.hasLiveSmsProvider() && Boolean.TRUE.equals(saved.getNotifySms())) {
          dispatcher.sendSms(saved.getId(), saved.getPhone(), "WELCOME", welcomeMsg);
        }
        if (dispatcher.hasLiveEmailProvider() && Boolean.TRUE.equals(saved.getNotifyEmail()) && saved.getEmail() != null) {
          dispatcher.sendRichEmail(
              saved.getId(),
              saved.getEmail(),
              "WELCOME",
              welcomeSubject,
              welcomeMsg,
              lang,
              null,
              farmSummaryMap(saved, lang),
              saved.getName());
        }
      } catch (Exception ignored) {
        // Welcome notification failure must never block or fail farmer registration
      }
    });

    return token(saved);
  }

  /** Traditional authentication: accepts registered mobile number OR email + password stored in Postgres. */
  public Map<String, Object> login(String identifierInput, String password) {
    String clean = blankToNull(identifierInput);
    if (clean == null || password == null || password.isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter your registered mobile/email and password.");
    }
    Farmer farmer = findByIdentifier(clean)
        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Account not found or password incorrect."));
    if (!encoder.matches(password, farmer.getPasswordHash())) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "Phone/email or password is incorrect.");
    }
    return token(farmer);
  }

  /** Requests a DB + Redis persisted 6-digit OTP for LOGIN or RESET_PASSWORD via registered phone or email. */
  public Map<String, Object> requestOtp(String identifierInput, String emailInput, String purposeInput, String reqLang) {
    String lookup = blankToNull(identifierInput) != null ? blankToNull(identifierInput) : blankToNull(emailInput);
    if (lookup == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter your registered 10-digit mobile number or email.");
    }
    String purpose = "RESET_PASSWORD".equalsIgnoreCase(purposeInput) ? "RESET_PASSWORD" : "LOGIN";

    Farmer farmer = findByIdentifier(lookup)
        .orElseThrow(() -> new ApiException(
            HttpStatus.NOT_FOUND,
            "No registered farmer found for '" + lookup + "'. Please create an account first."));

    return issueOtpForFarmer(farmer, purpose, blankToNull(emailInput), reqLang);
  }

  /** Verifies OTP (DB + Redis) for LOGIN and returns JWT + farmer profile. */
  public Map<String, Object> verifyOtp(AuthController.OtpVerifyRequest req) {
    String lookup = blankToNull(req.identifier()) != null ? blankToNull(req.identifier()) : blankToNull(req.phone());
    String cleanOtp = req.otp() == null ? "" : req.otp().trim();
    if (lookup == null || !cleanOtp.matches("\\d{6}")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter your registered phone/email and 6-digit OTP.");
    }

    Farmer farmer = findByIdentifier(lookup)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No registered farmer account found."));

    verifyStoredOtp(farmer.getPhone(), "LOGIN", cleanOtp);
    return token(farmer);
  }

  /** Sends a password-reset OTP to the registered farmer's phone (SMS) & email. */
  public Map<String, Object> requestPasswordReset(String identifierInput, String reqLang) {
    String lookup = blankToNull(identifierInput);
    if (lookup == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter your registered 10-digit mobile number or email.");
    }
    Farmer farmer = findByIdentifier(lookup)
        .orElseThrow(() -> new ApiException(
            HttpStatus.NOT_FOUND,
            "No registered account matches '" + lookup + "'."));

    return issueOtpForFarmer(farmer, "RESET_PASSWORD", null, reqLang);
  }

  /** Verifies reset OTP, hashes and updates new password in Postgres, and dispatches security confirmation. */
  public Map<String, Object> resetPassword(AuthController.ResetPasswordRequest req) {
    String lookup = blankToNull(req.identifier());
    String cleanOtp = req.otp() == null ? "" : req.otp().trim();
    String newPass = req.newPassword() == null ? "" : req.newPassword();
    if (lookup == null || !cleanOtp.matches("\\d{6}") || newPass.length() < 6) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enter valid phone/email, 6-digit OTP, and password (6+ chars).");
    }

    Farmer farmer = findByIdentifier(lookup)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "No registered farmer account found."));

    verifyStoredOtp(farmer.getPhone(), "RESET_PASSWORD", cleanOtp);

    farmer.setPasswordHash(encoder.encode(newPass));
    farmers.save(farmer);

    String secLang = NotificationDispatcher.normalizeLang(farmer.getLanguage());
    String secSubject = switch (secLang) {
      case "mr" -> "शेतीसूत्र सुरक्षा सूचना: पासवर्ड बदलला";
      case "hi" -> "शेतीसूत्र सुरक्षा अलर्ट: पासवर्ड बदला गया";
      default -> "ShetiSutra Security Alert: Password Updated";
    };
    String secMsg = switch (secLang) {
      case "mr" -> "तुमच्या शेतीसूत्र खात्याचा पासवर्ड आता बदलला आहे. तुम्ही न केल्यास त्वरित पासवर्ड रीसेट करा.";
      case "hi" -> "आपके शेतीसूत्र खाते का पासवर्ड अभी अपडेट किया गया है। यदि यह आपने नहीं किया है, तो तुरंत पासवर्ड रीसेट करें।";
      default -> "Your ShetiSutra account password was just updated. If this was not you, reset your password immediately.";
    };
    if (dispatcher.hasLiveSmsProvider()) {
      dispatcher.sendSms(farmer.getId(), farmer.getPhone(), "SECURITY", secMsg);
    }
    if (dispatcher.hasLiveEmailProvider() && farmer.getEmail() != null) {
      dispatcher.sendRichEmail(
          farmer.getId(),
          farmer.getEmail(),
          "SECURITY",
          secSubject,
          secMsg,
          secLang,
          null,
          farmSummaryMap(farmer, secLang),
          farmer.getName());
    }

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("ok", true);
    out.put("message", "Password updated in database. Please sign in with your new password.");
    return out;
  }

  private Map<String, Object> issueOtpForFarmer(Farmer farmer, String purpose, String overrideEmail, String reqLang) {
    String targetEmail = overrideEmail != null ? overrideEmail : farmer.getEmail();
    String lang = blankToNull(reqLang) != null
        ? NotificationDispatcher.normalizeLang(reqLang)
        : NotificationDispatcher.normalizeLang(farmer.getLanguage());
    boolean canSms = dispatcher.hasLiveSmsProvider();
    boolean canEmail = dispatcher.hasLiveEmailProvider() && targetEmail != null;
    if (!canSms && !canEmail) {
      throw new ApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Live SMS/Email OTP delivery is not configured yet. Configure SMTP_USERNAME & SMTP_PASSWORD (Gmail App Password) or Twilio credentials in .env, or log in with Password.");
    }

    String keyPhone = farmer.getPhone();
    String rlKey = "otp:rl:" + keyPhone;
    try {
      Long reqCount = redis.opsForValue().increment(rlKey);
      if (reqCount != null && reqCount == 1L) {
        redis.expire(rlKey, RL_WINDOW);
      }
      if (reqCount != null && reqCount > MAX_OTP_PER_WINDOW) {
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many OTP requests. Please wait 10 minutes.");
      }
    } catch (ApiException ex) {
      throw ex;
    } catch (Exception ignored) {
      // Fallback gracefully to PostgreSQL otp_codes if Redis is briefly unavailable
    }

    String otp = String.format("%06d", random.nextInt(1_000_000));
    OtpCode record = new OtpCode();
    record.setIdentifier(keyPhone);
    record.setPurpose(purpose);
    record.setCode(otp);
    record.setExpiresAt(Instant.now().plus(OTP_TTL));
    otpCodes.save(record);

    try {
      redis.opsForValue().set("otp:" + purpose + ":" + keyPhone, otp, OTP_TTL);
    } catch (Exception ignored) {}

    boolean isReset = "RESET_PASSWORD".equals(purpose);
    String otpSubject = switch (lang) {
      case "mr" -> (isReset ? "शेतीसूत्र पासवर्ड रीसेट OTP: " : "शेतीसूत्र लॉगिन OTP: ") + otp;
      case "hi" -> (isReset ? "शेतीसूत्र पासवर्ड रीसेट OTP: " : "शेतीसूत्र लॉगिन OTP: ") + otp;
      default -> "ShetiSutra " + (isReset ? "Password Reset" : "Sign-In") + " OTP: " + otp;
    };
    String smsText = switch (lang) {
      case "mr" -> "शेतीसूत्र " + (isReset ? "पासवर्ड रीसेट" : "लॉगिन") + " OTP: " + otp + " (५ मिनिटे वैध).";
      case "hi" -> "शेतीसूत्र " + (isReset ? "पासवर्ड रीसेट" : "लॉगिन") + " OTP: " + otp + " (5 मिनट मान्य).";
      default -> "ShetiSutra " + (isReset ? "Password Reset" : "Sign-In") + " OTP: " + otp + " (valid for 5 min).";
    };
    String emailBody = switch (lang) {
      case "mr" -> "तुमचा शेतीसूत्र " + (isReset ? "पासवर्ड रीसेट" : "लॉगिन") + " पडताळणी कोड (OTP) खाली दिला आहे.\n"
          + "हा कोड पुढील ५ मिनिटांसाठी वैध आहे.";
      case "hi" -> "आपका शेतीसूत्र " + (isReset ? "पासवर्ड रीसेट" : "लॉगिन") + " सत्यापन कोड (OTP) नीचे दिया गया है।\n"
          + "यह कोड अगले 5 मिनट तक मान्य है।";
      default -> "Please use the one-time verification code below to complete your ShetiSutra "
          + (isReset ? "password reset" : "sign-in") + ".\nThis code expires in 5 minutes.";
    };

    List<String> channels = new ArrayList<>();
    boolean liveSent = false;

    if (canSms) {
      NotificationLog smsLog = dispatcher.sendSms(farmer.getId(), keyPhone, purpose, smsText);
      channels.add("SMS (" + smsLog.getStatus() + ")");
      if ("SENT_LIVE".equals(smsLog.getStatus())) {
        liveSent = true;
      }
    }

    if (canEmail) {
      NotificationLog emailLog = dispatcher.sendRichEmail(
          farmer.getId(),
          targetEmail,
          purpose,
          otpSubject,
          emailBody,
          lang,
          otp,
          null,
          farmer.getName());
      channels.add("EMAIL (" + emailLog.getStatus() + ")");
      if ("SENT_LIVE".equals(emailLog.getStatus())) {
        liveSent = true;
      }
    }

    if (!liveSent) {
      throw new ApiException(
          HttpStatus.BAD_GATEWAY,
          "OTP delivery failed via configured provider (" + String.join(", ", channels) + "). Check SMTP/Twilio credentials.");
    }

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("sent", true);
    out.put("purpose", purpose);
    out.put("phone", "******" + keyPhone.substring(Math.max(0, keyPhone.length() - 4)));
    out.put("email", maskEmail(targetEmail));
    out.put("expiresInSeconds", OTP_TTL.toSeconds());
    out.put("channels", channels);
    out.put("smsConfigured", dispatcher.hasLiveSmsProvider());
    out.put("emailConfigured", dispatcher.hasLiveEmailProvider());
    out.put("deliveryMode", "LIVE");
    if (!canSms && canEmail) {
      out.put("notice", "OTP delivered to your Gmail inbox (" + maskEmail(targetEmail) + "). Mobile SMS requires TWILIO_FROM_NUMBER in .env.");
    }
    return out;
  }

  private void verifyStoredOtp(String phoneKey, String purpose, String cleanOtp) {
    OtpCode dbOtp = otpCodes
        .findTopByIdentifierAndPurposeAndConsumedFalseOrderByCreatedAtDesc(phoneKey, purpose)
        .orElse(null);

    if (dbOtp != null) {
      if (Instant.now().isAfter(dbOtp.getExpiresAt())) {
        dbOtp.setConsumed(true);
        otpCodes.save(dbOtp);
        throw new ApiException(HttpStatus.UNAUTHORIZED, "OTP expired. Please request a new OTP.");
      }
      if (dbOtp.getAttempts() >= MAX_VERIFY_ATTEMPTS) {
        dbOtp.setConsumed(true);
        otpCodes.save(dbOtp);
        throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many wrong OTP attempts. Request a new OTP.");
      }
      if (!dbOtp.getCode().equals(cleanOtp)) {
        dbOtp.setAttempts(dbOtp.getAttempts() + 1);
        otpCodes.save(dbOtp);
        throw new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect OTP. Please try again.");
      }
      dbOtp.setConsumed(true);
      otpCodes.save(dbOtp);
      try {
        redis.delete("otp:" + purpose + ":" + phoneKey);
      } catch (Exception ignored) {}
      return;
    }

    // Fallback check in Redis if DB record missed
    String cached = redis.opsForValue().get("otp:" + purpose + ":" + phoneKey);
    if (cached == null || !cached.equals(cleanOtp)) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "OTP expired, invalid, or not requested.");
    }
    redis.delete("otp:" + purpose + ":" + phoneKey);
  }

  private Optional<Farmer> findByIdentifier(String raw) {
    String trimmed = raw.trim();
    if (trimmed.contains("@")) {
      return farmers.findByEmailIgnoreCase(trimmed);
    }
    String digits = trimmed.replaceAll("\\D", "");
    if (digits.length() > 10 && digits.startsWith("91")) {
      digits = digits.substring(digits.length() - 10);
    }
    return farmers.findByPhone(digits.isEmpty() ? trimmed : digits);
  }

  /** Sends an SMS + localized Email farm update to the logged-in farmer and stores delivery receipts in Postgres. */
  public Map<String, Object> sendFarmUpdate(AuthController.SendUpdateRequest req) {
    Farmer farmer = required();
    String category = blankToNull(req.category()) != null ? req.category().trim().toUpperCase() : "FARM_UPDATE";
    String lang = blankToNull(req.lang()) != null
        ? NotificationDispatcher.normalizeLang(req.lang())
        : NotificationDispatcher.normalizeLang(farmer.getLanguage());
    String crop = farmer.getPrimaryCrop() == null ? "crop" : farmer.getPrimaryCrop();
    String place = farmer.getDistrict() != null ? farmer.getDistrict() : farmer.getState();

    String subject = blankToNull(req.subject()) != null
        ? req.subject().trim()
        : switch (lang) {
          case "mr" -> "शेतीसूत्र दैनिक शेत सल्ला (" + crop.toUpperCase() + " • " + place + ")";
          case "hi" -> "शेतीसूत्र दैनिक कृषि सलाह (" + crop.toUpperCase() + " • " + place + ")";
          default -> "ShetiSutra Daily Farm Update (" + crop.toUpperCase() + " - " + place + ")";
        };

    String message = blankToNull(req.message()) != null
        ? req.message().trim()
        : localizedDailyAdviceText(farmer, lang);

    List<String> requested = req.channels() == null || req.channels().isEmpty()
        ? List.of("SMS", "WHATSAPP", "EMAIL")
        : req.channels().stream().map(String::toUpperCase).toList();

    boolean wantSms = requested.contains("SMS") && Boolean.TRUE.equals(farmer.getNotifySms());
    boolean wantWhatsapp = requested.contains("WHATSAPP") && Boolean.TRUE.equals(farmer.getNotifySms());
    boolean wantEmail = requested.contains("EMAIL") && Boolean.TRUE.equals(farmer.getNotifyEmail()) && farmer.getEmail() != null;
    if (!wantSms && !wantWhatsapp && !wantEmail) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Enable SMS or Email updates (and add a valid email) in your alert settings.");
    }

    boolean canLiveSms = wantSms && dispatcher.hasLiveSmsProvider();
    boolean canLiveWhatsapp = wantWhatsapp && dispatcher.hasLiveWhatsappProvider();
    boolean canLiveEmail = wantEmail && dispatcher.hasLiveEmailProvider();
    if (!canLiveSms && !canLiveWhatsapp && !canLiveEmail) {
      throw new ApiException(
          HttpStatus.SERVICE_UNAVAILABLE,
          "Live SMS/WhatsApp push requires TWILIO_FROM_NUMBER or TWILIO_WHATSAPP_FROM in .env, or enable Email alerts (Gmail SMTP is active).");
    }

    List<Map<String, Object>> results = new ArrayList<>();
    if (canLiveSms) {
      NotificationLog sms = dispatcher.sendSms(farmer.getId(), farmer.getPhone(), category, message);
      results.add(logView(sms));
    }
    if (canLiveWhatsapp) {
      NotificationLog wa = dispatcher.sendWhatsapp(farmer.getId(), farmer.getPhone(), category, message);
      results.add(logView(wa));
    }
    if (canLiveEmail) {
      NotificationLog email = dispatcher.sendRichEmail(
          farmer.getId(),
          farmer.getEmail(),
          category,
          subject,
          message,
          lang,
          null,
          farmSummaryMap(farmer, lang),
          farmer.getName());
      results.add(logView(email));
    }

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("ok", true);
    out.put("language", lang);
    out.put("liveSmsConfigured", dispatcher.hasLiveSmsProvider());
    out.put("liveWhatsappConfigured", dispatcher.hasLiveWhatsappProvider());
    out.put("liveEmailConfigured", dispatcher.hasLiveEmailProvider());
    if (!dispatcher.hasLiveSmsProvider() && !dispatcher.hasLiveWhatsappProvider()) {
      out.put("notice", "Sent via Email. For direct Twilio SMS/WhatsApp push, set TWILIO_FROM_NUMBER or TWILIO_WHATSAPP_FROM in .env — or click 'Send via WhatsApp App' right here.");
    }
    out.put("dispatches", results);
    return out;
  }

  /** Automated daily farm morning digest at 07:00 AM IST guarded by Redis lock across scaled replicas. */
  @Scheduled(cron = "0 0 7 * * *", zone = "Asia/Kolkata")
  public void sendScheduledDailyFarmAlerts() {
    String lockKey = "sched:daily-farm-alert:" + LocalDate.now();
    try {
      Boolean acquired = redis.opsForValue().setIfAbsent(lockKey, "1", Duration.ofHours(20));
      if (!Boolean.TRUE.equals(acquired)) {
        return;
      }
    } catch (Exception ignored) {
      return;
    }

    if (!dispatcher.hasLiveEmailProvider() && !dispatcher.hasLiveSmsProvider()) {
      return;
    }

    for (Farmer farmer : farmers.findAll()) {
      String lang = NotificationDispatcher.normalizeLang(farmer.getLanguage());
      String crop = farmer.getPrimaryCrop() == null ? "crop" : farmer.getPrimaryCrop();
      String place = farmer.getDistrict() != null ? farmer.getDistrict() : farmer.getState();
      String subj = switch (lang) {
        case "mr" -> "शेतीसूत्र सकाळचा स्वयंचलित शेत अहवाल (" + crop.toUpperCase() + ")";
        case "hi" -> "शेतीसूत्र सुबह का स्वचालित कृषि अलर्ट (" + crop.toUpperCase() + ")";
        default -> "ShetiSutra Automated Morning Advisory (" + crop.toUpperCase() + " - " + place + ")";
      };
      String body = localizedDailyAdviceText(farmer, lang);
      CompletableFuture.runAsync(() -> {
        try {
          if (dispatcher.hasLiveEmailProvider() && Boolean.TRUE.equals(farmer.getNotifyEmail()) && farmer.getEmail() != null) {
            dispatcher.sendRichEmail(
                farmer.getId(),
                farmer.getEmail(),
                "AUTO_DAILY",
                subj,
                body,
                lang,
                null,
                farmSummaryMap(farmer, lang),
                farmer.getName());
          }
          if (dispatcher.hasLiveSmsProvider() && Boolean.TRUE.equals(farmer.getNotifySms())) {
            dispatcher.sendSms(farmer.getId(), farmer.getPhone(), "AUTO_DAILY", body);
          }
        } catch (Exception ignored) {
        }
      });
    }
  }

  public List<Map<String, Object>> listDocuments() {
    Farmer farmer = required();
    return farmerDocs.findTop25ByFarmerIdOrderByCreatedAtDesc(farmer.getId()).stream()
        .map(AuthService::docView)
        .toList();
  }

  public Map<String, Object> saveDocument(AuthController.DocumentSaveRequest req) {
    Farmer farmer = required();
    String docType = blankToNull(req.docType()) != null ? req.docType().trim() : "Farm Document";
    String fileName = blankToNull(req.fileName()) != null ? req.fileName().trim() : "document.jpg";

    FarmerDocument doc = new FarmerDocument();
    doc.setFarmerId(farmer.getId());
    doc.setDocType(docType.length() > 95 ? docType.substring(0, 95) : docType);
    doc.setFileName(fileName.length() > 175 ? fileName.substring(0, 175) : fileName);
    doc.setAadhaarMasked(blankToNull(req.aadhaarMasked()));
    doc.setPanMasked(blankToNull(req.panMasked()));
    doc.setSurveyOrGatNumber(blankToNull(req.surveyOrGatNumber()));
    doc.setBankIfsc(blankToNull(req.bankIfsc()));
    doc.setBankAccountMasked(blankToNull(req.bankAccountMasked()));
    doc.setLandArea(blankToNull(req.landArea()));
    doc.setHolderName(blankToNull(req.holderName()) != null ? req.holderName().trim() : farmer.getName());
    String snippet = blankToNull(req.rawSnippet());
    doc.setRawSnippet(snippet != null && snippet.length() > 490 ? snippet.substring(0, 490) : snippet);
    String preview = blankToNull(req.previewDataUrl());
    // Cap inline preview length (~350KB data URL) to protect DB memory/rows
    if (preview != null && preview.startsWith("data:image/") && preview.length() <= 450_000) {
      doc.setPreviewDataUrl(preview);
    }
    doc.setVerifiedByOcr(true);
    FarmerDocument saved = farmerDocs.save(doc);

    // Sync extracted verified document identifiers onto Farmer profile for instant auto-fetch
    boolean profileChanged = false;
    if (doc.getAadhaarMasked() != null) { farmer.setAadhaarMasked(doc.getAadhaarMasked()); profileChanged = true; }
    if (doc.getPanMasked() != null) { farmer.setPanMasked(doc.getPanMasked()); profileChanged = true; }
    if (doc.getSurveyOrGatNumber() != null) { farmer.setSurveyOrGatNumber(doc.getSurveyOrGatNumber()); profileChanged = true; }
    if (doc.getBankIfsc() != null) { farmer.setBankIfsc(doc.getBankIfsc()); profileChanged = true; }
    if (doc.getBankAccountMasked() != null) { farmer.setBankAccountMasked(doc.getBankAccountMasked()); profileChanged = true; }
    if (profileChanged) {
      farmers.save(farmer);
    }

    // Async confirmation email / notification for end-user transparency & security
    String lang = NotificationDispatcher.normalizeLang(farmer.getLanguage());
    CompletableFuture.runAsync(() -> {
      try {
        if (dispatcher.hasLiveEmailProvider() && Boolean.TRUE.equals(farmer.getNotifyEmail()) && farmer.getEmail() != null) {
          String subj = switch (lang) {
            case "mr" -> "शेतीसूत्र कागदपत्र व्हॉल्ट: कागदपत्र जतन झाले";
            case "hi" -> "शेतीसूत्र दस्तावेज़ वॉल्ट: दस्तावेज़ सुरक्षित सहेजा गया";
            default -> "ShetiSutra Document Vault: Verified Document Saved";
          };
          String txt = switch (lang) {
            case "mr" -> "तुमचे '" + doc.getDocType() + "' (" + doc.getFileName()
                + ") कागदपत्र शेतीसूत्र प्रोफाइल व्हॉल्टमध्ये जतन झाले आहे. आता सर्व सरकारी योजना अर्जांत तपशील आपोआप भरेल.";
            case "hi" -> "आपका '" + doc.getDocType() + "' (" + doc.getFileName()
                + ") दस्तावेज़ शेतीसूत्र प्रोफ़ाइल वॉल्ट में सुरक्षित सहेजा गया है। सभी सरकारी योजना फ़ॉर्म अब स्वतः भर जाएंगे।";
            default -> "Your document '" + doc.getDocType() + "' (" + doc.getFileName()
                + ") is now securely saved in your ShetiSutra Profile Vault for 1-click government scheme auto-fill.";
          };
          dispatcher.sendRichEmail(
              farmer.getId(),
              farmer.getEmail(),
              "DOCUMENT_VAULT",
              subj,
              txt,
              lang,
              null,
              farmSummaryMap(farmer, lang),
              farmer.getName());
        }
      } catch (Exception ignored) {}
    });

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("document", docView(saved));
    out.put("farmer", view(farmer));
    return out;
  }

  public Map<String, Object> deleteDocument(Long id) {
    Farmer farmer = required();
    FarmerDocument doc = farmerDocs.findByIdAndFarmerId(id, farmer.getId())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));
    farmerDocs.delete(doc);
    return Map.of("deleted", true, "id", id);
  }

  /** Lists registered farmers with non-sensitive profile & phone metadata for Admin WhatsApp preparation. */
  public List<Map<String, Object>> listFarmersForAdmin() {
    required();
    return farmers.findAll().stream()
        .sorted((a, b) -> Long.compare(b.getId(), a.getId()))
        .map(f -> {
          Map<String, Object> m = new LinkedHashMap<>();
          m.put("id", f.getId());
          m.put("name", f.getName());
          m.put("phone", f.getPhone());
          m.put("district", f.getDistrict());
          m.put("village", f.getVillage());
          m.put("state", f.getState());
          m.put("primaryCrop", f.getPrimaryCrop());
          m.put("farmAreaAcres", f.getFarmAreaAcres());
          m.put("language", f.getLanguage());
          return m;
        })
        .toList();
  }

  /**
   * Prepares a Click-to-Chat WhatsApp URL for a registered farmer without auto-sending.
   * Explicitly records status PREPARED_NOT_SENT because delivery only happens if admin sends in WhatsApp.
   */
  public Map<String, Object> prepareAdminWhatsappDraft(AuthController.AdminWhatsappPrepareRequest req) {
    Farmer operator = required();
    if (req == null || req.farmerId() == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Please select a registered farmer.");
    }
    Farmer target = farmers.findById(req.farmerId())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Selected farmer was not found."));
    String cleanMessage = blankToNull(req.message());
    if (cleanMessage == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Message text cannot be empty.");
    }
    String rawDigits = target.getPhone() == null ? "" : target.getPhone().replaceAll("\\D", "");
    if (rawDigits.length() < 10) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "Selected farmer does not have a valid 10-digit mobile number.");
    }
    String waDigits = rawDigits.length() == 10 ? "91" + rawDigits : rawDigits;
    String encoded = URLEncoder.encode(cleanMessage, StandardCharsets.UTF_8).replace("+", "%20");
    String preparedUrl = "https://wa.me/" + waDigits + "?text=" + encoded;

    String cleanCategory = blankToNull(req.category()) != null ? req.category().trim().toUpperCase() : "FARM_UPDATE";
    if (cleanCategory.length() > 30) {
      cleanCategory = cleanCategory.substring(0, 30);
    }
    String lang = NotificationDispatcher.normalizeLang(
        blankToNull(req.lang()) != null ? req.lang() : target.getLanguage());

    NotificationLog log = new NotificationLog();
    log.setFarmerId(target.getId());
    log.setPhone(target.getPhone());
    log.setChannel("WHATSAPP");
    log.setCategory(cleanCategory);
    log.setSubject("Admin Draft (Not Delivered)");
    log.setMessage(cleanMessage);
    log.setStatus("PREPARED_NOT_SENT");
    log.setProviderInfo("Click-to-Chat draft prepared by farmer #" + operator.getId());
    NotificationLog saved = logs.save(log);

    Map<String, Object> out = new LinkedHashMap<>();
    out.put("ok", true);
    out.put("logId", saved.getId());
    out.put("farmerId", target.getId());
    out.put("farmerName", target.getName());
    out.put("phone", target.getPhone());
    out.put("whatsappDigits", waDigits);
    out.put("category", cleanCategory);
    out.put("language", lang);
    out.put("message", cleanMessage);
    out.put("preparedUrl", preparedUrl);
    out.put("delivered", false);
    out.put("status", "PREPARED_NOT_SENT");
    out.put("warning", "Draft prepared ONLY. This message is NOT delivered until you press Send inside WhatsApp.");
    return out;
  }

  private String localizedDailyAdviceText(Farmer farmer, String lang) {
    String crop = farmer.getPrimaryCrop() == null ? "onion" : farmer.getPrimaryCrop();
    String place = farmer.getDistrict() != null ? farmer.getDistrict() : farmer.getState();
    String acres = String.valueOf(farmer.getFarmAreaAcres());
    String irr = farmer.getIrrigationMethod() == null ? "drip" : farmer.getIrrigationMethod();
    return switch (lang) {
      case "mr" -> "आजची शेती सूचना (" + crop + ", " + acres + " एकर, " + place + "):\n"
          + "• सिंचन (" + irr + "): हवामान आणि पावसाची शक्यता पाहून पाणी द्या.\n"
          + "• कीड व रोग: पानांच्या तळाशी तपासा आणि गरजेनुसार फवारणीसाठी शेतीसूत्र फवारणी वेळ पहा.\n"
          + "• बाजारभाव व सरकारी योजना फॉर्म शेतीसूत्र पोर्टलवर तयार आहेत.";
      case "hi" -> "आज की कृषि सलाह (" + crop + ", " + acres + " एकड़, " + place + "):\n"
          + "• सिंचाई (" + irr + "): मौसम व बारिश के अनुसार ही पानी चलाएँ।\n"
          + "• रोग व कीट: पत्तियों की जाँच करें और शांत हवा में ही छिड़काव करें।\n"
          + "• मंडी भाव अनुमान व सरकारी योजना फ़ॉर्म शेतीसूत्र पर तैयार हैं।";
      default -> "Today's Farm Advisory (" + crop + ", " + acres + " acres, " + place + "):\n"
          + "• Irrigation (" + irr + "): Check soil moisture and upcoming rain probability before running pumps.\n"
          + "• Crop Protection: Inspect lower leaves early morning and spray only in low wind.\n"
          + "• AI Mandi Estimates and your Saved Profile Scheme Forms are ready in ShetiSutra.";
    };
  }

  private Map<String, String> farmSummaryMap(Farmer f, String lang) {
    Map<String, String> m = new LinkedHashMap<>();
    String place = ((f.getVillage() != null ? f.getVillage() + ", " : "") + (f.getDistrict() != null ? f.getDistrict() : f.getState()));
    if ("mr".equals(lang)) {
      m.put("शेतकरी नाव", f.getName());
      m.put("प्रमुख पीक", f.getPrimaryCrop());
      m.put("क्षेत्रफळ", f.getFarmAreaAcres() + " एकर");
      m.put("सिंचन व माती", (f.getIrrigationMethod() == null ? "drip" : f.getIrrigationMethod()) + " / " + (f.getSoilType() == null ? "loam" : f.getSoilType()));
      m.put("गाव / जिल्हा", place);
      if (f.getSurveyOrGatNumber() != null) m.put("७/१२ गट क्र.", f.getSurveyOrGatNumber());
      if (f.getBankIfsc() != null) m.put("बँक IFSC", f.getBankIfsc());
    } else if ("hi".equals(lang)) {
      m.put("किसान का नाम", f.getName());
      m.put("मुख्य फसल", f.getPrimaryCrop());
      m.put("भूमि क्षेत्र", f.getFarmAreaAcres() + " एकड़");
      m.put("सिंचाई व मिट्टी", (f.getIrrigationMethod() == null ? "drip" : f.getIrrigationMethod()) + " / " + (f.getSoilType() == null ? "loam" : f.getSoilType()));
      m.put("गाँव / जिला", place);
      if (f.getSurveyOrGatNumber() != null) m.put("7/12 खाता/गट नं.", f.getSurveyOrGatNumber());
      if (f.getBankIfsc() != null) m.put("बैंक IFSC", f.getBankIfsc());
    } else {
      m.put("Farmer Name", f.getName());
      m.put("Primary Crop", f.getPrimaryCrop());
      m.put("Farm Area", f.getFarmAreaAcres() + " Acres");
      m.put("Irrigation / Soil", (f.getIrrigationMethod() == null ? "drip" : f.getIrrigationMethod()) + " / " + (f.getSoilType() == null ? "loam" : f.getSoilType()));
      m.put("Location", place);
      if (f.getSurveyOrGatNumber() != null) m.put("7/12 Survey/Gat No.", f.getSurveyOrGatNumber());
      if (f.getBankIfsc() != null) m.put("Bank IFSC", f.getBankIfsc());
    }
    return m;
  }

  public List<Map<String, Object>> notificationHistory() {
    Farmer farmer = required();
    return logs.findTop25ByFarmerIdOrderByCreatedAtDesc(farmer.getId()).stream()
        .map(AuthService::logView)
        .toList();
  }

  public Map<String, Object> me() {
    return view(required());
  }

  public Map<String, Object> update(AuthController.ProfileRequest req) {
    Farmer farmer = required();
    apply(
        farmer,
        req.name(),
        req.email(),
        req.language(),
        req.state(),
        req.district(),
        req.village(),
        req.latitude(),
        req.longitude(),
        req.farmAreaAcres(),
        req.primaryCrop(),
        req.soilType(),
        req.irrigationMethod(),
        req.waterSource(),
        req.plantingMethod(),
        req.cropVariety(),
        req.sowingDate(),
        req.activeCrops(),
        req.boundaryGeoJson(),
        req.notifySms(),
        req.notifyEmail());
    return view(farmers.save(farmer));
  }

  private Farmer required() {
    return farmers.findById(CurrentUser.id())
        .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sign in required"));
  }

  private void apply(
      Farmer farmer,
      String name,
      String email,
      String language,
      String state,
      String district,
      String village,
      Double latitude,
      Double longitude,
      Double acres,
      String crop,
      String soilType,
      String irrigationMethod,
      String waterSource,
      String plantingMethod,
      String cropVariety,
      LocalDate sowingDate,
      String activeCrops,
      String boundaryGeoJson,
      Boolean notifySms,
      Boolean notifyEmail) {
    if (name != null && !name.isBlank()) farmer.setName(name.trim());
    if (email != null) farmer.setEmail(blankToNull(email));
    if (language != null && !language.isBlank()) farmer.setLanguage(language);
    if (state != null && !state.isBlank()) farmer.setState(state);
    if (district != null) farmer.setDistrict(blankToNull(district));
    if (village != null) farmer.setVillage(blankToNull(village));
    if (latitude != null) farmer.setLatitude(latitude);
    if (longitude != null) farmer.setLongitude(longitude);
    if (acres != null && acres > 0) farmer.setFarmAreaAcres(acres);
    if (crop != null && !crop.isBlank()) farmer.setPrimaryCrop(crop.trim().toLowerCase());
    if (soilType != null && !soilType.isBlank()) farmer.setSoilType(soilType.trim().toLowerCase());
    if (irrigationMethod != null && !irrigationMethod.isBlank()) {
      farmer.setIrrigationMethod(irrigationMethod.trim().toLowerCase());
    }
    if (waterSource != null && !waterSource.isBlank()) {
      farmer.setWaterSource(waterSource.trim().toLowerCase());
    }
    if (plantingMethod != null && !plantingMethod.isBlank()) {
      farmer.setPlantingMethod(plantingMethod.trim().toLowerCase());
    }
    if (cropVariety != null) farmer.setCropVariety(blankToNull(cropVariety));
    if (sowingDate != null) farmer.setSowingDate(sowingDate);
    if (activeCrops != null && !activeCrops.isBlank()) farmer.setActiveCrops(activeCrops.trim());
    if (boundaryGeoJson != null) farmer.setBoundaryGeoJson(blankToNull(boundaryGeoJson));
    if (notifySms != null) farmer.setNotifySms(notifySms);
    if (notifyEmail != null) farmer.setNotifyEmail(notifyEmail);
  }

  private String blankToNull(String value) {
    return value == null || value.isBlank() ? null : value.trim();
  }

  private String maskEmail(String email) {
    if (email == null || !email.contains("@")) return null;
    int idx = email.indexOf('@');
    if (idx <= 2) return "***" + email.substring(idx);
    return email.substring(0, 2) + "***" + email.substring(idx);
  }

  private Map<String, Object> token(Farmer farmer) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("token", jwt.generate(farmer.getId(), farmer.getPhone(), farmer.getName(), farmer.getLanguage()));
    body.put("farmer", view(farmer));
    return body;
  }

  public static Map<String, Object> view(Farmer farmer) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("id", farmer.getId());
    body.put("name", farmer.getName());
    body.put("phone", farmer.getPhone());
    body.put("email", farmer.getEmail());
    body.put("notifySms", farmer.getNotifySms());
    body.put("notifyEmail", farmer.getNotifyEmail());
    body.put("language", farmer.getLanguage());
    body.put("state", farmer.getState());
    body.put("district", farmer.getDistrict());
    body.put("village", farmer.getVillage());
    body.put("latitude", farmer.getLatitude());
    body.put("longitude", farmer.getLongitude());
    body.put("farmAreaAcres", farmer.getFarmAreaAcres());
    body.put("primaryCrop", farmer.getPrimaryCrop());
    body.put("soilType", farmer.getSoilType() == null ? "loam" : farmer.getSoilType());
    body.put("irrigationMethod", farmer.getIrrigationMethod() == null ? "drip" : farmer.getIrrigationMethod());
    body.put("waterSource", farmer.getWaterSource() == null ? "borewell" : farmer.getWaterSource());
    body.put("plantingMethod", farmer.getPlantingMethod() == null ? "transplanting" : farmer.getPlantingMethod());
    body.put("cropVariety", farmer.getCropVariety());
    body.put("sowingDate", farmer.getSowingDate() == null ? null : farmer.getSowingDate().toString());
    body.put("activeCrops", farmer.getActiveCrops() == null ? farmer.getPrimaryCrop() : farmer.getActiveCrops());
    body.put("boundaryGeoJson", farmer.getBoundaryGeoJson());
    body.put("aadhaarMasked", farmer.getAadhaarMasked());
    body.put("panMasked", farmer.getPanMasked());
    body.put("surveyOrGatNumber", farmer.getSurveyOrGatNumber());
    body.put("bankIfsc", farmer.getBankIfsc());
    body.put("bankAccountMasked", farmer.getBankAccountMasked());
    return body;
  }

  public static Map<String, Object> docView(FarmerDocument doc) {
    Map<String, Object> m = new LinkedHashMap<>();
    m.put("id", doc.getId());
    m.put("docType", doc.getDocType());
    m.put("fileName", doc.getFileName());
    m.put("aadhaarMasked", doc.getAadhaarMasked());
    m.put("panMasked", doc.getPanMasked());
    m.put("surveyOrGatNumber", doc.getSurveyOrGatNumber());
    m.put("bankIfsc", doc.getBankIfsc());
    m.put("bankAccountMasked", doc.getBankAccountMasked());
    m.put("landArea", doc.getLandArea());
    m.put("holderName", doc.getHolderName());
    m.put("rawSnippet", doc.getRawSnippet());
    m.put("previewDataUrl", doc.getPreviewDataUrl());
    m.put("verifiedByOcr", doc.getVerifiedByOcr());
    m.put("createdAt", doc.getCreatedAt().toString());
    return m;
  }

  public static Map<String, Object> logView(NotificationLog log) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("id", log.getId());
    body.put("channel", log.getChannel());
    body.put("category", log.getCategory());
    body.put("subject", log.getSubject());
    body.put("message", log.getMessage());
    body.put("status", log.getStatus());
    body.put("providerInfo", log.getProviderInfo());
    body.put("createdAt", log.getCreatedAt().toString());
    return body;
  }
}
