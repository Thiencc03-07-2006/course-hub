package com.coursehub.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.*;
import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QuestionDto {
    @NotBlank(message = "Nội dung câu hỏi không được để trống")
    @Size(max = 2000, message = "Nội dung câu hỏi tối đa 2000 ký tự")
    private String content;

    private String questionType; // SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE

    @DecimalMin(value = "0.1", message = "Điểm câu hỏi phải lớn hơn 0")
    private BigDecimal points;

    private Integer orderIndex;
    private String explanation;

    @Valid
    @NotEmpty(message = "Câu hỏi phải có ít nhất 1 đáp án")
    private List<AnswerDto> answers;
}
