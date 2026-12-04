package com.coursehub.security;

import com.coursehub.dto.request.CheckoutRequest;
import com.coursehub.dto.request.LoginRequest;
import com.coursehub.dto.request.OAuth2MockRequest;
import com.coursehub.dto.request.SubmitQuizRequest;
import com.coursehub.entity.*;
import com.coursehub.enums.*;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.ForbiddenException;
import com.coursehub.exception.CourseHubException;
import com.coursehub.repository.*;
import com.coursehub.service.CloudinaryService;
import com.coursehub.service.EmailService;
import com.coursehub.service.EnrollmentService;
import com.coursehub.service.TokenCleanupService;
import com.coursehub.service.impl.*;
import com.coursehub.util.AppUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Production Security & Business Rules Tests")
public class ProductionSecurityAndBusinessTest {

    @Mock private JwtUtils jwtUtils;
    @Mock private CustomUserDetailsService userDetailsService;
    @Mock private HttpServletRequest request;
    @Mock private HttpServletResponse response;
    @Mock private FilterChain filterChain;

    @Mock private UserRepository userRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private PasswordResetTokenRepository passwordResetTokenRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private EmailService emailService;
    @Mock private StringRedisTemplate redisTemplate;
    @Mock private TokenCleanupService tokenCleanupService;

