package com.coursehub.dto.request;

import jakarta.validation.constraints.NotEmpty;

import java.util.List;
import java.util.UUID;

public record ReorderQuestionsRequest(
        @NotEmpty(message = "Danh sách câu hỏi không được để trống")
        List<UUID> questionIds
) {
}
