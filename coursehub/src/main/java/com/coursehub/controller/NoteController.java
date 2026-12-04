package com.coursehub.controller;

import com.coursehub.dto.request.CreateNoteRequest;
import com.coursehub.dto.request.UpdateNoteRequest;
import com.coursehub.dto.response.ApiResponse;
import com.coursehub.dto.response.NoteResponse;
import com.coursehub.security.UserPrincipal;
import com.coursehub.service.NoteService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/notes")
@RequiredArgsConstructor
@Tag(name = "Notes", description = "Quản lý ghi chú cá nhân của học viên")
@SecurityRequirement(name = "Bearer Authentication")
@PreAuthorize("isAuthenticated()")
public class NoteController {

    private final NoteService noteService;

    @PostMapping
    @Operation(summary = "Tạo ghi chú mới")
    public ResponseEntity<ApiResponse<NoteResponse>> createNote(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateNoteRequest request) {
        NoteResponse response = noteService.createNote(
                principal.getId(), request.lessonId(), request.content(), request.timestampSeconds());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Lưu ghi chú thành công.", response));
    }

    @GetMapping("/course/{courseId}")
    @Operation(summary = "Lấy danh sách ghi chú của tôi trong khóa học này")
    public ResponseEntity<ApiResponse<List<NoteResponse>>> getMyNotes(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID courseId) {
        return ResponseEntity.ok(ApiResponse.success(noteService.getMyNotesForCourse(principal.getId(), courseId)));
    }

    @DeleteMapping("/{noteId}")
    @Operation(summary = "Xóa ghi chú")
    public ResponseEntity<ApiResponse<Void>> deleteNote(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID noteId) {
        noteService.deleteNote(principal.getId(), noteId);
        return ResponseEntity.ok(ApiResponse.success("Xóa ghi chú thành công."));
    }

    @PutMapping("/{noteId}")
    @Operation(summary = "Cập nhật ghi chú")
    public ResponseEntity<ApiResponse<NoteResponse>> updateNote(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID noteId,
            @Valid @RequestBody UpdateNoteRequest request) {
        NoteResponse updated = noteService.updateNote(
                principal.getId(), noteId, request.content(), request.timestampSeconds());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật ghi chú thành công.", updated));
    }
}