    @Mock private CourseRepository courseRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private ProgressRepository progressRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private ReportRepository reportRepository;
    @Mock private CommentRepository commentRepository;
    @Mock private QuizConfigRepository quizConfigRepository;
    @Mock private QuestionRepository questionRepository;
    @Mock private AnswerRepository answerRepository;
    @Mock private QuizAttemptRepository quizAttemptRepository;
    @Mock private EnrollmentService enrollmentService;

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("JWT filter rejects disabled/locked account even with valid signature")
    void jwtFilter_rejectsLockedUser() throws Exception {
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(jwtUtils, userDetailsService);
        UUID userId = UUID.randomUUID();
        when(request.getHeader("Authorization")).thenReturn("Bearer valid.jwt.token");
        when(jwtUtils.validateToken("valid.jwt.token")).thenReturn(true);
        when(jwtUtils.extractUserId("valid.jwt.token")).thenReturn(userId);

        UserDetails lockedDetails = mock(UserDetails.class);
        when(lockedDetails.isEnabled()).thenReturn(true);
        when(lockedDetails.isAccountNonLocked()).thenReturn(false);
        when(userDetailsService.loadUserById(userId)).thenReturn(lockedDetails);

        filter.doFilterInternal(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("AuthService rejects SOFT_LOCKED user login with ForbiddenException")
    void login_softLockedUser_throwsForbidden() {
        AuthServiceImpl authService = new AuthServiceImpl(
                userRepository, roleRepository, refreshTokenRepository, passwordResetTokenRepository,
                passwordEncoder, jwtUtils, emailService, redisTemplate, tokenCleanupService);

        UserEntity user = UserEntity.builder()
                .id(UUID.randomUUID())
                .email("locked@example.com")
                .status(UserStatus.SOFT_LOCKED)
                .passwordHash("hashed")
                .roles(Set.of())
                .build();

        when(redisTemplate.hasKey(any())).thenReturn(false);
        when(userRepository.findByEmailWithRoles("locked@example.com")).thenReturn(Optional.of(user));

        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail("locked@example.com");
        loginReq.setPassword("Secret@123");

        assertThatThrownBy(() -> authService.login(loginReq))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("AuthService blocks mock OAuth2 login when disabled in production")
    void mockOAuth2_disabledByDefault_throwsForbidden() {
        AuthServiceImpl authService = new AuthServiceImpl(
                userRepository, roleRepository, refreshTokenRepository, passwordResetTokenRepository,
                passwordEncoder, jwtUtils, emailService, redisTemplate, tokenCleanupService);

        OAuth2MockRequest req = OAuth2MockRequest.builder()
                .provider("GOOGLE")
                .email("attacker@example.com")
                .name("Attacker")
                .build();

        assertThatThrownBy(() -> authService.mockLogin(req))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    @DisplayName("EnrollmentService rejects completeLesson when lesson belongs to another course (IDOR)")
    void completeLesson_mismatchedCourse_throwsBadRequest() {
        EnrollmentServiceImpl enrollmentServiceImpl = new EnrollmentServiceImpl(
                enrollmentRepository, userRepository, courseRepository, progressRepository, lessonRepository,
                mock(ChapterRepository.class), new com.coursehub.mapper.CourseMapper());

        UUID userId = UUID.randomUUID();
        UUID enrolledCourseId = UUID.randomUUID();
        UUID otherCourseId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();

        CourseEntity enrolledCourse = CourseEntity.builder().id(enrolledCourseId).build();
        EnrollmentEntity enrollment = EnrollmentEntity.builder().id(UUID.randomUUID()).course(enrolledCourse).build();

        CourseEntity otherCourse = CourseEntity.builder().id(otherCourseId).build();
        ChapterEntity otherChapter = ChapterEntity.builder().id(UUID.randomUUID()).course(otherCourse).build();
        LessonEntity lessonInOtherCourse = LessonEntity.builder()
                .id(lessonId)
                .chapter(otherChapter)
                .lessonType(LessonType.VIDEO)
                .build();

        when(enrollmentRepository.findByUserIdAndCourseId(userId, enrolledCourseId))
                .thenReturn(Optional.of(enrollment));
        when(lessonRepository.findById(lessonId)).thenReturn(Optional.of(lessonInOtherCourse));

        assertThatThrownBy(() -> enrollmentServiceImpl.completeLesson(userId, enrolledCourseId, lessonId))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("QuizService rejects submitQuizAttempt from another student (IDOR)")
    void submitQuizAttempt_otherStudent_throwsForbidden() {
        QuizServiceImpl quizServiceImpl = new QuizServiceImpl(
                courseRepository, lessonRepository, quizConfigRepository, questionRepository,
                answerRepository, quizAttemptRepository, enrollmentRepository, progressRepository,
                enrollmentService, new ObjectMapper());

        UUID ownerStudentId = UUID.randomUUID();
        UUID attackerStudentId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        UUID attemptId = UUID.randomUUID();

        UserEntity owner = UserEntity.builder().id(ownerStudentId).build();
        EnrollmentEntity enrollment = EnrollmentEntity.builder().id(UUID.randomUUID()).user(owner).build();
        LessonEntity lesson = LessonEntity.builder().id(lessonId).build();
        QuizAttemptEntity attempt = QuizAttemptEntity.builder()
                .id(attemptId)
                .enrollment(enrollment)
                .lesson(lesson)
                .status(QuizAttemptStatus.IN_PROGRESS)
                .build();

        when(quizAttemptRepository.findById(attemptId)).thenReturn(Optional.of(attempt));

        assertThatThrownBy(() -> quizServiceImpl.submitQuizAttempt(
                attackerStudentId, lessonId, attemptId, new SubmitQuizRequest()))
                .isInstanceOf(CourseHubException.class);
    }

    @Test
    @DisplayName("ReviewService enforces >= 30% course completion progress")
    void createReview_below30Percent_throwsBadRequest() {
        ReviewServiceImpl reviewService = new ReviewServiceImpl(
                reviewRepository, enrollmentRepository, courseRepository, userRepository, progressRepository);

        UUID userId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();
        RoleEntity studentRole = RoleEntity.builder().name("ROLE_STUDENT").build();
        UserEntity student = UserEntity.builder().id(userId).roles(Set.of(studentRole)).build();
        EnrollmentEntity enrollment = EnrollmentEntity.builder()
                .id(UUID.randomUUID())
                .user(student)
                .progressPercent(BigDecimal.valueOf(25.0))
                .build();

        when(userRepository.findById(userId)).thenReturn(Optional.of(student));
        when(enrollmentRepository.findByUserIdAndCourseId(userId, courseId)).thenReturn(Optional.of(enrollment));

        assertThatThrownBy(() -> reviewService.createOrUpdateReview(userId, courseId, 5, "Good"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("OrderService blocks instructor from purchasing their own course")
    void checkout_ownCourse_throwsBadRequest() {
        OrderServiceImpl orderService = new OrderServiceImpl(
                orderRepository, orderItemRepository, courseRepository, userRepository, enrollmentRepository);

        UUID instructorId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();
        UserEntity instructor = UserEntity.builder().id(instructorId).build();
        CourseEntity course = CourseEntity.builder()
                .id(courseId)
                .instructor(instructor)
                .status(CourseStatus.PUBLISHED)
                .price(BigDecimal.valueOf(500000))
                .build();

        when(enrollmentRepository.existsByUserIdAndCourseId(instructorId, courseId)).thenReturn(false);
        when(userRepository.findById(instructorId)).thenReturn(Optional.of(instructor));
        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));

        CheckoutRequest req = CheckoutRequest.builder().courseId(courseId).build();
        assertThatThrownBy(() -> orderService.checkout(instructorId, req))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    @DisplayName("AppUtils validates real magic bytes and rejects spoofed file types")
    void magicBytesValidation_checksActualFileHeaders() {
        MockMultipartFile spoofedJpeg = new MockMultipartFile(
                "file", "evil.jpg", "image/jpeg", "MZ_FAKE_EXECUTABLE".getBytes());
        MockMultipartFile validPdf = new MockMultipartFile(
                "file", "lesson.pdf", "application/pdf", "%PDF-1.7\n...".getBytes());

        assertThat(AppUtils.hasValidMagicBytes(spoofedJpeg, "IMAGE")).isFalse();
        assertThat(AppUtils.hasValidMagicBytes(validPdf, "PDF")).isTrue();
    }

    @Test
    @DisplayName("ReportService rejects duplicate report and escalates pending reports at threshold >= 5")
    void reportService_duplicateAndAutoEscalate() {
        ReportServiceImpl reportService = new ReportServiceImpl(
                reportRepository, userRepository, courseRepository, reviewRepository, commentRepository);

        UUID reporterId = UUID.randomUUID();
        UUID instructorId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();

        UserEntity reporter = UserEntity.builder()
                .id(reporterId)
                .email("reporter@example.com")
                .fullName("Reporter")
                .status(UserStatus.ACTIVE)
                .roles(Set.of(RoleEntity.builder().name("ROLE_STUDENT").build()))
                .build();
        UserPrincipal principal = UserPrincipal.create(reporter);
        org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(
                new org.springframework.security.authentication.UsernamePasswordAuthenticationToken(
                        principal, null, principal.getAuthorities()));

        UserEntity instructor = UserEntity.builder().id(instructorId).fullName("Inst").build();
        CourseEntity course = CourseEntity.builder().id(courseId).instructor(instructor).title("Test Course").build();

        when(userRepository.findById(reporterId)).thenReturn(Optional.of(reporter));
        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        when(reportRepository.existsByReporterIdAndReportableTypeAndReportableId(reporterId, "COURSE", courseId))
                .thenReturn(false);
        when(reportRepository.save(any(ReportEntity.class))).thenAnswer(inv -> {
            ReportEntity r = inv.getArgument(0);
            r.setId(UUID.randomUUID());
            return r;
        });
        when(reportRepository.countDistinctReportersByTarget("COURSE", courseId)).thenReturn(5L);

        var res = reportService.reportCourse(courseId, "SPAM", "Spam course");
        assertThat(res.getStatus()).isEqualTo("AUTO_ESCALATED");
        verify(reportRepository).escalatePendingReportsForTarget("COURSE", courseId);

        when(reportRepository.existsByReporterIdAndReportableTypeAndReportableId(reporterId, "COURSE", courseId))
                .thenReturn(true);
        assertThatThrownBy(() -> reportService.reportCourse(courseId, "SPAM", "Again"))
                .isInstanceOf(BadRequestException.class);
    }
}
