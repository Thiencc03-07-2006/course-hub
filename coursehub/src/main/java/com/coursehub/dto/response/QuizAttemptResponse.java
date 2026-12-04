package com.coursehub.dto.response;

import com.coursehub.entity.QuizAttemptEntity;
import com.coursehub.enums.QuizAttemptStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record QuizAttemptResponse(
        UUID id,
        UUID enrollmentId,
        UUID lessonId,
        BigDecimal score,
        boolean passed,
        String status,
        String answersSnapshot,
        LocalDateTime startedAt,
        LocalDateTime submittedAt
) {
    public static QuizAttemptResponse from(QuizAttemptEntity attempt) {
        return new QuizAttemptResponse(
                attempt.getId(),
                attempt.getEnrollment() != null ? attempt.getEnrollment().getId() : null,
                attempt.getLesson() != null ? attempt.getLesson().getId() : null,
                attempt.getScore(),
                attempt.getStatus() == QuizAttemptStatus.PASSED,
                attempt.getStatus() != null ? attempt.getStatus().name() : null,
                attempt.getAnswersSnapshot(),
                attempt.getStartedAt(),
                attempt.getSubmittedAt()
        );
    }
}
