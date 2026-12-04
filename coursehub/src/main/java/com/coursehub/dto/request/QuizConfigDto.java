package com.coursehub.dto.request;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QuizConfigDto {
    @Min(value = 1, message = "Thời gian làm bài tối thiểu 1 phút")
    @Max(value = 300, message = "Thời gian làm bài tối đa 300 phút")
    private Integer timeLimitMinutes;

    @NotNull(message = "Điểm đạt không được để trống")
    @DecimalMin(value = "0.0", message = "Điểm đạt từ 0 đến 100")
    @DecimalMax(value = "100.0", message = "Điểm đạt từ 0 đến 100")
    private BigDecimal passingScore;

    @Min(value = 1, message = "Số lần làm tối thiểu 1")
    @Max(value = 100, message = "Số lần làm tối đa 100")
    private Integer maxAttempts;
    private boolean shuffleQuestions;
    private boolean shuffleAnswers;
}
