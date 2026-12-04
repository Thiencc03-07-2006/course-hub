package com.coursehub.service.impl;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.response.*;
import com.coursehub.entity.*;
import com.coursehub.enums.CourseStatus;
import com.coursehub.enums.PaymentStatus;
import com.coursehub.enums.ReportStatus;
import com.coursehub.enums.UserStatus;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.mapper.CourseMapper;
import com.coursehub.repository.*;
import com.coursehub.service.AdminService;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AdminServiceImpl implements AdminService {

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final CategoryRepository categoryRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final RoleRepository roleRepository;
    private final WishlistRepository wishlistRepository;
    private final FavoriteRepository favoriteRepository;
    private final OrderRepository orderRepository;
    private final ReportRepository reportRepository;
    private final ChapterRepository chapterRepository;
    private final CourseMapper courseMapper;

    @Override
    @Transactional(readOnly = true)
    public AdminDashboardStatsResponse getDashboardStats() {
        long totalUsers = userRepository.count((root, query, cb) -> cb.isNull(root.get("deletedAt")));
        long totalCourses = courseRepository.count((root, query, cb) -> cb.isNull(root.get("deletedAt")));
        long totalCategories = categoryRepository.count();
        long totalEnrollments = enrollmentRepository.count();

        List<UserEntity> recentUserEntities = userRepository.findAll(
                (root, query, cb) -> cb.isNull(root.get("deletedAt")),
                PageRequest.of(0, 5, Sort.by("createdAt").descending())
        ).getContent();

        List<CourseEntity> recentCourseEntities = courseRepository.findAll(
                (root, query, cb) -> cb.isNull(root.get("deletedAt")),
                PageRequest.of(0, 5, Sort.by("createdAt").descending())
        ).getContent();

        List<UserProfileResponse> recentUsers = recentUserEntities.stream()
                .map(this::mapToProfileResponse)
                .collect(Collectors.toList());

        List<CourseResponse> recentCourses = mapCourseList(recentCourseEntities);

        // Wishlist & Reports Stats
        long totalWishlist = wishlistRepository.count();
        List<CourseEntity> topFavoriteEntities = favoriteRepository.findTopFavoriteCourses(PageRequest.of(0, 10));
        List<CourseResponse> top10FavoriteCourses = mapCourseList(topFavoriteEntities);

        long totalCourseReports = reportRepository.countByReportableType("COURSE");
        long totalCommentReports = reportRepository.countByReportableType("COMMENT") + reportRepository.countByReportableType("REVIEW");
        long pendingReportsCount = reportRepository.countByStatus(ReportStatus.PENDING)
                + reportRepository.countByStatus(ReportStatus.AUTO_ESCALATED);
        long resolvedReportsCount = reportRepository.countByStatus(ReportStatus.RESOLVED);

        return AdminDashboardStatsResponse.builder()
                .totalUsers(totalUsers)
                .totalCourses(totalCourses)
                .totalCategories(totalCategories)
                .totalEnrollments(totalEnrollments)
                .recentUsers(recentUsers)
                .recentCourses(recentCourses)
                .totalWishlist(totalWishlist)
                .top10FavoriteCourses(top10FavoriteCourses)
                .totalCourseReports(totalCourseReports)
                .totalCommentReports(totalCommentReports)
                .pendingReportsCount(pendingReportsCount)
                .resolvedReportsCount(resolvedReportsCount)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<UserProfileResponse> searchUsers(String keyword, String status, String role, int page, int size) {
        Specification<UserEntity> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));

            if (keyword != null && !keyword.isBlank()) {
                String likePattern = "%" + keyword.toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("email")), likePattern),
                        cb.like(cb.lower(root.get("fullName")), likePattern)
                ));
            }

            if (status != null && !status.isBlank()) {
                try {
                    predicates.add(cb.equal(root.get("status"), UserStatus.valueOf(status.toUpperCase())));
                } catch (IllegalArgumentException e) {
                    log.warn("Invalid user status filter: {}", status);
                }
            }

            if (role != null && !role.isBlank()) {
                Join<UserEntity, RoleEntity> userRoleJoin = root.join("roles");
                predicates.add(cb.equal(userRoleJoin.get("name"), role.toUpperCase()));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<UserEntity> result = userRepository.findAll(
                spec, PageRequest.of(com.coursehub.util.AppUtils.clampPage(page), com.coursehub.util.AppUtils.clampSize(size), Sort.by("createdAt").descending()));

        return PageResponse.from(result.map(this::mapToProfileResponse));
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileResponse getUserDetail(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        if (user.getDeletedAt() != null) {
            throw new ResourceNotFoundException("User", "id", userId);
        }
        return mapToProfileResponse(user);
    }

    @Override
    @Transactional
    public UserProfileResponse updateUserStatus(UUID userId, String status) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        if (user.getDeletedAt() != null) {
            throw new BadRequestException("VALID_001", "Không thể cập nhật trạng thái của tài khoản đã xóa.");
        }

        try {
            UserStatus newStatus = UserStatus.valueOf(status.toUpperCase());
            if (user.hasRole(com.coursehub.constant.AppConstants.ROLE_ADMIN) && newStatus != UserStatus.ACTIVE) {
                throw new org.springframework.security.access.AccessDeniedException("Không thể khóa hoặc vô hiệu hóa tài khoản Quản trị viên.");
            }
            user.setStatus(newStatus);
            userRepository.save(user);

            if (newStatus == UserStatus.BANNED || newStatus == UserStatus.SOFT_LOCKED || newStatus == UserStatus.DELETED) {
                // Revoke all refresh tokens to log out locked/banned/deleted user
                refreshTokenRepository.revokeAllByUserId(userId);
                log.info("Locked/banned user {} (status={}) and revoked all active sessions", userId, newStatus);
            }

            return mapToProfileResponse(user);
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("VALID_001", "Trạng thái người dùng không hợp lệ: " + status);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CourseResponse> getCoursesForReview(String keyword, String status, int page, int size) {
        Specification<CourseEntity> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));

            if (keyword != null && !keyword.isBlank()) {
                String likePattern = "%" + keyword.toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(root.get("title")), likePattern));
            }

            if (status != null && !status.isBlank()) {
                if ("BLOCKED".equalsIgnoreCase(status)) {
                    predicates.add(root.get("status").in(CourseStatus.BLOCKED, CourseStatus.BLOCKED_EDITED));
                } else {
                    try {
                        predicates.add(cb.equal(root.get("status"), CourseStatus.valueOf(status.toUpperCase())));
                    } catch (IllegalArgumentException e) {
                        log.warn("Invalid course status filter: {}", status);
                    }
                }
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<CourseEntity> result = courseRepository.findAll(
                spec, PageRequest.of(com.coursehub.util.AppUtils.clampPage(page), com.coursehub.util.AppUtils.clampSize(size), Sort.by("createdAt").descending()));

        List<UUID> courseIds = result.getContent().stream().map(CourseEntity::getId).toList();
        Map<UUID, Long> studentCounts = enrollmentRepository.countMapByCourseIds(courseIds);
        Map<UUID, Integer> chapterCounts = chapterRepository.countMapByCourseIds(courseIds);
        return PageResponse.from(result.map(c -> courseMapper.toResponse(
                c,
                studentCounts.getOrDefault(c.getId(), 0L),
                chapterCounts.getOrDefault(c.getId(), 0))));
    }

    private UserProfileResponse mapToProfileResponse(UserEntity user) {
        InstructorProfileResponse instructorResponse = null;
        if (user.getInstructorProfile() != null) {
            instructorResponse = InstructorProfileResponse.summaryFrom(user.getInstructorProfile());
        }

        return UserProfileResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phoneNumber(user.getPhoneNumber())
                .avatarUrl(user.getAvatarUrl())
                .bio(user.getBio())
                .status(user.getStatus().name())
                .roles(user.getRoles().stream().map(RoleEntity::getName).collect(Collectors.toSet()))
                .createdAt(user.getCreatedAt())
                .instructorProfile(instructorResponse)
                .build();
    }

    private List<CourseResponse> mapCourseList(List<CourseEntity> courses) {
        if (courses == null || courses.isEmpty()) {
            return List.of();
        }
        List<UUID> courseIds = courses.stream().map(CourseEntity::getId).toList();
        Map<UUID, Long> studentCounts = enrollmentRepository.countMapByCourseIds(courseIds);
        Map<UUID, Integer> chapterCounts = chapterRepository.countMapByCourseIds(courseIds);
        return courseMapper.toResponseList(courses, studentCounts, chapterCounts);
    }

    @Override
    @Transactional(readOnly = true)
    public SystemStatisticsResponse getSystemStatistics() {
        long totalUsers = userRepository.count((root, query, cb) -> cb.isNull(root.get("deletedAt")));
        long totalStudents = userRepository.countUsersByRoleName("ROLE_STUDENT");
        long totalInstructor = userRepository.countUsersByRoleName("ROLE_INSTRUCTOR");
        long totalCourses = courseRepository.count((root, query, cb) -> cb.isNull(root.get("deletedAt")));
        long totalEnrollments = enrollmentRepository.count();

        java.math.BigDecimal totalRevenue = orderRepository.sumFinalAmountByPaymentStatus(PaymentStatus.COMPLETED);
        if (totalRevenue == null) {
            totalRevenue = java.math.BigDecimal.ZERO;
        }

        return SystemStatisticsResponse.builder()
                .totalUsers(totalUsers)
                .totalStudents(totalStudents)
                .totalInstructor(totalInstructor)
                .totalCourses(totalCourses)
                .totalEnrollments(totalEnrollments)
                .totalRevenue(totalRevenue)
                .build();
    }

    private static final Set<String> ASSIGNABLE_SYSTEM_ROLES = Set.of(
            AppConstants.ROLE_STUDENT,
            AppConstants.ROLE_INSTRUCTOR
    );

    @Override
    @Transactional
    public UserProfileResponse addUserRole(UUID userId, String roleName) {
        String cleanRoleName = normalizeAndValidateAssignableRole(roleName, "thêm");

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        if (user.getDeletedAt() != null) {
            throw new BadRequestException("VALID_001", "Không thể chỉnh sửa vai trò của người dùng đã bị xóa.");
        }

        if (user.hasRole(cleanRoleName)) {
            throw new BadRequestException("VALID_001", "Người dùng đã có vai trò này.");
        }

        RoleEntity role = roleRepository.findByName(cleanRoleName)
                .orElseThrow(() -> new ResourceNotFoundException("Role", "name", cleanRoleName));

        user.getRoles().add(role);

        // If adding ROLE_INSTRUCTOR, also ensure they have an InstructorProfileEntity
        if (AppConstants.ROLE_INSTRUCTOR.equals(cleanRoleName) && user.getInstructorProfile() == null) {
            InstructorProfileEntity profile = InstructorProfileEntity.builder()
                    .user(user)
                    .headline("Giảng viên tại CourseHub")
                    .detailedBio("Chưa cập nhật tiểu sử giảng viên.")
                    .build();
            user.setInstructorProfile(profile);
        }

        userRepository.save(user);
        log.info("Admin added role {} to user {}", cleanRoleName, userId);
        return mapToProfileResponse(user);
    }

    @Override
    @Transactional
    public UserProfileResponse removeUserRole(UUID userId, String roleName) {
        String cleanRoleName = normalizeAndValidateAssignableRole(roleName, "xóa");

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        if (user.getDeletedAt() != null) {
            throw new BadRequestException("VALID_001", "Không thể chỉnh sửa vai trò của người dùng đã bị xóa.");
        }

        if (!user.hasRole(cleanRoleName)) {
            throw new BadRequestException("VALID_001", "Người dùng không có vai trò này.");
        }

        user.getRoles().removeIf(r -> r.getName().equals(cleanRoleName));
        userRepository.save(user);
        log.info("Admin removed role {} from user {}", cleanRoleName, userId);
        return mapToProfileResponse(user);
    }

    private String normalizeAndValidateAssignableRole(String roleName, String action) {
        if (roleName == null || roleName.trim().isEmpty()) {
            throw new BadRequestException("VALID_001", "Tên vai trò không được để trống.");
        }
        String cleanRoleName = roleName.trim().toUpperCase(Locale.ROOT);
        if (AppConstants.ROLE_ADMIN.equals(cleanRoleName)) {
            throw new AccessDeniedException("Không được phép " + action + " ROLE_ADMIN");
        }
        if (!ASSIGNABLE_SYSTEM_ROLES.contains(cleanRoleName)) {
            throw new BadRequestException(
                    "VALID_001",
                    "Vai trò không hợp lệ: " + cleanRoleName + ". Chỉ cho phép ROLE_STUDENT hoặc ROLE_INSTRUCTOR."
            );
        }
        return cleanRoleName;
    }
}
