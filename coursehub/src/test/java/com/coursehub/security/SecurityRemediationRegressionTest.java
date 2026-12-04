package com.coursehub.security;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.request.LoginRequest;
import com.coursehub.dto.request.UpdateResourceRequest;
import com.coursehub.dto.response.CourseResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.*;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.CourseHubException;
import com.coursehub.exception.ForbiddenException;
import com.coursehub.mapper.CourseMapper;
import com.coursehub.repository.*;
import com.coursehub.service.*;
import com.coursehub.service.impl.*;
import com.coursehub.util.AppUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Security Remediation Regression Tests (P0/P1/P2)")
class SecurityRemediationRegressionTest {

    // ---- Auth deps ----
    @Mock private UserRepository userRepository;
    @Mock private RoleRepository roleRepository;
    @Mock private RefreshTokenRepository refreshTokenRepository;
    @Mock private PasswordResetTokenRepository passwordResetTokenRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private JwtUtils jwtUtils;
    @Mock private EmailService emailService;
    @Mock private StringRedisTemplate redisTemplate;
    @Mock private TokenCleanupService tokenCleanupService;
    @Mock private ValueOperations<String, String> valueOperations;

    @InjectMocks
    private AuthServiceImpl authService;

    // ---- Order deps ----
    @Mock private OrderRepository orderRepository;
    @Mock private OrderItemRepository orderItemRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private EnrollmentRepository enrollmentRepository;

    @InjectMocks
    private OrderServiceImpl orderService;

    // ---- Admin course deps ----
    @Mock private ChapterRepository chapterRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private QuestionRepository questionRepository;
    @Mock private ReviewRepository reviewRepository;
    @Mock private CourseApprovalHistoryRepository courseApprovalHistoryRepository;

    @InjectMocks
    private AdminCourseServiceImpl adminCourseService;

    // ---- Comment deps ----
    @Mock private CommentRepository commentRepository;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private CommentServiceImpl commentService;

    // ---- Quiz deps ----
    @Mock private QuizConfigRepository quizConfigRepository;
    @Mock private AnswerRepository answerRepository;
    @Mock private QuizAttemptRepository quizAttemptRepository;
    @Mock private ProgressRepository progressRepository;
    @Mock private EnrollmentService enrollmentService;
    @Spy private ObjectMapper objectMapper = new ObjectMapper();

    @InjectMocks
    private QuizServiceImpl quizService;

    // ---- Course & Curriculum deps ----
    @Mock private CategoryRepository categoryRepository;
    @Mock private CloudinaryService cloudinaryService;
    @Mock private LessonResourceRepository lessonResourceRepository;
    @Spy private CourseMapper courseMapper = new CourseMapper();

    @InjectMocks
    private CourseServiceImpl courseService;

    @InjectMocks
    private CurriculumServiceImpl curriculumService;

    @Test
    @DisplayName("P0-01: googleLogin fails closed when googleClientId is blank")
    void googleLogin_whenClientIdBlank_shouldThrowForbidden() {
        ReflectionTestUtils.setField(authService, "googleClientId", "");

        ForbiddenException ex = assertThrows(ForbiddenException.class,
                () -> authService.googleLogin("fake.google.id.token"));

        assertEquals("AUTH_GOOGLE_DISABLED", ex.getErrorCode());
    }

