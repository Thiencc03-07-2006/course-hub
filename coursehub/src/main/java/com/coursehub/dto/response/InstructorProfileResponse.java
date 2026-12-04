package com.coursehub.dto.response;

import com.coursehub.entity.InstructorProfileEntity;

import java.util.UUID;

public record InstructorProfileResponse(
        UUID id,
        String headline,
        String detailedBio,
        String websiteUrl,
        String linkedinUrl,
        Integer totalStudents,
        Integer totalCourses,
        Double averageRating
) {
    // Payout details omitted from response for security (admin only)
    public static InstructorProfileResponse from(InstructorProfileEntity profile) {
        return new InstructorProfileResponse(
                profile.getId(),
                profile.getHeadline(),
                profile.getDetailedBio(),
                profile.getWebsiteUrl(),
                profile.getLinkedinUrl(),
                profile.getTotalStudents(),
                profile.getTotalCourses(),
                profile.getAverageRating()
        );
    }

    public static InstructorProfileResponse summaryFrom(InstructorProfileEntity profile) {
        return new InstructorProfileResponse(
                profile.getId(),
                profile.getHeadline(),
                profile.getDetailedBio(),
                profile.getWebsiteUrl(),
                profile.getLinkedinUrl(),
                null,
                null,
                null
        );
    }
}
