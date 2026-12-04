package com.coursehub.service.impl;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.response.CommentResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.CourseStatus;
import com.coursehub.enums.EnrollmentStatus;
import com.coursehub.enums.NotificationType;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.ForbiddenException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.repository.CommentRepository;
import com.coursehub.repository.EnrollmentRepository;
import com.coursehub.repository.LessonRepository;
import com.coursehub.repository.UserRepository;
import com.coursehub.service.CommentService;
import com.coursehub.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CommentServiceImpl implements CommentService {

    private final CommentRepository commentRepository;
    private final UserRepository userRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional
    public CommentResponse addComment(UUID userId, UUID lessonId, UUID parentId, String content) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        LessonEntity lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", "id", lessonId));

        CourseEntity course = lesson.getChapter().getCourse();
        if (course.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Course", "id", course.getId());
        }

        // Verify enrollment
        UUID courseId = course.getId();
        boolean isEnrolled = enrollmentRepository.findByUserIdAndCourseId(userId, courseId)
                .filter(e -> e.getStatus() != EnrollmentStatus.REFUNDED)
                .isPresent();
        boolean isInstructor = course.isOwnedBy(userId);

        if (!isEnrolled && !isInstructor) {
            throw new BadRequestException("VALID_001", "Bạn phải đăng ký khóa học này mới được thảo luận.");
        }
        if (!isInstructor && course.getStatus() != CourseStatus.PUBLISHED) {
            throw new ForbiddenException("AUTHZ_003", "Khóa học chưa được xuất bản.");
        }

        CommentEntity parent = null;
        if (parentId != null) {
            parent = commentRepository.findById(parentId)
                    .orElseThrow(() -> new ResourceNotFoundException("Comment", "id", parentId));
            if (!parent.getLesson().getId().equals(lessonId)) {
                throw new BadRequestException("VALID_001", "Bình luận cha không thuộc bài học này.");
            }

            int level = 2;
            CommentEntity current = parent.getParent();
            while (current != null) {
                level++;
                current = current.getParent();
            }

            if (level > 4) {
                throw new BadRequestException("VALID_001", "Bình luận chỉ hỗ trợ tối đa 4 cấp.");
            }
        }

        CommentEntity comment = CommentEntity.builder()
                .user(user)
                .lesson(lesson)
                .parent(parent)
                .content(content)
                .isHidden(false)
                .createdAt(LocalDateTime.now())
                .build();

        comment = commentRepository.save(comment);

        // Notify parent author
        if (parent != null && !parent.getUser().getId().equals(userId)) {
            notificationService.sendNotification(
                    parent.getUser().getId(),
                    "Phản hồi mới trong thảo luận",
                    user.getFullName() + " đã trả lời bình luận của bạn trong bài học \"" + lesson.getTitle() + "\".",
                    NotificationType.COMMENT_REPLY,
                    "/courses/" + lesson.getChapter().getCourse().getSlug()
            );
        }

        return CommentResponse.from(comment);
    }

    @Override
    @Transactional(readOnly = true)
    public List<CommentResponse> getLessonComments(UUID userId, UUID lessonId) {
        LessonEntity lesson = lessonRepository.findById(lessonId)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson", "id", lessonId));
        CourseEntity course = lesson.getChapter().getCourse();

        UserEntity caller = userId != null ? userRepository.findById(userId).orElse(null) : null;
        boolean isAdmin = caller != null && caller.hasRole(AppConstants.ROLE_ADMIN);
        boolean isInstructor = userId != null && course.isOwnedBy(userId);

        if (!isAdmin && course.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Lesson", "id", lessonId);
        }

        boolean isEnrolled = userId != null && enrollmentRepository.findByUserIdAndCourseId(userId, course.getId())
                .filter(e -> e.getStatus() != EnrollmentStatus.REFUNDED)
                .isPresent();
        boolean isPublicPreview = course.getStatus() == CourseStatus.PUBLISHED && Boolean.TRUE.equals(lesson.getIsPreview());

        if (!isAdmin && !isInstructor && !isEnrolled && !isPublicPreview) {
            throw new ForbiddenException("AUTHZ_003", "Bạn phải đăng ký khóa học này để xem thảo luận.");
        }

        List<CommentEntity> all = commentRepository.findByLessonIdAndIsHiddenFalseOrderByCreatedAtAsc(lessonId);

        Map<UUID, List<CommentEntity>> childrenByParent = new HashMap<>();
        List<CommentEntity> roots = new ArrayList<>();
        for (CommentEntity c : all) {
            if (c.getParent() == null) {
                roots.add(c);
            } else {
                childrenByParent
                        .computeIfAbsent(c.getParent().getId(), ignored -> new ArrayList<>())
                        .add(c);
            }
        }
        return roots.stream()
                .map(root -> toTreeResponse(root, childrenByParent))
                .toList();
    }

    private CommentResponse toTreeResponse(CommentEntity comment, Map<UUID, List<CommentEntity>> childrenByParent) {
        List<CommentResponse> replies = childrenByParent.getOrDefault(comment.getId(), List.of())
                .stream()
                .map(child -> toTreeResponse(child, childrenByParent))
                .toList();
        return CommentResponse.of(comment, replies);
    }

    @Override
    @Transactional
    public CommentResponse updateComment(UUID userId, UUID commentId, String content) {
        CommentEntity comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment", "id", commentId));

        if (!comment.getUser().getId().equals(userId)) {
            throw new BadRequestException("VALID_001", "Bạn không có quyền chỉnh sửa bình luận này.");
        }

        comment.setContent(content);
        return CommentResponse.from(commentRepository.save(comment));
    }

    @Override
    @Transactional
    public void deleteComment(UUID userId, UUID commentId) {
        CommentEntity comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment", "id", commentId));

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        boolean isAdmin = user.hasRole("ROLE_ADMIN");
        boolean isOwner = comment.getUser().getId().equals(userId);
        boolean isCourseInstructor = comment.getLesson().getChapter().getCourse().isOwnedBy(userId);

        if (!isAdmin && !isOwner && !isCourseInstructor) {
            throw new BadRequestException("VALID_001", "Bạn không có quyền xóa bình luận này.");
        }

        commentRepository.delete(comment);
    }

    @Override
    @Transactional
    public void hideComment(UUID adminId, UUID commentId) {
        CommentEntity comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment", "id", commentId));
        comment.setIsHidden(true);
        commentRepository.save(comment);
    }
}
