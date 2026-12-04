package com.coursehub.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateResourceRequest {
    @Size(max = 1000, message = "URL tài nguyên tối đa 1000 ký tự")
    private String resourceUrl;

    @Min(value = 0, message = "Thời lượng không hợp lệ")
    private Integer durationSeconds;

    private String textContent;

    @JsonProperty("isDownloadable")
    private boolean isDownloadable;
}
