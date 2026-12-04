package com.coursehub.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateReportStatusRequest {
    @NotBlank(message = "Trạng thái báo cáo không được để trống")
    private String status;

    @Size(max = 1000, message = "Ghi chú xử lý tối đa 1000 ký tự")
    private String adminNote;
}
