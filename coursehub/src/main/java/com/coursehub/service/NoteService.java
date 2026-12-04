package com.coursehub.service;

import com.coursehub.dto.response.NoteResponse;

import java.util.List;
import java.util.UUID;

public interface NoteService {
    NoteResponse createNote(UUID userId, UUID lessonId, String content, Integer timestampSeconds);
    NoteResponse updateNote(UUID userId, UUID noteId, String content, Integer timestampSeconds);
    List<NoteResponse> getMyNotesForLesson(UUID userId, UUID lessonId);
    List<NoteResponse> getMyNotesForCourse(UUID userId, UUID courseId);
    void deleteNote(UUID userId, UUID noteId);
}
