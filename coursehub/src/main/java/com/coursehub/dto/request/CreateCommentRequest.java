package com.coursehub.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record CreateCommentRequest(
        UUID parentId,

        @NotBlank(message = "Nội dung bình luận không được để trống")
        @Size(max = 5000, message = "Nội dung bình luận tối đa 5000 ký tự")
        String content
) {
}
