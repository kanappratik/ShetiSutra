package com.shetisutra.auth;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpCodeRepository extends JpaRepository<OtpCode, Long> {
  Optional<OtpCode> findTopByIdentifierAndPurposeAndConsumedFalseOrderByCreatedAtDesc(
      String identifier, String purpose);
  void deleteByIdentifier(String identifier);
}
