package com.coursehub.service.impl;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.response.ReportResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.ReportStatus;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.repository.*;
import com.coursehub.security.UserPrincipal;
import com.coursehub.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReportServiceImpl implements ReportService {

    private final ReportRepository reportRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final ReviewRepository reviewRepository;
    private final CommentRepository commentRepository;

    private UserEntity getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated() ||
                !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw new BadRequestException("REPORT_007", "Vui lòng đăng nhập để thực hiện báo cáo.");
        }
        return userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));
    }

    private ReportResponse createReport(UserEntity reporter, String type, UUID targetId, String reason, String description) {
        if (reportRepository.existsByReporterIdAndReportableTypeAndReportableId(reporter.getId(), type, targetId)) {
            throw new BadRequestException("REPORT_001", "Bạn đã gửi báo cáo cho nội dung này trước đó.");
        }

        ReportEntity report = ReportEntity.builder()
                .reporter(reporter)
                .reportableType(type)
                .reportableId(targetId)
                .reason(reason)
                .description(description)
                .status(ReportStatus.PENDING)
                .createdAt(LocalDateTime.now())
                .updatedAt(LocalDateTime.now())
                .build();

        report = reportRepository.save(report);

        long distinctReporters = reportRepository.countDistinctReportersByTarget(type, targetId);
        if (distinctReporters >= AppConstants.REPORT_AUTO_ESCALATE_THRESHOLD) {
            reportRepository.escalatePendingReportsForTarget(type, targetId);
            report.setStatus(ReportStatus.AUTO_ESCALATED);
        }
        return mapToResponse(report);
    }

    @Override
    @Transactional
    public ReportResponse reportCourse(UUID courseId, String reason, String description) {
        UserEntity reporter = getCurrentUser();
        CourseEntity course = courseRepository.findById(courseId)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));

        if (course.getInstructor().getId().equals(reporter.getId())) {
            throw new BadRequestException("REPORT_002", "Bạn không thể báo cáo khóa học của chính mình.");
        }
        return createReport(reporter, "COURSE", courseId, reason, description);
    }

    @Override
    @Transactional
    public ReportResponse reportReview(UUID reviewId, String reason, String description) {
        UserEntity reporter = getCurrentUser();
        ReviewEntity review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review", "id", reviewId));

        if (review.getEnrollment().getUser().getId().equals(reporter.getId())) {
            throw new BadRequestException("REPORT_002", "Bạn không thể báo cáo đánh giá của chính mình.");
        }
        return createReport(reporter, "REVIEW", reviewId, reason, description);
    }

    @Override
    @Transactional
    public ReportResponse reportComment(UUID commentId, String reason, String description) {
        UserEntity reporter = getCurrentUser();
        CommentEntity comment = commentRepository.findById(commentId)
                .orElseThrow(() -> new ResourceNotFoundException("Comment", "id", commentId));

        if (comment.getUser().getId().equals(reporter.getId())) {
            throw new BadRequestException("REPORT_002", "Bạn không thể báo cáo bình luận của chính mình.");
        }
        return createReport(reporter, "COMMENT", commentId, reason, description);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReportResponse> getMyCourseReports(UUID reporterId) {
        return reportRepository.findByReporterIdAndReportableType(reporterId, "COURSE").stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReportResponse> getAdminCourseReports() {
        return reportRepository.findByReportableType("COURSE").stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public ReportResponse getAdminCourseReport(UUID id) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COURSE".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại khóa học.");
        }
        return mapToResponse(report);
    }

    @Override
    @Transactional
    public ReportResponse updateCourseReportStatus(UUID id, String status, String adminNote) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COURSE".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại khóa học.");
        }
        report.setStatus(ReportStatus.valueOf(status.toUpperCase()));
        report.setAdminNote(adminNote);
        report.setUpdatedAt(LocalDateTime.now());
        report = reportRepository.save(report);
        return mapToResponse(report);
    }

    @Override
    @Transactional
    public void deleteCourseReport(UUID id) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COURSE".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại khóa học.");
        }
        reportRepository.delete(report);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReportResponse> getAdminCommentAndReviewReports() {
        return reportRepository.findCommentAndReviewReports().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public ReportResponse getAdminCommentOrReviewReport(UUID id) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COMMENT".equals(report.getReportableType()) && !"REVIEW".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại bình luận hoặc đánh giá.");
        }
        return mapToResponse(report);
    }

    @Override
    @Transactional
    public ReportResponse updateCommentOrReviewReportStatus(UUID id, String status, String adminNote) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COMMENT".equals(report.getReportableType()) && !"REVIEW".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại bình luận hoặc đánh giá.");
        }
        
        ReportStatus reportStatus = parseReportStatus(status);
        report.setStatus(reportStatus);
        report.setAdminNote(adminNote);
        report.setUpdatedAt(LocalDateTime.now());
        report = reportRepository.save(report);

        // Auto-hide target comment/review if the report status becomes RESOLVED
        if (reportStatus == ReportStatus.RESOLVED) {
            if ("COMMENT".equals(report.getReportableType())) {
                commentRepository.findById(report.getReportableId()).ifPresent(c -> {
                    c.setIsHidden(true);
                    commentRepository.save(c);
                });
            } else if ("REVIEW".equals(report.getReportableType())) {
                reviewRepository.findById(report.getReportableId()).ifPresent(r -> {
                    r.setIsHidden(true);
                    reviewRepository.save(r);
                });
            }
        }

        return mapToResponse(report);
    }

    @Override
    @Transactional
    public void deleteCommentOrReviewReport(UUID id) {
        ReportEntity report = reportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", id));
        if (!"COMMENT".equals(report.getReportableType()) && !"REVIEW".equals(report.getReportableType())) {
            throw new BadRequestException("REPORT_003", "Báo cáo này không thuộc loại bình luận hoặc đánh giá.");
        }
        reportRepository.delete(report);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReportResponse> getAllReports() {
        return reportRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional
    public ReportResponse updateReportStatus(UUID reportId, String status) {
        ReportEntity report = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResourceNotFoundException("Report", "id", reportId));
        ReportStatus reportStatus = parseReportStatus(status);
        report.setStatus(reportStatus);
        report.setUpdatedAt(LocalDateTime.now());
        report = reportRepository.save(report);

        // Auto-hide target comment/review if the report status becomes RESOLVED
        if (reportStatus == ReportStatus.RESOLVED) {
            if ("COMMENT".equals(report.getReportableType())) {
                commentRepository.findById(report.getReportableId()).ifPresent(c -> {
                    c.setIsHidden(true);
                    commentRepository.save(c);
                });
            } else if ("REVIEW".equals(report.getReportableType())) {
                reviewRepository.findById(report.getReportableId()).ifPresent(r -> {
                    r.setIsHidden(true);
                    reviewRepository.save(r);
                });
            }
        }

        return mapToResponse(report);
    }

    private ReportResponse mapToResponse(ReportEntity report) {
        String targetTitle = "Nội dung đã bị xóa hoặc không tìm thấy";
        try {
            if ("COURSE".equals(report.getReportableType())) {
                targetTitle = courseRepository.findById(report.getReportableId())
                        .map(CourseEntity::getTitle)
                        .orElse(targetTitle);
            } else if ("COMMENT".equals(report.getReportableType())) {
                targetTitle = commentRepository.findById(report.getReportableId())
                        .map(CommentEntity::getContent)
                        .orElse(targetTitle);
            } else if ("REVIEW".equals(report.getReportableType())) {
                targetTitle = reviewRepository.findById(report.getReportableId())
                        .map(ReviewEntity::getComment)
                        .orElse(targetTitle);
            }
        } catch (Exception e) {
            // fallback
        }

        return ReportResponse.builder()
                .id(report.getId())
                .reporterId(report.getReporter().getId())
                .reporterName(report.getReporter().getFullName())
                .reportableType(report.getReportableType())
                .reportableId(report.getReportableId())
                .reason(report.getReason())
                .description(report.getDescription())
                .status(report.getStatus().name())
                .createdAt(report.getCreatedAt())
                .updatedAt(report.getUpdatedAt())
                .adminNote(report.getAdminNote())
                .targetTitle(targetTitle)
                .build();
    }

    private ReportStatus parseReportStatus(String status) {
        if (status == null || status.isBlank()) {
            throw new BadRequestException("REPORT_003", "Trạng thái báo cáo không được để trống.");
        }
        try {
            return ReportStatus.valueOf(status.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("REPORT_003", "Trạng thái báo cáo không hợp lệ: " + status);
        }
    }
}
