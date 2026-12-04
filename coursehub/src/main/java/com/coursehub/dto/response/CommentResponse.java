package com.coursehub.dto.response;

import com.coursehub.entity.CommentEntity;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record CommentResponse(
        UUID id,
        UUID userId,
        String userName,
        String userAvatar,
        String content,
        LocalDateTime createdAt,
        List<CommentResponse> replies
) {
    public static CommentResponse from(CommentEntity comment) {
        return of(comment, List.of());
    }

    public static CommentResponse of(CommentEntity comment, List<CommentResponse> replies) {
        return new CommentResponse(
                comment.getId(),
                comment.getUser().getId(),
                comment.getUser().getFullName(),
                comment.getUser().getAvatarUrl(),
                comment.getContent(),
                comment.getCreatedAt(),
                replies != null ? replies : List.of()
        );
    }
}
