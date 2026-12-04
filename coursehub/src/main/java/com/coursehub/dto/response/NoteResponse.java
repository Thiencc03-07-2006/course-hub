package com.coursehub.dto.response;

import com.coursehub.entity.NoteEntity;

import java.time.LocalDateTime;
import java.util.UUID;

public record NoteResponse(
        UUID id,
        String content,
        Integer timestampSeconds,
        LocalDateTime createdAt,
        UUID lessonId,
        String lessonTitle
) {
    public static NoteResponse from(NoteEntity note) {
        return new NoteResponse(
                note.getId(),
                note.getContent(),
                note.getTimestampSeconds(),
                note.getCreatedAt(),
                note.getLesson() != null ? note.getLesson().getId() : null,
                note.getLesson() != null ? note.getLesson().getTitle() : null
        );
    }
}
