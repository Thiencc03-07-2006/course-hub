package com.coursehub.dto.request;

import jakarta.validation.constraints.NotNull;
import lombok.*;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SubmitQuizRequest {
    // Allow empty map when submitting a timed-out or unanswered quiz attempt
    @NotNull(message = "Dữ liệu câu trả lời không được để trống")
    private Map<UUID, List<UUID>> selectedAnswers;
}
