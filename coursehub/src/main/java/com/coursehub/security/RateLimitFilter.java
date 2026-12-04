package com.coursehub.security;

import com.coursehub.dto.response.ApiResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Sliding-window IP rate limiter backed by Redis with an automatic in-memory fallback.
 */
@Component
@Slf4j
public class RateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MILLIS = 60_000L;
    private static final int MAX_LOCAL_KEYS = 10_000;

    @Value("${app.rate-limit.enabled:true}")
    private boolean rateLimitEnabled;

    @Value("${app.rate-limit.auth-max-requests-per-minute:20}")
    private int authMaxRequestsPerMinute;

    @Value("${app.rate-limit.api-max-requests-per-minute:120}")
    private int apiMaxRequestsPerMinute;

    @Autowired(required = false)
    private StringRedisTemplate redisTemplate;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, LocalWindow> localBuckets = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!rateLimitEnabled || "OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        String path = request.getRequestURI();
        return path == null
                || !path.startsWith("/api/")
                || path.startsWith("/actuator/health")
                || path.startsWith("/swagger-ui")
                || path.startsWith("/v3/api-docs");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String path = request.getRequestURI();
        boolean isAuthEndpoint = path.startsWith("/api/v1/auth/");
        int limit = isAuthEndpoint ? authMaxRequestsPerMinute : apiMaxRequestsPerMinute;
        String bucketName = isAuthEndpoint ? "auth" : "api";
        String clientIp = extractClientIp(request);
        String key = "rl:" + bucketName + ":" + clientIp;

        if (!allowRequest(key, limit)) {
            log.warn("Rate limit exceeded on bucket={} ip={} path={}", bucketName, clientIp, path);
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.setCharacterEncoding("UTF-8");
            ApiResponse<Void> body = ApiResponse.error(
                    "RATE_LIMIT_EXCEEDED",
                    "Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau 1 phút."
            );
            objectMapper.writeValue(response.getWriter(), body);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private boolean allowRequest(String key, int limit) {
        if (redisTemplate != null) {
            try {
                Long count = redisTemplate.opsForValue().increment(key);
                if (count != null && count == 1L) {
                    redisTemplate.expire(key, Duration.ofSeconds(60));
                }
                return count == null || count <= limit;
            } catch (Exception ex) {
                log.debug("Redis unavailable for rate limiting, using in-memory fallback: {}", ex.getMessage());
            }
        }
        return allowLocal(key, limit);
    }

    private boolean allowLocal(String key, int limit) {
        long now = System.currentTimeMillis();
        if (localBuckets.size() > MAX_LOCAL_KEYS) {
            localBuckets.entrySet().removeIf(entry -> now - entry.getValue().windowStartMs >= WINDOW_MILLIS);
        }
        LocalWindow window = localBuckets.compute(key, (k, existing) -> {
            if (existing == null || now - existing.windowStartMs >= WINDOW_MILLIS) {
                return new LocalWindow(now);
            }
            return existing;
        });
        return window.counter.incrementAndGet() <= limit;
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(xff)) {
            int commaIdx = xff.indexOf(',');
            return (commaIdx > 0 ? xff.substring(0, commaIdx) : xff).trim();
        }
        String realIp = request.getHeader("X-Real-IP");
        if (StringUtils.hasText(realIp)) {
            return realIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }

    private static final class LocalWindow {
        private final long windowStartMs;
        private final AtomicInteger counter = new AtomicInteger(0);

        private LocalWindow(long windowStartMs) {
            this.windowStartMs = windowStartMs;
        }
    }
}

