package com.shetisutra.auth;

import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Map;
import java.util.Properties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/**
 * Dispatches richly formatted multilingual HTML SMTP Emails (Marathi / Hindi / English),
 * recording every delivery attempt in PostgreSQL notification_logs.
 */
@Service
public class NotificationDispatcher {
  private static final Logger log = LoggerFactory.getLogger(NotificationDispatcher.class);

  private final NotificationLogRepository logs;

  private final String smtpHost;
  private final int smtpPort;
  private final String smtpUsername;
  private final String smtpPassword;
  private final String smtpFrom;

  public NotificationDispatcher(
      NotificationLogRepository logs,
      @Value("${shetisutra.notifications.smtp-host:}") String smtpHost,
      @Value("${shetisutra.notifications.smtp-port:587}") int smtpPort,
      @Value("${shetisutra.notifications.smtp-username:}") String smtpUsername,
      @Value("${shetisutra.notifications.smtp-password:}") String smtpPassword,
      @Value("${shetisutra.notifications.smtp-from:alerts@shetisutra.in}") String smtpFrom) {
    this.logs = logs;
    this.smtpHost = smtpHost == null ? "" : smtpHost.trim();
    this.smtpPort = smtpPort;
    this.smtpUsername = smtpUsername == null ? "" : smtpUsername.trim();
    this.smtpPassword = smtpPassword == null ? "" : smtpPassword.trim();
    this.smtpFrom = smtpFrom == null || smtpFrom.isBlank() ? "alerts@shetisutra.in" : smtpFrom.trim();
  }

  public boolean hasLiveEmailProvider() {
    return !smtpHost.isEmpty() && !smtpUsername.isEmpty() && !smtpPassword.isEmpty();
  }

  public NotificationLog sendEmail(Long farmerId, String email, String category, String subject, String message) {
    return sendRichEmail(farmerId, email, category, subject, message, "en", null, null, null);
  }

  public NotificationLog sendRichEmail(
      Long farmerId,
      String email,
      String category,
      String subject,
      String plainMessage,
      String language,
      String otpHighlight,
      Map<String, String> farmFacts,
      String farmerName) {
    return sendRichEmail(farmerId, email, category, subject, plainMessage, language, otpHighlight, farmFacts, farmerName, null);
  }

