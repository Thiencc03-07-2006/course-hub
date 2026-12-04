package com.coursehub.service;

import com.coursehub.dto.response.CommentResponse;

import java.util.List;
import java.util.UUID;

public interface CommentService {
    CommentResponse addComment(UUID userId, UUID lessonId, UUID parentId, String content);
    List<CommentResponse> getLessonComments(UUID userId, UUID lessonId);
    CommentResponse updateComment(UUID userId, UUID commentId, String content);
    void deleteComment(UUID userId, UUID commentId);
    void hideComment(UUID adminId, UUID commentId);
}
