package com.coursehub.dto.response;

import com.coursehub.entity.ReviewEntity;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDateTime;
import java.util.UUID;

public record ReviewResponse(
        UUID id,
        UUID studentId,
        String studentName,
        String studentAvatar,
        int rating,
        String comment,
        @JsonProperty("isEdited")
        boolean isEdited,
        UUID courseId,
        String courseTitle,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
    public static ReviewResponse from(ReviewEntity review) {
        boolean isEdited = review.getUpdatedAt() != null
                && review.getCreatedAt() != null
                && !review.getUpdatedAt().isEqual(review.getCreatedAt());
        var enrollment = review.getEnrollment();
        var student = enrollment != null ? enrollment.getUser() : null;
        var course = enrollment != null ? enrollment.getCourse() : null;

        return new ReviewResponse(
                review.getId(),
                student != null ? student.getId() : null,
                student != null ? student.getFullName() : null,
                student != null ? student.getAvatarUrl() : null,
                review.getRating(),
                review.getComment(),
                isEdited,
                course != null ? course.getId() : null,
                course != null ? course.getTitle() : null,
                review.getCreatedAt(),
                review.getUpdatedAt()
        );
    }
}
