package com.coursehub.service.impl;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.request.*;
import com.coursehub.dto.response.AuthResponse;
import com.coursehub.dto.response.AuthResult;
import com.coursehub.entity.*;
import com.coursehub.enums.UserStatus;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.CourseHubException;
import com.coursehub.exception.ForbiddenException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.util.AppUtils;
import com.coursehub.repository.*;
import com.coursehub.security.JwtUtils;
import com.coursehub.service.AuthService;
import com.coursehub.service.EmailService;
import com.coursehub.service.TokenCleanupService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtils jwtUtils;
    private final EmailService emailService;
    private final StringRedisTemplate redisTemplate;
    private final TokenCleanupService tokenCleanupService;

    @Value("${jwt.refresh-token-expiration-ms}")
    private long refreshTokenExpirationMs;

    @Value("${app.auth.mock-oauth2-enabled:false}")
    private boolean mockOauth2Enabled;

    @Value("${app.auth.google-client-id:}")
    private String googleClientId;

    private final java.security.SecureRandom secureRandom = new java.security.SecureRandom();
    private final com.fasterxml.jackson.databind.ObjectMapper objectMapper = new com.fasterxml.jackson.databind.ObjectMapper();
    private final java.net.http.HttpClient httpClient = java.net.http.HttpClient.newBuilder()
            .connectTimeout(java.time.Duration.ofSeconds(10))
            .build();

    private String normalizeEmail(String email) {
        return email == null ? "" : email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    @Override
    @Transactional
    public void register(RegisterRequest request) {
        String email = normalizeEmail(request.getEmail());
        if (userRepository.existsByEmail(email)) {
            throw new BadRequestException("AUTH_001", "Email đã được đăng ký trên hệ thống.");
        }

        RoleEntity studentRole = roleRepository.findByName(AppConstants.ROLE_STUDENT)
                .orElseThrow(() -> new ResourceNotFoundException("Role", "name", AppConstants.ROLE_STUDENT));

        UserEntity user = UserEntity.builder()
                .email(email)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName().trim())
                .status(UserStatus.PENDING_VERIFICATION)
                .roles(Set.of(studentRole))
                .build();

        userRepository.save(user);

        // Generate and send OTP
        String otp = generateOtp();
        saveOtpToRedis(email, otp);
        emailService.sendOtpEmail(email, otp);
        log.info("User registered and OTP sent to: {}", AppUtils.maskEmail(email));
    }

    @Override
    @Transactional
    public void verifyOtp(VerifyOtpRequest request) {
        String email = normalizeEmail(request.getEmail());
        UserEntity user = userRepository.findByEmailAndDeletedAtIsNull(email)
                .filter(u -> u.getStatus() == UserStatus.PENDING_VERIFICATION)
                .orElseThrow(() -> new BadRequestException("AUTH_003", "Mã OTP không hợp lệ hoặc tài khoản không ở trạng thái chờ xác thực."));

        String redisOtpKey = AppConstants.REDIS_OTP_PREFIX + email;
        String redisAttemptsKey = AppConstants.REDIS_OTP_ATTEMPTS_PREFIX + email;

        String savedOtp = redisTemplate.opsForValue().get(redisOtpKey);
        if (savedOtp == null) {
            throw new BadRequestException("AUTH_003", "Mã OTP kích hoạt đã hết hiệu lực hoặc chưa được gửi.");
        }

        if (!savedOtp.equals(request.getOtpCode())) {
            Long attempts = redisTemplate.opsForValue().increment(redisAttemptsKey);
            if (attempts != null && attempts == 1L) {
                redisTemplate.expire(redisAttemptsKey, AppConstants.OTP_TTL_MINUTES, TimeUnit.MINUTES);
            }
            if (attempts != null && attempts >= AppConstants.OTP_MAX_ATTEMPTS) {
                redisTemplate.delete(redisOtpKey);
                redisTemplate.delete(redisAttemptsKey);
                throw new BadRequestException("AUTH_003", "Mã OTP đã bị khóa do nhập sai quá nhiều lần. Vui lòng yêu cầu mã OTP mới.");
            }
            long remaining = attempts != null ? Math.max(0, AppConstants.OTP_MAX_ATTEMPTS - attempts) : 0;
            throw new BadRequestException("AUTH_004", "Mã OTP không chính xác. Bạn còn " + remaining + " lần thử.");
        }

        // OTP matches
        redisTemplate.delete(redisOtpKey);
        redisTemplate.delete(redisAttemptsKey);

        user.setStatus(UserStatus.ACTIVE);
        userRepository.save(user);
        log.info("User email verified successfully: {}", AppUtils.maskEmail(email));
    }

    @Override
    public void resendOtp(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        var userOpt = userRepository.findByEmailWithRoles(email)
                .filter(u -> u.getDeletedAt() == null && u.getStatus() != UserStatus.DELETED);
        if (userOpt.isEmpty()) {
            log.debug("Resend OTP ignored for unknown email: {}", AppUtils.maskEmail(email));
            return;
        }
        UserEntity user = userOpt.get();

        if (user.getStatus() != UserStatus.PENDING_VERIFICATION) {
            log.debug("Resend OTP ignored for status={} email={}", user.getStatus(), AppUtils.maskEmail(email));
            return;
        }

        String cooldownKey = "otp_cooldown:" + email;
        if (Boolean.TRUE.equals(redisTemplate.hasKey(cooldownKey))) {
            throw new BadRequestException("AUTH_OTP_COOLDOWN", "Vui lòng đợi 60 giây trước khi yêu cầu gửi lại OTP.");
        }

        String otp = generateOtp();
        saveOtpToRedis(email, otp);
        redisTemplate.opsForValue().set(cooldownKey, "1", 60, TimeUnit.SECONDS);
        redisTemplate.delete(AppConstants.REDIS_OTP_ATTEMPTS_PREFIX + email);
        emailService.sendOtpEmail(email, otp);
        log.info("Resent verification OTP to: {}", AppUtils.maskEmail(email));
    }

    @Override
    @Transactional
    public AuthResult login(LoginRequest request) {
        String email = normalizeEmail(request.getEmail());
        String lockKey = AppConstants.REDIS_ACCOUNT_LOCKED_PREFIX + email;
        String failKey = AppConstants.REDIS_LOGIN_FAIL_PREFIX + email;

        if (Boolean.TRUE.equals(redisTemplate.hasKey(lockKey))) {
            throw new LockedException("Tài khoản tạm thời bị khóa do đăng nhập sai nhiều lần.");
        }

        UserEntity user = userRepository.findByEmailWithRoles(email)
                .orElseThrow(() -> new BadCredentialsException("Email hoặc mật khẩu không chính xác."));

        if (user.getDeletedAt() != null || user.getStatus() == UserStatus.DELETED) {
            throw new ForbiddenException("AUTH_ACCOUNT_DELETED", "Tài khoản không tồn tại hoặc đã bị xóa.");
        }

        if (user.getStatus() == UserStatus.BANNED) {
            throw new CourseHubException("AUTHZ_001", "Tài khoản đã bị khóa do vi phạm quy chế.", HttpStatus.FORBIDDEN);
        }

        if (user.getStatus() == UserStatus.SOFT_LOCKED) {
            throw new ForbiddenException("AUTH_007", "Tài khoản đang bị tạm khóa. Vui lòng liên hệ quản trị viên.");
        }

        if (user.getStatus() == UserStatus.PENDING_VERIFICATION) {
            throw new BadRequestException("VALID_001", "Tài khoản chưa được kích hoạt OTP.");
        }

        if (user.getPasswordHash() == null) {
            throw new BadRequestException("AUTH_OAUTH_ONLY", "Tài khoản này sử dụng đăng nhập Google. Vui lòng tiếp tục với Google.");
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            Long attempts = redisTemplate.opsForValue().increment(failKey);
            if (attempts != null && attempts == 1L) {
                redisTemplate.expire(failKey, AppConstants.LOGIN_LOCK_DURATION_MINUTES, TimeUnit.MINUTES);
            }
            if (attempts != null && attempts >= AppConstants.LOGIN_MAX_ATTEMPTS) {
                redisTemplate.opsForValue().set(lockKey, "locked", AppConstants.LOGIN_LOCK_DURATION_MINUTES, TimeUnit.MINUTES);
                redisTemplate.delete(failKey);
                throw new LockedException("Tài khoản bị khóa tạm thời 15 phút.");
            }
            throw new BadCredentialsException("Email hoặc mật khẩu không chính xác.");
        }

        // Login success, clear login fail records
        redisTemplate.delete(failKey);
        redisTemplate.delete(lockKey);

        String accessToken = jwtUtils.generateAccessToken(user.getId(), user.getEmail());
        String refreshTokenString = UUID.randomUUID().toString();

        RefreshTokenEntity refreshToken = RefreshTokenEntity.builder()
                .user(user)
                .token(refreshTokenString)
                .expiryDate(LocalDateTime.now().plusNanos(refreshTokenExpirationMs * 1_000_000))
                .build();
        
        refreshTokenRepository.save(refreshToken);

        return buildAuthResult(user, accessToken, refreshTokenString);
    }

    @Override
    @Transactional(noRollbackFor = { CourseHubException.class })
    public AuthResult refreshAccessToken(String refreshToken) {
        RefreshTokenEntity tokenEntity = refreshTokenRepository.findByTokenWithLock(refreshToken)
                .orElseThrow(() -> new CourseHubException("AUTH_005", "Refresh token không hợp lệ hoặc không tồn tại.", HttpStatus.UNAUTHORIZED));

        if (!tokenEntity.isValid()) {
            if (tokenEntity.getRevoked()) {
                // RTR Breach: Revoke all tokens for this user!
                refreshTokenRepository.revokeAllByUserId(tokenEntity.getUser().getId());
                throw new CourseHubException("AUTH_006", "Phiên đăng nhập bị thu hồi do phát hiện rủi ro bảo mật (RTR).", HttpStatus.UNAUTHORIZED);
            }
            throw new CourseHubException("AUTH_005", "Refresh token đã hết hạn.", HttpStatus.UNAUTHORIZED);
        }

        UserEntity user = tokenEntity.getUser();
        if (user.getDeletedAt() != null || user.getStatus() != UserStatus.ACTIVE) {
            tokenEntity.setRevoked(true);
            refreshTokenRepository.save(tokenEntity);
            throw new ForbiddenException("AUTH_ACCOUNT_INACTIVE", "Tài khoản đã bị khóa hoặc vô hiệu hóa.");
        }

        // Rotate Refresh Token
        tokenEntity.setRevoked(true);
        refreshTokenRepository.save(tokenEntity);

        String newAccessToken = jwtUtils.generateAccessToken(user.getId(), user.getEmail());
        String newRefreshTokenString = UUID.randomUUID().toString();

        RefreshTokenEntity newRefreshToken = RefreshTokenEntity.builder()
                .user(user)
                .token(newRefreshTokenString)
                .expiryDate(LocalDateTime.now().plusNanos(refreshTokenExpirationMs * 1_000_000))
                .build();

        refreshTokenRepository.save(newRefreshToken);

        // Async cleanup of revoked/expired tokens for user via TokenCleanupService
        tokenCleanupService.cleanupExpiredAndRevokedTokens(user.getId());

        return buildAuthResult(user, newAccessToken, newRefreshTokenString);
    }

    @Override
    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken != null) {
            refreshTokenRepository.revokeByToken(refreshToken);
        }
    }

    @Override
    @Transactional
    public void forgotPassword(ForgotPasswordRequest request) {
        String email = normalizeEmail(request.email());
        // Return 200 regardless of email existence to prevent user enumeration
        userRepository.findByEmailAndDeletedAtIsNull(email).ifPresent(user -> {
            passwordResetTokenRepository.invalidateAllByUserId(user.getId());

            String token = UUID.randomUUID().toString();
            PasswordResetTokenEntity resetToken = PasswordResetTokenEntity.builder()
                    .user(user)
                    .token(token)
                    .expiryDate(LocalDateTime.now().plusMinutes(AppConstants.PASSWORD_RESET_TTL_MINUTES))
                    .build();

            passwordResetTokenRepository.save(resetToken);
            emailService.sendPasswordResetEmail(user.getEmail(), token);
            log.info("Password reset token generated and sent to: {}", AppUtils.maskEmail(user.getEmail()));
        });
    }

    @Override
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new BadRequestException("VALID_001", "Mật khẩu xác nhận không khớp.");
        }

        PasswordResetTokenEntity tokenEntity = passwordResetTokenRepository.findByToken(request.getToken())
                .orElseThrow(() -> new BadRequestException("AUTH_008", "Token đặt lại mật khẩu không hợp lệ."));

        if (tokenEntity.getUsed()) {
            throw new BadRequestException("AUTH_010", "Token đặt lại mật khẩu đã được sử dụng.");
        }

        if (tokenEntity.isExpired()) {
            throw new BadRequestException("AUTH_009", "Token đặt lại mật khẩu đã hết hạn.");
        }

        UserEntity user = tokenEntity.getUser();
        if (user.getDeletedAt() != null || user.getStatus() == UserStatus.DELETED || user.getStatus() == UserStatus.BANNED) {
            throw new ForbiddenException("AUTHZ_001", "Tài khoản không hợp lệ hoặc đã bị vô hiệu hóa.");
        }
        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);

        tokenEntity.setUsed(true);
        passwordResetTokenRepository.save(tokenEntity);

        // Force logout all devices by revoking all refresh tokens
        refreshTokenRepository.revokeAllByUserId(user.getId());
        log.info("Password reset successful and all sessions revoked for user: {}", AppUtils.maskEmail(user.getEmail()));
    }

    private String generateOtp() {
        int otp = 100000 + secureRandom.nextInt(900000);
        return String.valueOf(otp);
    }

    private void saveOtpToRedis(String email, String otp) {
        String key = AppConstants.REDIS_OTP_PREFIX + email;
        redisTemplate.opsForValue().set(key, otp, AppConstants.OTP_TTL_MINUTES, TimeUnit.MINUTES);
    }

    private AuthResult buildAuthResult(UserEntity user, String accessToken, String refreshToken) {
        AuthResponse response = new AuthResponse(
                accessToken,
                "Bearer",
                jwtUtils.getAccessTokenExpirationMs(),
                new AuthResponse.UserDto(
                        user.getId(),
                        user.getEmail(),
                        user.getFullName(),
                        user.getAvatarUrl(),
                        user.getRoles().stream().map(RoleEntity::getName).collect(Collectors.toSet())
                )
        );
        return new AuthResult(response, refreshToken);
    }

    @Override
    @Transactional
    public AuthResult googleLogin(String idToken) {
        if (!org.springframework.util.StringUtils.hasText(googleClientId)) {
            throw new ForbiddenException("AUTH_GOOGLE_DISABLED", "Đăng nhập Google chưa được kích hoạt trên hệ thống.");
        }
        if (!org.springframework.util.StringUtils.hasText(idToken)) {
            throw new BadRequestException("AUTH_GOOGLE_INVALID", "Google token không được để trống.");
        }
        try {
            String encodedToken = java.net.URLEncoder.encode(idToken, java.nio.charset.StandardCharsets.UTF_8);
            java.net.http.HttpRequest httpRequest = java.net.http.HttpRequest.newBuilder()
                    .uri(java.net.URI.create("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodedToken))
                    .timeout(java.time.Duration.ofSeconds(10))
                    .GET()
                    .build();

            java.net.http.HttpResponse<String> response = httpClient.send(
                    httpRequest, java.net.http.HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() != 200) {
                throw new BadRequestException("AUTH_GOOGLE_INVALID", "Google token không hợp lệ hoặc đã hết hạn.");
            }

            java.util.Map<?, ?> claims = objectMapper.readValue(response.body(), java.util.Map.class);
            Object audObj = claims.get("aud");
            if (audObj == null || !googleClientId.equals(audObj.toString())) {
                throw new BadRequestException("AUTH_GOOGLE_AUDIENCE", "Google Client ID không khớp.");
            }

            Object issObj = claims.get("iss");
            String iss = issObj != null ? issObj.toString() : "";
            if (!"https://accounts.google.com".equals(iss) && !"accounts.google.com".equals(iss)) {
                throw new BadRequestException("AUTH_GOOGLE_ISSUER", "Google token issuer không hợp lệ.");
            }

            Object expObj = claims.get("exp");
            if (expObj != null) {
                long expSeconds = Long.parseLong(expObj.toString());
                if (expSeconds * 1000L <= System.currentTimeMillis()) {
                    throw new BadRequestException("AUTH_GOOGLE_EXPIRED", "Google token đã hết hạn.");
                }
            }

            Object emailVerifiedObj = claims.get("email_verified");
            if (emailVerifiedObj == null || !"true".equalsIgnoreCase(emailVerifiedObj.toString())) {
                throw new BadRequestException("AUTH_GOOGLE_UNVERIFIED", "Email Google chưa được xác thực.");
            }

            String email = claims.get("email") != null ? normalizeEmail(claims.get("email").toString()) : null;
            String name = claims.get("name") != null ? claims.get("name").toString() : "CourseHub User";
            String picture = claims.get("picture") != null ? claims.get("picture").toString() : null;
            if (!org.springframework.util.StringUtils.hasText(email)) {
                throw new BadRequestException("AUTH_GOOGLE_EMAIL", "Không lấy được email từ Google.");
            }

            return loginOrCreateOAuthUser(email, name, picture, "GOOGLE");
        } catch (CourseHubException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Google OAuth2 verification failed: {}", ex.getMessage());
            throw new BadRequestException("AUTH_GOOGLE_FAILED", "Không thể xác thực tài khoản Google lúc này.");
        }
    }

    @Override
    @Transactional
    public AuthResult mockLogin(OAuth2MockRequest request) {
        if (!mockOauth2Enabled) {
            throw new ForbiddenException("AUTH_OAUTH_DISABLED", "Chức năng đăng nhập giả lập đã bị tắt trong môi trường này.");
        }
        return loginOrCreateOAuthUser(normalizeEmail(request.getEmail()), request.getName(), null,
                request.getProvider() != null ? request.getProvider().toUpperCase() : "GOOGLE");
    }

    private AuthResult loginOrCreateOAuthUser(String email, String name, String avatarUrl, String provider) {
        UserEntity user = userRepository.findByEmailWithRoles(email)
                .orElseGet(() -> {
                    RoleEntity studentRole = roleRepository.findByName(AppConstants.ROLE_STUDENT)
                            .orElseThrow(() -> new ResourceNotFoundException("Role", "name", AppConstants.ROLE_STUDENT));
                    UserEntity newUser = UserEntity.builder()
                            .email(email)
                            .fullName(name)
                            .avatarUrl(avatarUrl)
                            .status(UserStatus.ACTIVE)
                            .roles(new HashSet<>(Set.of(studentRole)))
                            .build();
                    return userRepository.save(newUser);
                });

        if (user.getDeletedAt() != null || user.getStatus() == UserStatus.DELETED) {
            throw new ForbiddenException("AUTH_ACCOUNT_DELETED", "Tài khoản không tồn tại hoặc đã bị xóa.");
        }
        if (user.getStatus() == UserStatus.BANNED || user.getStatus() == UserStatus.SOFT_LOCKED) {
            throw new CourseHubException("AUTHZ_001", "Tài khoản đã bị khóa do vi phạm quy chế.", HttpStatus.FORBIDDEN);
        }
        if (user.getStatus() == UserStatus.PENDING_VERIFICATION) {
            user.setStatus(UserStatus.ACTIVE);
            userRepository.save(user);
        }

        String accessToken = jwtUtils.generateAccessToken(user.getId(), user.getEmail());
        String refreshTokenString = UUID.randomUUID().toString();

        RefreshTokenEntity refreshToken = RefreshTokenEntity.builder()
                .user(user)
                .token(refreshTokenString)
                .expiryDate(LocalDateTime.now().plusNanos(refreshTokenExpirationMs * 1_000_000))
                .build();

        refreshTokenRepository.save(refreshToken);

        return buildAuthResult(user, accessToken, refreshTokenString);
    }
}