  public NotificationLog sendRichEmail(
      Long farmerId,
      String email,
      String category,
      String subject,
      String plainMessage,
      String language,
      String otpHighlight,
      Map<String, String> farmFacts,
      String farmerName,
      String dedupKey) {
    if (dedupKey != null && farmerId != null && logs.existsByFarmerIdAndDedupKey(farmerId, dedupKey)) {
      return null;
    }
    NotificationLog entry = new NotificationLog();
    entry.setFarmerId(farmerId);
    entry.setEmail(email);
    entry.setChannel("EMAIL");
    entry.setCategory(category);
    entry.setSubject(subject);
    entry.setMessage(plainMessage);
    entry.setDedupKey(dedupKey);

    if (email == null || email.isBlank()) {
      entry.setStatus("SKIPPED");
      entry.setProviderInfo("No email registered on farmer profile");
      return logs.save(entry);
    }

    String lang = normalizeLang(language);

    try {
      if (hasLiveEmailProvider()) {
        JavaMailSenderImpl mailSender = new JavaMailSenderImpl();
        mailSender.setHost(smtpHost);
        mailSender.setPort(smtpPort);
        mailSender.setUsername(smtpUsername);
        mailSender.setPassword(smtpPassword);
        mailSender.setDefaultEncoding("UTF-8");
        Properties props = mailSender.getJavaMailProperties();
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.starttls.enable", "true");
        props.put("mail.smtp.ssl.protocols", "TLSv1.2 TLSv1.3");
        props.put("mail.smtp.ssl.trust", smtpHost);
        props.put("mail.smtp.connectiontimeout", "12000");
        props.put("mail.smtp.timeout", "12000");
        props.put("mail.smtp.writetimeout", "12000");
        props.put("mail.smtp.quitwait", "false");

        String htmlBody = buildHtmlEmail(lang, category, subject, plainMessage, otpHighlight, farmFacts, farmerName);
        Exception lastEx = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
          try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, true, "UTF-8");
            helper.setFrom(smtpFrom, "ShetiSutra Smart Farming");
            helper.setTo(email.trim());
            helper.setSubject(subject);
            helper.setText(plainMessage, htmlBody);
            mailSender.send(mime);
            lastEx = null;
            break;
          } catch (Exception attemptEx) {
            lastEx = attemptEx;
            if (attempt < 2) {
              Thread.sleep(1200);
            }
          }
        }
        if (lastEx != null) {
          throw lastEx;
        }
        entry.setStatus("SENT_LIVE");
        entry.setProviderInfo("SMTP HTML (" + lang + ", " + smtpHost + ")");
      } else {
        entry.setStatus("FAILED");
        entry.setProviderInfo("Live Email requires SMTP_HOST, SMTP_USERNAME and SMTP_PASSWORD in .env");
        log.warn("[EMAIL NOT SENT] Live SMTP provider not configured for to={} subj={}", email, subject);
      }
    } catch (Exception ex) {
      entry.setStatus("FAILED");
      entry.setProviderInfo("SMTP error: " + ex.getMessage());
      log.warn("Email send failed for {}: {}", email, ex.getMessage());
    }
    return logs.save(entry);
  }

  /**
   * Saves a deduplicated in-app + optional email reminder.
   * Returns null if a notification with the same dedupKey was already recorded for this farmer.
   */
  public NotificationLog dispatchDeduplicatedReminder(
      Long farmerId,
      String email,
      boolean notifyEmail,
      String category,
      String subject,
      String message,
      String lang,
      Map<String, String> farmFacts,
      String farmerName,
      String dedupKey) {
    if (dedupKey != null && farmerId != null && logs.existsByFarmerIdAndDedupKey(farmerId, dedupKey)) {
      return null;
    }
    if (notifyEmail && email != null && !email.isBlank() && hasLiveEmailProvider()) {
      return sendRichEmail(farmerId, email, category, subject, message, lang, null, farmFacts, farmerName, dedupKey);
    }
    NotificationLog inApp = new NotificationLog();
    inApp.setFarmerId(farmerId);
    inApp.setEmail(email);
    inApp.setChannel("IN_APP");
    inApp.setCategory(category);
    inApp.setSubject(subject);
    inApp.setMessage(message);
    inApp.setDedupKey(dedupKey);
    inApp.setStatus("SENT_LIVE");
    inApp.setProviderInfo("Automated Farm Reminder (" + normalizeLang(lang) + ")");
    return logs.save(inApp);
  }

  private String buildHtmlEmail(
      String lang,
      String category,
      String subject,
      String plainMessage,
      String otpHighlight,
      Map<String, String> farmFacts,
      String farmerName) {
    String brandTag = switch (lang) {
      case "mr" -> "शेतीसूत्र स्मार्ट कृषी साथी";
      case "hi" -> "शेतीसूत्र स्मार्ट कृषि साथी";
      default -> "ShetiSutra Smart Farming Companion";
    };
    String greeting = switch (lang) {
      case "mr" -> "नमस्कार " + htmlEsc(farmerName == null ? "शेतकरी बंधू" : farmerName) + ",";
      case "hi" -> "नमस्ते " + htmlEsc(farmerName == null ? "किसान भाई" : farmerName) + ",";
      default -> "Namaste " + htmlEsc(farmerName == null ? "Farmer" : farmerName) + ",";
    };
    String safetyNote = switch (lang) {
      case "mr" -> "सुरक्षा सूचना: तुमचा OTP किंवा पासवर्ड कोणाशीही शेअर करू नका. शेतीसूत्र कधीही फोनवरून पिन मागत नाही.";
      case "hi" -> "सुरक्षा सूचना: अपना OTP या पासवर्ड किसी के साथ साझा न करें। शेतीसूत्र कभी भी कॉल पर पिन नहीं माँगता।";
      default -> "Security Reminder: Never share your OTP or password with anyone. ShetiSutra never asks for credentials by phone.";
    };
    String footerCta = switch (lang) {
      case "mr" -> "शेतीसूत्र वेब पोर्टल उघडा • हवामान, बाजारभाव व योजना सल्ला पहा";
      case "hi" -> "शेतीसूत्र पोर्टल खोलें • मौसम, मंडी भाव व योजना जानकारी देखें";
      default -> "Open ShetiSutra Portal • Weather, AI Mandi Prices & Profile Scheme Vault";
    };
    String tableHeading = switch (lang) {
      case "mr" -> "तुमच्या शेताचा सद्य तपशील";
      case "hi" -> "आपके खेत का सारांश";
      default -> "Your Farm Telemetry Summary";
    };
    String otpHeading = switch (lang) {
      case "mr" -> "एक-वेळचा सुरक्षा कोड (OTP) — ५ मिनिटे वैध";
      case "hi" -> "वन-टाइम सुरक्षा कोड (OTP) — 5 मिनट मान्य";
      default -> "One-Time Verification Code (Valid for 5 minutes)";
    };

    StringBuilder sb = new StringBuilder();
    sb.append("<!DOCTYPE html><html lang=\"").append(lang).append("\"><head><meta charset=\"UTF-8\">")
        .append("<meta name=\"viewport\" content=\"width=device-width,initial-scale=1.0\"></head>")
        .append("<body style=\"margin:0;padding:0;background-color:#070d09;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;\">")
        .append("<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"padding:24px 12px;\"><tr><td align=\"center\">")
        .append("<table role=\"presentation\" width=\"100%\" style=\"max-width:600px;background-color:#0b160f;border:1px solid #1b4328;border-radius:10px;overflow:hidden;\">")
        // Header
        .append("<tr><td style=\"background:linear-gradient(135deg,#071b0f 0%,#144525 100%);padding:22px 24px;border-bottom:2px solid #a5f02f;\">")
        .append("<div style=\"font-size:11px;font-weight:700;letter-spacing:1.2px;color:#a5f02f;text-transform:uppercase;\">")
        .append(htmlEsc(brandTag)).append(" • ").append(htmlEsc(category == null ? "ALERT" : category))
        .append("</div>")
        .append("<h1 style=\"margin:6px 0 0;font-size:20px;line-height:1.3;color:#ffffff;\">").append(htmlEsc(subject)).append("</h1>")
        .append("</td></tr>")
        // Body
        .append("<tr><td style=\"padding:24px;color:#dce9df;font-size:14px;line-height:1.65;\">")
        .append("<p style=\"margin:0 0 12px;font-weight:700;color:#ffffff;\">").append(greeting).append("</p>")
        .append("<div style=\"background-color:#060c08;border:1px solid #183a24;border-radius:8px;padding:16px;color:#e6f2e9;white-space:pre-line;\">")
        .append(htmlEsc(plainMessage).replace("\n", "<br>"))
        .append("</div>");

    if (otpHighlight != null && !otpHighlight.isBlank()) {
      sb.append("<div style=\"margin-top:18px;background-color:#112819;border:2px dashed #a5f02f;border-radius:8px;padding:16px;text-align:center;\">")
          .append("<div style=\"font-size:12px;color:#a5f02f;font-weight:700;margin-bottom:6px;\">").append(otpHeading).append("</div>")
          .append("<div style=\"font-size:32px;letter-spacing:8px;font-weight:900;color:#ffffff;\">").append(htmlEsc(otpHighlight)).append("</div>")
          .append("</div>");
    }

    if (farmFacts != null && !farmFacts.isEmpty()) {
      sb.append("<div style=\"margin-top:18px;\">")
          .append("<div style=\"font-size:12px;font-weight:800;text-transform:uppercase;color:#a5f02f;margin-bottom:8px;\">")
          .append(tableHeading).append("</div>")
          .append("<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" style=\"border-collapse:collapse;border:1px solid #183a24;\">");
      for (Map.Entry<String, String> row : farmFacts.entrySet()) {
        if (row.getValue() == null || row.getValue().isBlank()) continue;
        sb.append("<tr>")
            .append("<td style=\"padding:8px 12px;border-bottom:1px solid #132e1d;font-size:12px;color:#93b09c;width:40%;\">").append(htmlEsc(row.getKey())).append("</td>")
            .append("<td style=\"padding:8px 12px;border-bottom:1px solid #132e1d;font-size:13px;font-weight:700;color:#ffffff;\">").append(htmlEsc(row.getValue())).append("</td>")
            .append("</tr>");
      }
      sb.append("</table></div>");
    }

    sb.append("<p style=\"margin:18px 0 0;padding:12px;background-color:#132018;border-left:3px solid #f59e0b;font-size:12px;color:#fde68a;\">")
        .append(safetyNote)
        .append("</p>")
        .append("</td></tr>")
        // Footer
        .append("<tr><td style=\"background-color:#050906;padding:14px 24px;border-top:1px solid #163621;font-size:11px;color:#7d9c86;text-align:center;\">")
        .append("<div>").append(footerCta).append("</div>")
        .append("<div style=\"margin-top:4px;\">ShetiSutra Automated Agritech Platform • ").append(LocalDate.now()).append("</div>")
        .append("</td></tr>")
        .append("</table></td></tr></table></body></html>");
    return sb.toString();
  }

  public static String normalizeLang(String lang) {
    if (lang == null) return "mr";
    String l = lang.trim().toLowerCase();
    return ("hi".equals(l) || "en".equals(l) || "mr".equals(l)) ? l : "mr";
  }

  private static String htmlEsc(String input) {
    if (input == null) return "";
    return input
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\"", "&quot;")
        .replace("'", "&#39;");
  }
}
