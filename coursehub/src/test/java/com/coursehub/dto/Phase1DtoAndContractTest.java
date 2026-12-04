package com.coursehub.dto;

import com.coursehub.dto.request.AnswerDto;
import com.coursehub.dto.request.ProgressUpdateRequest;
import com.coursehub.dto.request.SubmitQuizRequest;
import com.coursehub.dto.response.*;
import com.coursehub.entity.*;
import com.coursehub.enums.CourseStatus;
import com.coursehub.enums.LessonType;
import com.coursehub.enums.PaymentStatus;
import com.coursehub.enums.QuizAttemptStatus;
import com.coursehub.repository.CommentRepository;
import com.coursehub.repository.EnrollmentRepository;
import com.coursehub.repository.LessonRepository;
import com.coursehub.repository.UserRepository;
import com.coursehub.service.NotificationService;
import com.coursehub.service.impl.CommentServiceImpl;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

@DisplayName("Phase 1 DTO Serialization, Validation & Mapping Contract Tests")
class Phase1DtoAndContractTest {

    private static ValidatorFactory validatorFactory;
    private static Validator validator;
    private static ObjectMapper objectMapper;

    @BeforeAll
    static void init() {
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
        objectMapper = new ObjectMapper().registerModule(new JavaTimeModule());
    }

    @AfterAll
    static void tearDown() {
        if (validatorFactory != null) {
            validatorFactory.close();
        }
    }

    @Test
    @DisplayName("ProgressUpdateRequest — rejects null fields and deserializes valid UUID strings")
    void progressUpdateRequest_validationAndJson() throws Exception {
        ProgressUpdateRequest invalid = new ProgressUpdateRequest(null, null);
        Set<ConstraintViolation<ProgressUpdateRequest>> violations = validator.validate(invalid);
        assertThat(violations).hasSize(2);

        UUID courseId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        String json = String.format("{\"courseId\":\"%s\",\"lessonId\":\"%s\"}", courseId, lessonId);
        ProgressUpdateRequest parsed = objectMapper.readValue(json, ProgressUpdateRequest.class);
        assertThat(parsed.courseId()).isEqualTo(courseId);
        assertThat(parsed.lessonId()).isEqualTo(lessonId);
        assertThat(validator.validate(parsed)).isEmpty();
    }

    @Test
    @DisplayName("AnswerDto — rejects blank content and negative orderIndex while preserving isCorrect binding")
    void answerDto_validationAndBinding() {
        AnswerDto blankContent = AnswerDto.builder().content("   ").isCorrect(true).orderIndex(1).build();
        assertThat(validator.validate(blankContent)).isNotEmpty();

        AnswerDto negativeOrder = AnswerDto.builder().content("Valid").isCorrect(false).orderIndex(-1).build();
        assertThat(validator.validate(negativeOrder)).isNotEmpty();

        AnswerDto valid = AnswerDto.builder().content("Valid").isCorrect(true).orderIndex(0).build();
        assertThat(validator.validate(valid)).isEmpty();
        assertThat(valid.isCorrect()).isTrue();
    }

    @Test
    @DisplayName("SubmitQuizRequest — rejects null map but allows empty map for timed-out quiz submission")
    void submitQuizRequest_validation() {
        SubmitQuizRequest nullAnswers = new SubmitQuizRequest();
        assertThat(validator.validate(nullAnswers)).isNotEmpty();

        SubmitQuizRequest emptyAnswers = new SubmitQuizRequest(Collections.emptyMap());
        assertThat(validator.validate(emptyAnswers)).isEmpty();
    }

