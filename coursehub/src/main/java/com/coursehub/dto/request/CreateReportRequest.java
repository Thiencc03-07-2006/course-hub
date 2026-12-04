package com.coursehub.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateReportRequest {
    private java.util.UUID reportableId;

    @Size(max = 50, message = "Loại đối tượng báo cáo tối đa 50 ký tự")
    private String reportableType;

    @NotBlank(message = "Lý do báo cáo không được để trống")
    @Size(max = 500, message = "Lý do báo cáo tối đa 500 ký tự")
    private String reason;

    @Size(max = 2000, message = "Mô tả chi tiết tối đa 2000 ký tự")
    private String description;
}
