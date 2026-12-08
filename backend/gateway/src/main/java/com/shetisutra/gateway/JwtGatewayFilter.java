package com.shetisutra.gateway;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.List;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import reactor.core.publisher.Mono;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class JwtGatewayFilter implements GlobalFilter {
  private final SecretKey key;

  public JwtGatewayFilter(@Value("${shetisutra.jwt.secret}") String secret) {
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
  }

  @Override
  public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
    String host = System.getenv("HOSTNAME");
    exchange.getResponse().getHeaders().set("X-Gateway-Instance", host != null ? host : "gateway");
    String path = exchange.getRequest().getPath().value();
    HttpMethod method = exchange.getRequest().getMethod();
    if (method == HttpMethod.OPTIONS || isPublic(path, method)) {
      return chain.filter(exchange);
    }
    String header = exchange.getRequest().getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
    if (header == null || !header.startsWith("Bearer ")) {
      return unauthorized(exchange);
    }
    try {
      Jwts.parser().verifyWith(key).build().parseSignedClaims(header.substring(7));
    } catch (Exception ex) {
      return unauthorized(exchange);
    }
    return chain.filter(exchange);
  }

  private boolean isPublic(String path, HttpMethod method) {
    if (path.startsWith("/actuator/health") || path.equals("/api/health")) {
      return true;
    }
    if (method == HttpMethod.GET
        && (path.equals("/api/ai/learning/quiz") || path.equals("/api/advisory/news/daily"))) {
      return true;
    }
    return method == HttpMethod.POST
        && (path.equals("/api/auth/login")
            || path.equals("/api/auth/register")
            || path.equals("/api/auth/admin/login")
            || path.equals("/api/auth/admin/register")
            || path.equals("/api/auth/otp/request")
            || path.equals("/api/auth/otp/verify")
            || path.equals("/api/auth/forgot-password/request")
            || path.equals("/api/auth/forgot-password/reset")
            || path.equals("/api/ai/learning/ask")
            || path.equals("/api/ai/chat"));
  }

  private Mono<Void> unauthorized(ServerWebExchange exchange) {
    exchange.getResponse().setStatusCode(HttpStatus.UNAUTHORIZED);
    exchange.getResponse().getHeaders().setContentType(MediaType.APPLICATION_JSON);
    byte[] body = "{\"error\":\"Sign in required\"}".getBytes(StandardCharsets.UTF_8);
    return exchange.getResponse().writeWith(Mono.just(exchange.getResponse().bufferFactory().wrap(body)));
  }
}
