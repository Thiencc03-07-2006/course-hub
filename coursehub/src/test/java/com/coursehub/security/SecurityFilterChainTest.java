package com.coursehub.security;

import com.coursehub.constant.AppConstants;
import com.coursehub.entity.RoleEntity;
import com.coursehub.entity.UserEntity;
import com.coursehub.enums.UserStatus;
import com.coursehub.repository.RoleRepository;
import com.coursehub.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Set;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@DisplayName("Spring Security Filter Chain Integration Tests")
class SecurityFilterChainTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtUtils jwtUtils;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private RoleRepository roleRepository;

    @MockitoBean
    private StringRedisTemplate stringRedisTemplate;

    private UserEntity studentUser;
    private String studentJwt;

    @BeforeEach
    void setUp() {
        RoleEntity studentRole = roleRepository.findByName(AppConstants.ROLE_STUDENT)
                .orElseGet(() -> roleRepository.save(RoleEntity.builder()
                        .name(AppConstants.ROLE_STUDENT)
                        .description("Student Role")
                        .build()));

        String email = "sec-student-" + UUID.randomUUID() + "@coursehub.test";
        studentUser = userRepository.save(UserEntity.builder()
                .email(email)
                .passwordHash("$2a$10$dummyhashvalueforsecuritytestonly")
                .fullName("Security Test Student")
                .status(UserStatus.ACTIVE)
                .roles(Set.of(studentRole))
                .build());

        studentJwt = jwtUtils.generateAccessToken(studentUser.getId(), studentUser.getEmail());
    }

    @AfterEach
    void tearDown() {
        if (studentUser != null && studentUser.getId() != null) {
            userRepository.deleteById(studentUser.getId());
        }
    }

    @Test
    @DisplayName("P1-01: Unauthenticated GET /api/v1/lessons/{id}/comments must return 401")
    void unauthenticatedLessonComments_shouldReturn401() throws Exception {
        mockMvc.perform(get("/api/v1/lessons/{lessonId}/comments", UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("P1-02: Unauthenticated GET /api/v1/quiz/{id}/config must return 401")
    void unauthenticatedQuizConfig_shouldReturn401() throws Exception {
        mockMvc.perform(get("/api/v1/quiz/{lessonId}/config", UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("P1: Actuator endpoints beyond /health require ADMIN role")
    void actuatorEndpoints_requireAdminRole() throws Exception {
        mockMvc.perform(get("/actuator/metrics"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/actuator/metrics")
                        .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("P0-03: Student role calling admin delete endpoint receives 403 Forbidden")
    void studentCallingAdminDeleteCourse_shouldReturn403() throws Exception {
        mockMvc.perform(delete("/api/v1/admin/courses/{courseId}", UUID.randomUUID())
                        .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("P0-02: Mock order completion endpoint rejects requests when mock payment is disabled")
    void studentCallingMockCompleteOrder_whenDisabled_shouldReturn403() throws Exception {
        mockMvc.perform(post("/api/v1/orders/{orderId}/complete", UUID.randomUUID())
                        .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("PAYMENT_MOCK_DISABLED"));
    }

    @Test
    @DisplayName("P1: Cookie-authenticated logout from disallowed Origin or Referer is blocked by CORS/CSRF check")
    void cookieLogout_disallowedOrigin_shouldReturn403() throws Exception {
        mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie(AppConstants.REFRESH_TOKEN_COOKIE_NAME, "dummy-refresh-token"))
                        .header("Origin", "https://evil-attacker.example.com"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/auth/logout")
                        .cookie(new Cookie(AppConstants.REFRESH_TOKEN_COOKIE_NAME, "dummy-refresh-token"))
                        .header("Referer", "https://evil-attacker.example.com/csrf.html"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("AUTHZ_CSRF"));
    }

    @Test
    @DisplayName("P2: Invalid UUID path parameter returns 400 Bad Request instead of 500")
    void invalidUuidPathVariable_shouldReturn400() throws Exception {
        mockMvc.perform(post("/api/v1/enrollments/course/{courseId}/lessons/{lessonId}/complete", "not-a-uuid", "also-bad")
                        .header("Authorization", "Bearer " + studentJwt))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_PARAMETER"));
    }

    @Test
    @DisplayName("Security headers: Public stats endpoint sets X-Content-Type-Options and X-Frame-Options")
    void publicEndpoint_includesSecurityHeaders() throws Exception {
        mockMvc.perform(get("/api/v1/courses/public/stats"))
                .andExpect(status().isOk())
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"));
    }
}

