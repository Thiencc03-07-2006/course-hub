package com.coursehub.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ProgressUpdateRequest(
        @NotNull(message = "Thiếu courseId.")
        UUID courseId,

        @NotNull(message = "Thiếu lessonId.")
        UUID lessonId
) {
}

