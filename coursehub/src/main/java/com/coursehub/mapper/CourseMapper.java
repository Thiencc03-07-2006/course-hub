package com.coursehub.mapper;

import com.coursehub.dto.response.CourseResponse;
import com.coursehub.entity.CategoryEntity;
import com.coursehub.entity.CourseEntity;
import com.coursehub.entity.InstructorProfileEntity;
import com.coursehub.entity.UserEntity;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Shared stateless mapper for converting {@link CourseEntity} into {@link CourseResponse}.
 * Accepts pre-computed statistics to avoid N+1 database queries during list/page mapping.
 */
@Component
public class CourseMapper {

    public CourseResponse toResponse(CourseEntity course) {
        return toResponse(course, null, null);
    }

    public CourseResponse toResponse(CourseEntity course, Long totalStudents, Integer totalChapters) {
        if (course == null) {
            return null;
        }

        UserEntity instructor = course.getInstructor();
        InstructorProfileEntity instructorProfile = instructor != null ? instructor.getInstructorProfile() : null;
        CategoryEntity category = course.getCategory();

        CourseResponse.BlockedBySummary blockedBy = null;
        if (course.getBlockedBy() != null) {
            UserEntity blocker = course.getBlockedBy();
            blockedBy = CourseResponse.BlockedBySummary.builder()
                    .id(blocker.getId())
                    .fullName(blocker.getFullName())
                    .email(blocker.getEmail())
                    .avatarUrl(blocker.getAvatarUrl())
                    .build();
        }

        CourseResponse.InstructorSummary instructorSummary = instructor != null
                ? CourseResponse.InstructorSummary.builder()
                        .id(instructor.getId())
                        .fullName(instructor.getFullName())
                        .avatarUrl(instructor.getAvatarUrl())
                        .headline(instructorProfile != null ? instructorProfile.getHeadline() : null)
                        .build()
                : null;

        CourseResponse.CategorySummary categorySummary = category != null
                ? CourseResponse.CategorySummary.builder()
                        .id(category.getId())
                        .name(category.getName())
                        .slug(category.getSlug())
                        .build()
                : null;

        return CourseResponse.builder()
                .id(course.getId())
                .title(course.getTitle())
                .slug(course.getSlug())
                .shortDescription(course.getShortDescription())
                .description(course.getDescription())
                .price(course.getPrice())
                .thumbnailUrl(course.getThumbnailUrl())
                .promoVideoUrl(course.getPromoVideoUrl())
                .level(course.getLevel())
                .language(course.getLanguage())
                .status(course.getStatus())
                .averageRating(course.getAverageRating())
                .totalReviews(course.getTotalReviews())
                .totalStudents(totalStudents)
                .createdAt(course.getCreatedAt())
                .updatedAt(course.getUpdatedAt())
                .rejectReason(course.getRejectedReason())
                .rejectedAt(course.getRejectedAt())
                .blockedReason(course.getBlockedReason())
                .blockedBy(blockedBy)
                .blockedAt(course.getBlockedAt())
                .instructor(instructorSummary)
                .category(categorySummary)
                .totalChapters(totalChapters)
                .build();
    }

    public List<CourseResponse> toResponseList(
            List<CourseEntity> courses,
            Map<UUID, Long> studentCounts,
            Map<UUID, Integer> chapterCounts) {
        if (courses == null || courses.isEmpty()) {
            return List.of();
        }
        Map<UUID, Long> safeStudents = studentCounts != null ? studentCounts : Map.of();
        Map<UUID, Integer> safeChapters = chapterCounts != null ? chapterCounts : Map.of();
        return courses.stream()
                .map(c -> toResponse(
                        c,
                        safeStudents.getOrDefault(c.getId(), 0L),
                        safeChapters.getOrDefault(c.getId(), 0)))
                .toList();
    }
}

