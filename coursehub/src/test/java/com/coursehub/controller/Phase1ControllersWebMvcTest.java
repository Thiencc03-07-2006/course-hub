package com.coursehub.controller;

import com.coursehub.dto.response.CommentResponse;
import com.coursehub.dto.response.NoteResponse;
import com.coursehub.dto.response.QuizAttemptResponse;
import com.coursehub.dto.response.ReviewResponse;
import com.coursehub.entity.UserEntity;
import com.coursehub.enums.UserStatus;
import com.coursehub.security.UserPrincipal;
import com.coursehub.service.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {
        ProgressController.class,
        NoteController.class,
        CommentController.class,
        ReviewController.class,
        QuizController.class
})
@AutoConfigureMockMvc(addFilters = false)
@DisplayName("Phase 1 Controller Contract & Validation WebMvc Tests")
class Phase1ControllersWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean private EnrollmentService enrollmentService;
    @MockitoBean private NoteService noteService;
    @MockitoBean private CommentService commentService;
    @MockitoBean private ReviewService reviewService;
    @MockitoBean private QuizService quizService;

    @MockitoBean private com.coursehub.security.CustomUserDetailsService customUserDetailsService;
    @MockitoBean private com.coursehub.security.JwtAuthenticationFilter jwtAuthenticationFilter;
    @MockitoBean private com.coursehub.security.JwtAuthEntryPoint jwtAuthEntryPoint;
    @MockitoBean private org.springframework.data.redis.connection.RedisConnectionFactory redisConnectionFactory;

    private UUID userId;

    @BeforeEach
    void setupPrincipal() {
        userId = UUID.randomUUID();
        UserEntity user = UserEntity.builder()
                .id(userId)
                .email("student@coursehub.vn")
                .status(UserStatus.ACTIVE)
                .roles(Collections.emptySet())
                .build();
        UserPrincipal principal = UserPrincipal.create(user);
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    @AfterEach
    void clearSecurity() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("POST /api/v1/progress — accepts valid ProgressUpdateRequest UUIDs and rejects missing/malformed")
    void progressEndpoint_typedDtoContract() throws Exception {
        UUID courseId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();

        mockMvc.perform(post("/api/v1/progress")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"courseId\":\"%s\",\"lessonId\":\"%s\"}", courseId, lessonId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        verify(enrollmentService).completeLesson(userId, courseId, lessonId);

        mockMvc.perform(post("/api/v1/progress")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"courseId\":\"%s\"}", courseId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/progress")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"courseId\":\"not-a-uuid\",\"lessonId\":\"not-a-uuid\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_REQUEST_BODY"));
    }

    @Test
    @DisplayName("NoteController — returns NoteResponse DTO from service and validates payload")
    void noteController_returnsDtoAndValidates() throws Exception {
        UUID courseId = UUID.randomUUID();
        UUID lessonId = UUID.randomUUID();
        UUID noteId = UUID.randomUUID();

        given(noteService.createNote(userId, lessonId, "Important formula", 45))
                .willReturn(new NoteResponse(noteId, "Important formula", 45, LocalDateTime.now(), lessonId, "Lesson 1"));

        mockMvc.perform(post("/api/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format(
                                "{\"courseId\":\"%s\",\"lessonId\":\"%s\",\"content\":\"Important formula\",\"timestampSeconds\":45}",
                                courseId, lessonId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(noteId.toString()))
                .andExpect(jsonPath("$.data.lessonTitle").value("Lesson 1"));

        mockMvc.perform(post("/api/v1/notes")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format(
                                "{\"courseId\":\"%s\",\"lessonId\":\"%s\",\"content\":\"Valid\",\"timestampSeconds\":-5}",
                                courseId, lessonId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));
    }

    @Test
    @DisplayName("CommentController — returns CommentResponse DTOs directly from service")
    void commentController_returnsDto() throws Exception {
        UUID lessonId = UUID.randomUUID();
        UUID commentId = UUID.randomUUID();
        CommentResponse dto = new CommentResponse(
                commentId, userId, "Student", null, "Nice explanation", LocalDateTime.now(), List.of());

        given(commentService.addComment(userId, lessonId, null, "Nice explanation")).willReturn(dto);
        given(commentService.getLessonComments(userId, lessonId)).willReturn(List.of(dto));

        mockMvc.perform(post("/api/v1/lessons/{lessonId}/comments", lessonId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"Nice explanation\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(commentId.toString()))
                .andExpect(jsonPath("$.data.userName").value("Student"));

        mockMvc.perform(get("/api/v1/lessons/{lessonId}/comments", lessonId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].content").value("Nice explanation"));
    }

    @Test
    @DisplayName("ReviewController — returns ReviewResponse DTO with isEdited JSON key")
    void reviewController_returnsDto() throws Exception {
        UUID courseId = UUID.randomUUID();
        UUID reviewId = UUID.randomUUID();
        ReviewResponse dto = new ReviewResponse(
                reviewId, userId, "Student", null, 5, "Excellent content", true,
                courseId, "Java Course", LocalDateTime.now(), LocalDateTime.now());

        given(reviewService.createOrUpdateReview(userId, courseId, 5, "Excellent content")).willReturn(dto);

        mockMvc.perform(post("/api/v1/courses/{courseId}/reviews", courseId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"comment\":\"Excellent content\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.isEdited").value(true))
                .andExpect(jsonPath("$.data.courseTitle").value("Java Course"));
    }

    @Test
    @DisplayName("QuizController — validates SubmitQuizRequest and returns QuizAttemptResponse DTO")
    void quizController_returnsDtoAndValidatesSubmit() throws Exception {
        UUID lessonId = UUID.randomUUID();
        UUID attemptId = UUID.randomUUID();
        UUID enrollmentId = UUID.randomUUID();

        QuizAttemptResponse started = new QuizAttemptResponse(
                attemptId, enrollmentId, lessonId, null, false, "IN_PROGRESS", null, LocalDateTime.now(), null);
        QuizAttemptResponse submitted = new QuizAttemptResponse(
                attemptId, enrollmentId, lessonId, BigDecimal.ZERO, false, "FAILED", "{}", LocalDateTime.now(), LocalDateTime.now());

        given(quizService.startQuizAttempt(userId, lessonId)).willReturn(started);
        given(quizService.submitQuizAttempt(eq(userId), eq(lessonId), eq(attemptId), any())).willReturn(submitted);

        mockMvc.perform(post("/api/v1/quiz/{lessonId}/attempts", lessonId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("IN_PROGRESS"));

        mockMvc.perform(post("/api/v1/quiz/{lessonId}/attempts/{attemptId}/submit", lessonId, attemptId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_ERROR"));

        mockMvc.perform(post("/api/v1/quiz/{lessonId}/attempts/{attemptId}/submit", lessonId, attemptId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"selectedAnswers\":{}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("FAILED"));
    }
}

