package com.coursehub.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateNoteRequest(
        @NotBlank(message = "Nội dung ghi chú không được để trống")
        @Size(max = 5000, message = "Ghi chú tối đa 5000 ký tự")
        String content,

        @Min(value = 0, message = "Thời gian không hợp lệ")
        Integer timestampSeconds
) {
}