    @Test
    @DisplayName("P1/FIND-06: login normalizes email case & whitespace and applies TTL on login_fail counter")
    void login_shouldNormalizeEmailCaseForLockoutKeys() {
        UserEntity user = UserEntity.builder()
                .id(UUID.randomUUID())
                .email("locked@example.com")
                .passwordHash("hashed")
                .fullName("Locked User")
                .status(UserStatus.ACTIVE)
                .roles(Set.of(RoleEntity.builder().name(AppConstants.ROLE_STUDENT).build()))
                .build();

        LoginRequest req = new LoginRequest();
        req.setEmail("  LOCKED@Example.COM  ");
        req.setPassword("WrongPass123!");

        when(redisTemplate.hasKey("account_locked:locked@example.com")).thenReturn(false);
        when(userRepository.findByEmailWithRoles("locked@example.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("WrongPass123!", "hashed")).thenReturn(false);
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.increment("login_fail:locked@example.com")).thenReturn(1L);

        assertThrows(BadCredentialsException.class, () -> authService.login(req));

        verify(redisTemplate).hasKey("account_locked:locked@example.com");
        verify(valueOperations).increment("login_fail:locked@example.com");
        verify(redisTemplate).expire("login_fail:locked@example.com", AppConstants.LOGIN_LOCK_DURATION_MINUTES, TimeUnit.MINUTES);
    }

    @Test
    @DisplayName("P1: resendOtp avoids user enumeration for unknown and already-active emails")
    void resendOtp_unknownOrActiveEmail_shouldNotThrowOrSendEmail() {
        UserEntity activeUser = UserEntity.builder()
                .id(UUID.randomUUID())
                .email("active@example.com")
                .status(UserStatus.ACTIVE)
                .build();

        when(userRepository.findByEmailWithRoles("unknown@example.com")).thenReturn(Optional.empty());
        when(userRepository.findByEmailWithRoles("active@example.com")).thenReturn(Optional.of(activeUser));

        assertDoesNotThrow(() -> authService.resendOtp("  UNKNOWN@Example.com  "));
        assertDoesNotThrow(() -> authService.resendOtp("active@example.com"));

        verify(emailService, never()).sendOtpEmail(anyString(), anyString());
    }

    @Test
    @DisplayName("P0-02: completeOrder blocks mock payment when app.payment.mock-enabled is false")
    void completeOrder_whenMockPaymentDisabled_shouldThrowForbidden() {
        ReflectionTestUtils.setField(orderService, "mockPaymentEnabled", false);
        UUID userId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        ForbiddenException ex = assertThrows(ForbiddenException.class,
                () -> orderService.completeOrder(userId, orderId, "MOCK-TX-999"));

        assertEquals("PAYMENT_MOCK_DISABLED", ex.getErrorCode());
        verify(orderRepository, never()).findById(any());
        verify(enrollmentRepository, never()).save(any());
    }

    @Test
    @DisplayName("P0-03: admin softDeleteCourse sets deletedAt, mangles slug, and records DELETE action matching V5 check constraint")
    void softDeleteCourse_shouldMangleSlugAndSaveDeleteHistory() {
        UUID adminId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();

        UserEntity admin = UserEntity.builder().id(adminId).email("admin@example.com").fullName("Admin").build();
        UserEntity instructor = UserEntity.builder().id(UUID.randomUUID()).email("inst@example.com").fullName("Inst").build();
        CourseEntity course = CourseEntity.builder()
                .id(courseId)
                .instructor(instructor)
                .title("Spring Security Deep Dive")
                .slug("spring-security-deep-dive")
                .shortDescription("Desc")
                .status(CourseStatus.PUBLISHED)
                .build();

        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        when(userRepository.findById(adminId)).thenReturn(Optional.of(admin));

        adminCourseService.softDeleteCourse(courseId, adminId);

        assertNotNull(course.getDeletedAt());
        assertTrue(course.getSlug().startsWith("spring-security-deep-dive-deleted-"));
        verify(courseRepository).save(course);

        ArgumentCaptor<CourseApprovalHistoryEntity> captor = ArgumentCaptor.forClass(CourseApprovalHistoryEntity.class);
        verify(courseApprovalHistoryRepository).save(captor.capture());
        assertEquals("DELETE", captor.getValue().getAction());
    }

    @Test
    @DisplayName("P1-01: getLessonComments blocks un-enrolled student on non-preview lesson & blocks cross-lesson parent reply")
    void comments_idorAndCrossLessonParentValidation() {
        UUID studentId = UUID.randomUUID();
        UUID instructorId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        UUID otherLessonId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();

        UserEntity student = UserEntity.builder()
                .id(studentId)
                .roles(Set.of(RoleEntity.builder().name(AppConstants.ROLE_STUDENT).build()))
                .build();
        UserEntity instructor = UserEntity.builder().id(instructorId).build();
        CourseEntity course = CourseEntity.builder()
                .id(courseId)
                .instructor(instructor)
                .status(CourseStatus.PUBLISHED)
                .build();
        ChapterEntity chapter = ChapterEntity.builder().id(UUID.randomUUID()).course(course).title("Ch1").orderIndex(1).build();
        LessonEntity nonPreviewLesson = LessonEntity.builder()
                .id(lessonId)
                .chapter(chapter)
                .title("Paid Lesson")
                .orderIndex(1)
                .lessonType(LessonType.VIDEO)
                .isPreview(false)
                .build();
        LessonEntity otherLesson = LessonEntity.builder()
                .id(otherLessonId)
                .chapter(chapter)
                .title("Other Lesson")
                .orderIndex(2)
                .lessonType(LessonType.VIDEO)
                .build();

        when(lessonRepository.findById(lessonId)).thenReturn(Optional.of(nonPreviewLesson));
        when(userRepository.findById(studentId)).thenReturn(Optional.of(student));
        when(enrollmentRepository.findByUserIdAndCourseId(studentId, courseId)).thenReturn(Optional.empty());

        assertThrows(ForbiddenException.class, () -> commentService.getLessonComments(studentId, lessonId));

        UUID parentId = UUID.randomUUID();
        CommentEntity foreignParent = CommentEntity.builder().id(parentId).lesson(otherLesson).content("Other").build();
        EnrollmentEntity activeEnrollment = EnrollmentEntity.builder()
                .id(UUID.randomUUID())
                .user(student)
                .course(course)
                .status(EnrollmentStatus.ACTIVE)
                .build();

        when(enrollmentRepository.findByUserIdAndCourseId(studentId, courseId)).thenReturn(Optional.of(activeEnrollment));
        when(commentRepository.findById(parentId)).thenReturn(Optional.of(foreignParent));

        assertThrows(BadRequestException.class, () -> commentService.addComment(studentId, lessonId, parentId, "Reply"));
    }

    @Test
    @DisplayName("P1-02: quiz config enforces instructor ownership and excludes refunded student enrollment")
    void quizConfig_idorValidationForInstructorAndStudent() {
        UUID realOwnerId = UUID.randomUUID();
        UUID attackerInstructorId = UUID.randomUUID();
        UUID studentId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();

        UserEntity owner = UserEntity.builder().id(realOwnerId).build();
        CourseEntity course = CourseEntity.builder()
                .id(courseId)
                .instructor(owner)
                .status(CourseStatus.PUBLISHED)
                .build();
        ChapterEntity chapter = ChapterEntity.builder().id(UUID.randomUUID()).course(course).title("Ch").orderIndex(1).build();
        LessonEntity quizLesson = LessonEntity.builder()
                .id(lessonId)
                .chapter(chapter)
                .title("Quiz 1")
                .orderIndex(1)
                .lessonType(LessonType.QUIZ)
                .build();

        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        CourseHubException instructorEx = assertThrows(CourseHubException.class,
                () -> quizService.getQuizConfigForInstructor(attackerInstructorId, courseId, lessonId));
        assertEquals(HttpStatus.FORBIDDEN, instructorEx.getStatus());

        EnrollmentEntity refunded = EnrollmentEntity.builder()
                .id(UUID.randomUUID())
                .course(course)
                .status(EnrollmentStatus.REFUNDED)
                .build();
        when(lessonRepository.findById(lessonId)).thenReturn(Optional.of(quizLesson));
        when(enrollmentRepository.findByUserIdAndCourseId(studentId, courseId)).thenReturn(Optional.of(refunded));

        assertThrows(ForbiddenException.class, () -> quizService.getQuizConfigForStudent(studentId, lessonId));
    }

    @Test
    @DisplayName("P1-03: getCourseDetailPublic exposes preview textContent but hides non-preview content")
    void getCourseDetailPublic_exposesTextContentOnlyForPreviewLessons() {
        UUID courseId = UUID.randomUUID();
        UUID chapterId = UUID.randomUUID();

        UserEntity instructor = UserEntity.builder().id(UUID.randomUUID()).fullName("Teacher").build();
        CategoryEntity category = CategoryEntity.builder().id(1L).name("Java").slug("java").build();
        CourseEntity course = CourseEntity.builder()
                .id(courseId)
                .instructor(instructor)
                .category(category)
                .title("Course")
                .slug("course")
                .shortDescription("Short")
                .price(BigDecimal.TEN)
                .status(CourseStatus.PUBLISHED)
                .build();
        ChapterEntity chapter = ChapterEntity.builder().id(chapterId).course(course).title("Ch 1").orderIndex(1).build();

        LessonEntity previewLesson = LessonEntity.builder()
                .id(UUID.randomUUID())
                .chapter(chapter)
                .title("Free Intro")
                .orderIndex(1)
                .lessonType(LessonType.TEXT)
                .isPreview(true)
                .resource(LessonResourceEntity.builder()
                        .resourceUrl("https://cdn.example.com/intro.pdf")
                        .textContent("Welcome free preview text")
                        .build())
                .build();
        LessonEntity paidLesson = LessonEntity.builder()
                .id(UUID.randomUUID())
                .chapter(chapter)
                .title("Paid Secret")
                .orderIndex(2)
                .lessonType(LessonType.TEXT)
                .isPreview(false)
                .resource(LessonResourceEntity.builder()
                        .resourceUrl("https://cdn.example.com/secret.pdf")
                        .textContent("Confidential paid notes")
                        .build())
                .build();

        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        when(chapterRepository.findByCourseIdOrderByOrderIndexAsc(courseId)).thenReturn(List.of(chapter));
        when(lessonRepository.findByCourseIdWithResourceOrderByChapterAndOrderIndex(courseId))
                .thenReturn(List.of(previewLesson, paidLesson));

        CourseResponse detail = courseService.getCourseDetailPublic(courseId);

        assertNotNull(detail.getChapters());
        assertEquals(2, detail.getChapters().get(0).getLessons().size());

        var l0 = detail.getChapters().get(0).getLessons().get(0);
        assertEquals("Welcome free preview text", l0.getTextContent());
        assertEquals("https://cdn.example.com/intro.pdf", l0.getResourceUrl());

        var l1 = detail.getChapters().get(0).getLessons().get(1);
        assertNull(l1.getTextContent());
        assertNull(l1.getResourceUrl());
    }

    @Test
    @DisplayName("P1-05: URL sanitizer rejects javascript/data schemes in AppUtils and CurriculumServiceImpl")
    void urlSanitization_rejectsDangerousSchemes() {
        assertFalse(AppUtils.isSafeHttpUrl("javascript:alert(1)"));
        assertFalse(AppUtils.isSafeHttpUrl("data:text/html,<script>alert(1)</script>"));
        assertFalse(AppUtils.isSafeHttpUrl("vbscript:msgbox(1)"));
        assertTrue(AppUtils.isSafeHttpUrl("https://cdn.example.com/video.mp4"));
        assertTrue(AppUtils.isSafeHttpUrl("http://localhost:8080/doc.pdf"));
        assertTrue(AppUtils.isSafeHttpUrl(null));
        assertTrue(AppUtils.isSafeHttpUrl("   "));

        UUID instructorId = UUID.randomUUID();
        UUID courseId = UUID.randomUUID();
        UUID chapterId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();

        UserEntity owner = UserEntity.builder().id(instructorId).build();
        CourseEntity course = CourseEntity.builder().id(courseId).instructor(owner).build();
        ChapterEntity chapter = ChapterEntity.builder().id(chapterId).course(course).build();
        LessonEntity lesson = LessonEntity.builder().id(lessonId).chapter(chapter).lessonType(LessonType.VIDEO).build();

        when(courseRepository.findById(courseId)).thenReturn(Optional.of(course));
        when(lessonRepository.findById(lessonId)).thenReturn(Optional.of(lesson));

        UpdateResourceRequest xssRequest = UpdateResourceRequest.builder()
                .resourceUrl("javascript:alert(document.cookie)")
                .build();

        assertThrows(BadRequestException.class,
                () -> curriculumService.updateLessonResource(instructorId, courseId, chapterId, lessonId, xssRequest));
    }

    @Test
    @DisplayName("P1: JwtUtils validates issuer claim strictly")
    void jwtUtils_mismatchedIssuer_failsValidation() {
        JwtUtils issuerA = new JwtUtils();
        ReflectionTestUtils.setField(issuerA, "jwtSecret", "CourseHubSuperSecretKeyForJWT2024MustBe256BitsLongForHS256Algorithm!");
        ReflectionTestUtils.setField(issuerA, "accessTokenExpirationMs", 900000L);
        ReflectionTestUtils.setField(issuerA, "issuer", "other-service");
        issuerA.init();

        JwtUtils issuerB = new JwtUtils();
        ReflectionTestUtils.setField(issuerB, "jwtSecret", "CourseHubSuperSecretKeyForJWT2024MustBe256BitsLongForHS256Algorithm!");
        ReflectionTestUtils.setField(issuerB, "accessTokenExpirationMs", 900000L);
        ReflectionTestUtils.setField(issuerB, "issuer", "coursehub-api");
        issuerB.init();

        String tokenFromOtherIssuer = issuerA.generateAccessToken(UUID.randomUUID(), "user@example.com");
        assertFalse(issuerB.validateToken(tokenFromOtherIssuer));
    }
}

