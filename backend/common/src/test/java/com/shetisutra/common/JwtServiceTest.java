package com.shetisutra.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class JwtServiceTest {
  @Test
  void roundTripKeepsFarmerId() {
    JwtService jwt = new JwtService("shetisutra-dev-secret-key-32bytes!", 60_000);
    String token = jwt.generate(7, "9876543210", "Aarav Patil", "mr");
    assertEquals("9876543210", jwt.parse(token).getSubject());
    assertEquals(7, ((Number) jwt.parse(token).get("uid")).longValue());
  }

  @Test
  void rejectsShortSecret() {
    assertThrows(IllegalStateException.class, () -> new JwtService("too-short", 1000));
  }
}