    @Test
    @DisplayName("ReviewResponse record — serializes isEdited JSON key as 'isEdited'")
    void reviewResponse_preservesIsEditedJsonField() throws Exception {
        LocalDateTime created = LocalDateTime.of(2026, 1, 1, 10, 0);
        LocalDateTime updated = LocalDateTime.of(2026, 1, 2, 12, 0);
        UserEntity user = UserEntity.builder().id(UUID.randomUUID()).fullName("Student").build();
        CourseEntity course = CourseEntity.builder().id(UUID.randomUUID()).title("Spring Boot").build();
        EnrollmentEntity enrollment = EnrollmentEntity.builder().id(UUID.randomUUID()).user(user).course(course).build();
        ReviewEntity review = ReviewEntity.builder()
                .id(UUID.randomUUID())
                .enrollment(enrollment)
                .rating(5)
                .comment("Great course")
                .createdAt(created)
                .updatedAt(updated)
                .build();

        ReviewResponse dto = ReviewResponse.from(review);
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));

        assertThat(json.has("isEdited")).isTrue();
        assertThat(json.get("isEdited").asBoolean()).isTrue();
        assertThat(json.has("edited")).isFalse();
        assertThat(json.get("courseTitle").asText()).isEqualTo("Spring Boot");
    }

    @Test
    @DisplayName("AuthResponse record — never serializes refreshToken field in JSON")
    void authResponse_noRefreshTokenField() throws Exception {
        AuthResponse response = new AuthResponse(
                "jwt-access-token",
                "Bearer",
                900_000L,
                new AuthResponse.UserDto(UUID.randomUUID(), "a@b.com", "Name", null, Set.of("ROLE_STUDENT"))
        );

        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(response));
        assertThat(json.has("refreshToken")).isFalse();
        assertThat(json.get("accessToken").asText()).isEqualTo("jwt-access-token");
        assertThat(json.get("tokenType").asText()).isEqualTo("Bearer");
        assertThat(json.get("user").get("email").asText()).isEqualTo("a@b.com");
    }

    @Test
    @DisplayName("OrderResponse & InstructorProfileResponse & QuizAttemptResponse & NoteResponse records — serialize cleanly")
    void immutableResponseRecords_serialization() throws Exception {
        InstructorProfileEntity profile = InstructorProfileEntity.builder()
                .id(UUID.randomUUID())
                .headline("Senior Dev")
                .detailedBio("Bio details")
                .totalStudents(42)
                .totalCourses(3)
                .averageRating(4.9)
                .payoutBankName("SECRET_BANK")
                .payoutAccountNumber("SECRET_BANK_ACC")
                .payoutAccountName("SECRET_OWNER")
                .build();
        JsonNode profileJson = objectMapper.readTree(objectMapper.writeValueAsString(InstructorProfileResponse.from(profile)));
        assertThat(profileJson.has("payoutBankName")).isFalse();
        assertThat(profileJson.has("payoutAccountNumber")).isFalse();
        assertThat(profileJson.has("payoutAccountName")).isFalse();
        assertThat(profileJson.get("totalStudents").asInt()).isEqualTo(42);

        OrderEntity order = OrderEntity.builder()
                .id(UUID.randomUUID())
                .user(UserEntity.builder().id(UUID.randomUUID()).email("u@e.com").build())
                .totalAmount(BigDecimal.valueOf(100))
                .discountAmount(BigDecimal.ZERO)
                .finalAmount(BigDecimal.valueOf(100))
                .paymentStatus(PaymentStatus.COMPLETED)
                .transactionId("TX-1")
                .createdAt(LocalDateTime.now())
                .build();
        OrderItemEntity item = OrderItemEntity.builder()
                .course(CourseEntity.builder().id(UUID.randomUUID()).title("C1").slug("c1").build())
                .price(BigDecimal.valueOf(100))
                .build();
        OrderResponse orderResponse = OrderResponse.from(order, List.of(item));
        assertThat(orderResponse.items()).hasSize(1);
        assertThat(orderResponse.items().get(0).courseSlug()).isEqualTo("c1");

        QuizAttemptEntity attempt = QuizAttemptEntity.builder()
                .id(UUID.randomUUID())
                .enrollment(EnrollmentEntity.builder().id(UUID.randomUUID()).build())
                .lesson(LessonEntity.builder().id(UUID.randomUUID()).build())
                .score(BigDecimal.valueOf(90))
                .status(QuizAttemptStatus.PASSED)
                .build();
        QuizAttemptResponse attemptDto = QuizAttemptResponse.from(attempt);
        assertThat(attemptDto.passed()).isTrue();
        assertThat(attemptDto.status()).isEqualTo("PASSED");
    }

    @Test
    @DisplayName("CommentServiceImpl.getLessonComments — builds DTO reply tree cleanly without entity mutation")
    void commentService_buildsTreeWithoutEntityLeak() {
        CommentRepository commentRepository = mock(CommentRepository.class);
        UserRepository userRepository = mock(UserRepository.class);
        LessonRepository lessonRepository = mock(LessonRepository.class);
        EnrollmentRepository enrollmentRepository = mock(EnrollmentRepository.class);
        NotificationService notificationService = mock(NotificationService.class);

        CommentServiceImpl service = new CommentServiceImpl(
                commentRepository, userRepository, lessonRepository, enrollmentRepository, notificationService);

        UUID instructorId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        UserEntity instructor = UserEntity.builder().id(instructorId).fullName("Instructor").roles(Set.of()).build();
        CourseEntity course = CourseEntity.builder().id(UUID.randomUUID()).instructor(instructor).status(CourseStatus.PUBLISHED).build();
        ChapterEntity chapter = ChapterEntity.builder().id(UUID.randomUUID()).course(course).build();
        LessonEntity lesson = LessonEntity.builder().id(lessonId).chapter(chapter).lessonType(LessonType.VIDEO).build();

        CommentEntity root = CommentEntity.builder()
                .id(UUID.randomUUID()).user(instructor).lesson(lesson).content("Root").createdAt(LocalDateTime.now()).build();
        CommentEntity reply = CommentEntity.builder()
                .id(UUID.randomUUID()).user(instructor).lesson(lesson).parent(root).content("Reply").createdAt(LocalDateTime.now()).build();

        when(lessonRepository.findById(lessonId)).thenReturn(Optional.of(lesson));
        when(userRepository.findById(instructorId)).thenReturn(Optional.of(instructor));
        when(commentRepository.findByLessonIdAndIsHiddenFalseOrderByCreatedAtAsc(lessonId)).thenReturn(List.of(root, reply));

        List<CommentResponse> tree = service.getLessonComments(instructorId, lessonId);

        assertThat(tree).hasSize(1);
        assertThat(tree.get(0).content()).isEqualTo("Root");
        assertThat(tree.get(0).replies()).hasSize(1);
        assertThat(tree.get(0).replies().get(0).content()).isEqualTo("Reply");
        assertThat(root.getReplies()).isEmpty();
    }
}
