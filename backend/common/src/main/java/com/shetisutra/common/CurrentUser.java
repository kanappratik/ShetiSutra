package com.shetisutra.common;

import io.jsonwebtoken.Claims;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {
  private CurrentUser() {}

  public static Claims claims() {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth == null || !(auth.getDetails() instanceof Claims claims)) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, "Sign in required");
    }
    return claims;
  }

  public static long id() {
    Object uid = claims().get("uid");
    if (uid instanceof Number number) {
      return number.longValue();
    }
    throw new ApiException(HttpStatus.UNAUTHORIZED, "Sign in required");
  }

  public static String phone() {
    return claims().getSubject();
  }

  public static String language() {
    Object lang = claims().get("lang");
    return lang == null ? "mr" : lang.toString();
  }

  public static boolean isAdmin() {
    Object role = claims().get("role");
    return role != null && "ADMIN".equals(role.toString());
  }
}
