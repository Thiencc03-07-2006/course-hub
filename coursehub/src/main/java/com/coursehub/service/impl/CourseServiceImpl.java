package com.coursehub.service.impl;

import com.coursehub.constant.AppConstants;
import com.coursehub.dto.request.CreateCourseRequest;
import com.coursehub.dto.response.CourseResponse;
import com.coursehub.dto.response.PageResponse;
import com.coursehub.dto.response.ChapterResponse;
import com.coursehub.dto.response.LessonResponse;
import com.coursehub.dto.response.LearningCourseResponse;
import com.coursehub.dto.response.PublicStatsResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.CourseStatus;
import com.coursehub.enums.NotificationType;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.CourseHubException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.mapper.CourseMapper;
import com.coursehub.repository.*;
import com.coursehub.service.CourseService;
import com.coursehub.service.NotificationService;
import com.coursehub.service.CloudinaryService;
import com.coursehub.util.AppUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class CourseServiceImpl implements CourseService {

    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final CourseApprovalHistoryRepository approvalHistoryRepository;
    private final NotificationService notificationService;
    private final CloudinaryService cloudinaryService;

    private final EnrollmentRepository enrollmentRepository;
    private final ProgressRepository progressRepository;
    private final ChapterRepository chapterRepository;
    private final LessonRepository lessonRepository;
    private final CourseMapper courseMapper;

    @Override
    @Transactional
    public CourseResponse createCourse(UUID instructorId, CreateCourseRequest request) {
        UserEntity instructor = userRepository.findById(instructorId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", instructorId));

        if (!instructor.hasRole(AppConstants.ROLE_INSTRUCTOR)) {
            throw new CourseHubException("AUTHZ_002", "Chỉ giảng viên mới có thể tạo khóa học.", HttpStatus.FORBIDDEN);
        }

        CategoryEntity category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getCategoryId()));

        if (!AppUtils.isSafeHttpUrl(request.getThumbnailUrl())) {
            throw new BadRequestException("VALID_003", "URL thumbnail không hợp lệ (chỉ chấp nhận http:// hoặc https://).");
        }

        // Build unique slug
        String baseSlug = AppUtils.toSlug(request.getTitle());
        String slug = courseRepository.existsBySlugAndDeletedAtIsNull(baseSlug) ? AppUtils.toUniqueSlug(request.getTitle()) : baseSlug;

        CourseEntity course = CourseEntity.builder()
                .instructor(instructor)
                .category(category)
                .title(request.getTitle())
                .slug(slug)
                .shortDescription(request.getShortDescription())
                .description(request.getDescription() != null ? request.getDescription() : "")
                .price(request.getPrice())
                .level(request.getLevel())
                .language(request.getLanguage() != null ? request.getLanguage() : "Vietnamese")
                .status(CourseStatus.DRAFT)
                .thumbnailUrl(request.getThumbnailUrl())
                .build();

        courseRepository.save(course);
        log.info("Course created: {} by instructor: {}", slug, instructorId);
        return courseMapper.toResponse(course, 0L, 0);
    }

    @Override
    @Transactional(readOnly = true)
    public CourseResponse getCourseBySlug(String slug, UUID currentUserId) {
        CourseEntity course = courseRepository.findBySlugAndDeletedAtIsNull(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "slug", slug));
        validateCourseAccess(course, currentUserId);
        return buildCourseWithPreviewCurriculum(course);
    }

    @Override
    @Transactional(readOnly = true)
    public CourseResponse getCourseById(UUID courseId, UUID currentUserId) {
        CourseEntity course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        if (course.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Course", "id", courseId);
        }
        validateCourseAccess(course, currentUserId);
        return mapSingleCourse(course);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CourseResponse> getInstructorCourses(UUID instructorId, int page, int size) {
        Pageable pageable = PageRequest.of(AppUtils.clampPage(page), AppUtils.clampSize(size), Sort.by("createdAt").descending());
        Page<CourseEntity> coursePage = courseRepository.findByInstructorIdAndDeletedAtIsNull(instructorId, pageable);
        return mapCoursePage(coursePage);
    }

    @Override
    @Transactional
    public CourseResponse updateCourse(UUID instructorId, UUID courseId, CreateCourseRequest request) {
        CourseEntity course = findCourseOwnedBy(courseId, instructorId);

        if (!course.isEditable()) {
            throw new BadRequestException("VALID_001",
                    "Chỉ có thể chỉnh sửa khóa học ở trạng thái DRAFT, REJECTED, BLOCKED hoặc BLOCKED_EDITED.");
        }

        boolean wasBlocked = course.getStatus() == CourseStatus.BLOCKED;

        if (request.getTitle() != null && !request.getTitle().equals(course.getTitle())) {
            String baseSlug = AppUtils.toSlug(request.getTitle());
            String slug = courseRepository.existsBySlugAndDeletedAtIsNull(baseSlug) ? AppUtils.toUniqueSlug(request.getTitle()) : baseSlug;
            course.setTitle(request.getTitle());
            course.setSlug(slug);
        }
        if (request.getShortDescription() != null) course.setShortDescription(request.getShortDescription());
        if (request.getDescription() != null) course.setDescription(request.getDescription());
        if (request.getPrice() != null) course.setPrice(request.getPrice());
        if (request.getCategoryId() != null) {
            CategoryEntity category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getCategoryId()));
            course.setCategory(category);
        }
        if (request.getLevel() != null) course.setLevel(request.getLevel());
        if (request.getLanguage() != null) course.setLanguage(request.getLanguage());
        if (request.getThumbnailUrl() != null) {
            if (!AppUtils.isSafeHttpUrl(request.getThumbnailUrl())) {
                throw new BadRequestException("VALID_003", "URL thumbnail không hợp lệ (chỉ chấp nhận http:// hoặc https://).");
            }
            course.setThumbnailUrl(request.getThumbnailUrl());
        }

        course.setUpdatedAt(LocalDateTime.now());

        courseRepository.save(course);
        return mapSingleCourse(course);
    }

    @Override
    @Transactional
    public String uploadThumbnail(UUID instructorId, UUID courseId, MultipartFile file) {
        if (!AppUtils.isAllowedContentType(file, AppConstants.ALLOWED_IMAGE_TYPES)
                || !AppUtils.hasValidMagicBytes(file, "IMAGE")) {
            throw new BadRequestException("VALID_003", "Định dạng ảnh không hợp lệ.");
        }
        if (!AppUtils.isWithinSizeLimit(file, AppConstants.MAX_THUMBNAIL_SIZE_BYTES)) {
            throw new BadRequestException("VALID_002", "Thumbnail không được vượt quá 5MB.");
        }

        CourseEntity course = findCourseOwnedBy(courseId, instructorId);

        try {
            String url = cloudinaryService.uploadFile(file, "coursehub/thumbnail");
            course.setThumbnailUrl(url);
            courseRepository.save(course);
            return url;
        } catch (Exception e) {
            throw new BadRequestException("SYS_001", "Lỗi upload thumbnail: " + e.getMessage());
        }
    }

    @Override
    @Transactional
    public void submitForReview(UUID instructorId, UUID courseId) {
        CourseEntity course = findCourseOwnedBy(courseId, instructorId);

        if (course.getStatus() != CourseStatus.DRAFT && 
            course.getStatus() != CourseStatus.REJECTED && 
            course.getStatus() != CourseStatus.BLOCKED) {
            throw new BadRequestException("COURSE_003", 
                "Khóa học phải ở trạng thái DRAFT, REJECTED hoặc BLOCKED mới có thể gửi duyệt.");
        }
        validateCourseReadyForSubmit(course);

        if (course.getStatus() == CourseStatus.BLOCKED) {
            course.setStatus(CourseStatus.BLOCKED_EDITED);
        } else {
            course.setStatus(CourseStatus.PENDING_REVIEW);
            course.setRejectedReason(null);
            course.setRejectedBy(null);
            course.setRejectedAt(null);
        }
        courseRepository.save(course);

        saveApprovalHistory(course, instructorId, "SUBMIT", "Giảng viên gửi duyệt");
        log.info("Course {} submitted for review by instructor {}", courseId, instructorId);
    }

    @Override
    @Transactional
    public void deleteCourse(UUID instructorId, UUID courseId) {
        CourseEntity course = findCourseOwnedBy(courseId, instructorId);
        if (course.getStatus() != CourseStatus.DRAFT && course.getStatus() != CourseStatus.REJECTED) {
            throw new BadRequestException("VALID_001", "Chỉ có thể xóa khóa học ở trạng thái DRAFT hoặc REJECTED.");
        }
        course.setDeletedAt(java.time.LocalDateTime.now());
        course.setSlug(course.getSlug() + "-deleted-" + System.currentTimeMillis());
        courseRepository.save(course);
    }

    @Override
    @Transactional
    public void approveCourse(UUID adminId, UUID courseId, String note) {
        CourseEntity course = courseRepository.findById(courseId)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        if (course.getStatus() != CourseStatus.PENDING_REVIEW && course.getStatus() != CourseStatus.BLOCKED_EDITED) {
            throw new BadRequestException("COURSE_STATUS_INVALID", "Chỉ có thể duyệt khóa học đang chờ kiểm duyệt.");
        }
        course.setStatus(CourseStatus.PUBLISHED);
        course.setRejectedReason(null);
        course.setRejectedBy(null);
        course.setRejectedAt(null);
        course.setBlockedReason(null);
        course.setBlockedBy(null);
        course.setBlockedAt(null);
        courseRepository.save(course);
        saveApprovalHistory(course, adminId, "APPROVE", note);

        notificationService.sendNotification(
                course.getInstructor().getId(),
                "Khóa học được duyệt",
                "Khóa học \"" + course.getTitle() + "\" đã được duyệt và đang hiển thị công khai.",
                NotificationType.COURSE_APPROVED,
                "/instructor/courses/" + courseId + "/chapters");
    }

    @Override
    @Transactional
    public void rejectCourse(UUID adminId, UUID courseId, String note) {
        CourseEntity course = courseRepository.findById(courseId)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        course.setStatus(CourseStatus.REJECTED);
        course.setRejectedReason(note);
        course.setRejectedBy(adminId.toString());
        course.setRejectedAt(java.time.LocalDateTime.now());
        courseRepository.save(course);
        saveApprovalHistory(course, adminId, "REJECT", note);

        notificationService.sendNotification(
                course.getInstructor().getId(),
                "Khóa học bị từ chối",
                "Khóa học \"" + course.getTitle() + "\" bị từ chối. Lý do: " + (note != null ? note : "Không có"),
                NotificationType.COURSE_REJECTED,
                "/instructor/courses/" + courseId + "/chapters");
    }

    @Override
    @Transactional
    public void blockCourse(UUID adminId, UUID courseId, String note) {
        CourseEntity course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        course.setStatus(CourseStatus.BLOCKED);
        courseRepository.save(course);
        saveApprovalHistory(course, adminId, "BLOCK", note);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CourseResponse> searchCourses(String keyword, Long categoryId, String level,
                                                      BigDecimal minPrice, BigDecimal maxPrice, BigDecimal rating,
                                                      String language, String sortBy, int page, int size) {
        return searchCourses(keyword, categoryId, level, minPrice, maxPrice, rating, language, null, sortBy, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CourseResponse> searchCourses(String keyword, Long categoryId, String level,
                                                      BigDecimal minPrice, BigDecimal maxPrice, BigDecimal rating,
                                                      String language, UUID instructorId, String sortBy, int page, int size) {
        Pageable pageable = buildPageable(sortBy, page, size);

        Specification<CourseEntity> spec = buildSearchSpec(keyword, categoryId, level, minPrice, maxPrice, rating, language, instructorId);
        Page<CourseEntity> result = courseRepository.findAll(spec, pageable);
        return mapCoursePage(result);
    }

    // ==================== PRIVATE HELPERS ====================

    private CourseEntity findCourseOwnedBy(UUID courseId, UUID instructorId) {
        CourseEntity course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        if (!course.isOwnedBy(instructorId)) {
            throw new CourseHubException("AUTHZ_003", "Bạn không phải chủ sở hữu của khóa học này.", HttpStatus.FORBIDDEN);
        }
        return course;
    }

    private void validateCourseAccess(CourseEntity course, UUID currentUserId) {
        if (course.getStatus() == CourseStatus.PUBLISHED) return;
        if (currentUserId != null && (course.isOwnedBy(currentUserId))) return;
        throw new ResourceNotFoundException("Course", "id", course.getId());
    }

    private void validateCourseReadyForSubmit(CourseEntity course) {
        if (course.getThumbnailUrl() == null || course.getThumbnailUrl().isBlank()) {
            throw new BadRequestException("COURSE_003", "Khóa học cần có thumbnail trước khi gửi duyệt.");
        }
        if (course.getChapters() == null || course.getChapters().isEmpty()) {
            throw new BadRequestException("COURSE_003", "Khóa học cần có ít nhất 1 chương và 1 bài học.");
        }
    }

    private void saveApprovalHistory(CourseEntity course, UUID actorId, String action, String note) {
        UserEntity actor = userRepository.getReferenceById(actorId);
        CourseApprovalHistoryEntity history = CourseApprovalHistoryEntity.builder()
                .course(course)
                .actor(actor)
                .action(action)
                .note(note)
                .build();
        approvalHistoryRepository.save(history);
    }

    private Specification<CourseEntity> buildSearchSpec(String keyword, Long categoryId, String level,
                                                        BigDecimal minPrice, BigDecimal maxPrice, BigDecimal rating, String language, UUID instructorId) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), CourseStatus.PUBLISHED));
            predicates.add(cb.isNull(root.get("deletedAt")));
            
            if (keyword != null && !keyword.isBlank()) {
                String likePattern = "%" + keyword.toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), likePattern),
                        cb.like(cb.lower(root.get("shortDescription")), likePattern),
                        cb.like(cb.lower(root.get("instructor").get("fullName")), likePattern)
                ));
            }
            if (categoryId != null) predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            if (level != null && !level.isBlank()) predicates.add(cb.equal(root.get("level").as(String.class), level.toUpperCase()));
            if (minPrice != null) predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            if (maxPrice != null) predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            if (rating != null) predicates.add(cb.greaterThanOrEqualTo(root.get("averageRating"), rating));
            if (language != null && !language.isBlank()) predicates.add(cb.equal(root.get("language"), language));
            if (instructorId != null) predicates.add(cb.equal(root.get("instructor").get("id"), instructorId));
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private Pageable buildPageable(String sortBy, int page, int size) {
        int safePage = AppUtils.clampPage(page);
        int pageSize = AppUtils.clampSize(size);
        Sort sort = switch (sortBy != null ? sortBy.toLowerCase() : "newest") {
            case "rating" -> Sort.by("averageRating").descending();
            case "popular" -> Sort.by("totalReviews").descending();
            case "price_asc" -> Sort.by("price").ascending();
            case "price_desc" -> Sort.by("price").descending();
            default -> Sort.by("createdAt").descending();
        };
        return PageRequest.of(safePage, pageSize, sort);
    }

    private CourseResponse mapSingleCourse(CourseEntity course) {
        long totalStudents = enrollmentRepository.countByCourseId(course.getId());
        int totalChapters = (int) chapterRepository.countByCourseId(course.getId());
        return courseMapper.toResponse(course, totalStudents, totalChapters);
    }

    private PageResponse<CourseResponse> mapCoursePage(Page<CourseEntity> coursePage) {
        List<CourseEntity> courses = coursePage.getContent();
        List<UUID> courseIds = courses.stream().map(CourseEntity::getId).toList();
        Map<UUID, Long> studentCounts = enrollmentRepository.countMapByCourseIds(courseIds);
        Map<UUID, Integer> chapterCounts = chapterRepository.countMapByCourseIds(courseIds);
        return PageResponse.from(coursePage.map(c -> courseMapper.toResponse(
                c,
                studentCounts.getOrDefault(c.getId(), 0L),
                chapterCounts.getOrDefault(c.getId(), 0))));
    }

    private CourseResponse buildCourseWithPreviewCurriculum(CourseEntity course) {
        List<ChapterEntity> chapterEntities = chapterRepository.findByCourseIdOrderByOrderIndexAsc(course.getId());
        long totalStudents = enrollmentRepository.countByCourseId(course.getId());
        CourseResponse response = courseMapper.toResponse(course, totalStudents, chapterEntities.size());
        List<ChapterResponse> chapters = loadCourseCurriculum(course.getId(), chapterEntities, false, null);
        response.setChapters(chapters);
        response.setTotalLessons(chapters.stream().mapToInt(c -> c.getLessons() != null ? c.getLessons().size() : 0).sum());
        return response;
    }

    private List<ChapterResponse> loadCourseCurriculum(
            UUID courseId,
            List<ChapterEntity> chapterEntities,
            boolean fullContent,
            Set<UUID> completedLessonIds) {
        Map<UUID, List<LessonEntity>> lessonsByChapter = lessonRepository
                .findByCourseIdWithResourceOrderByChapterAndOrderIndex(courseId)
                .stream()
                .collect(Collectors.groupingBy(l -> l.getChapter().getId()));

        return chapterEntities.stream()
                .map(chapter -> {
                    List<LessonResponse> lessons = lessonsByChapter.getOrDefault(chapter.getId(), List.of())
                            .stream()
                            .map(lesson -> {
                                LessonResourceEntity resource = lesson.getResource();
                                boolean showContent = fullContent || Boolean.TRUE.equals(lesson.getIsPreview());
                                LessonResponse.LessonResponseBuilder builder = LessonResponse.builder()
                                        .id(lesson.getId())
                                        .title(lesson.getTitle())
                                        .orderIndex(lesson.getOrderIndex())
                                        .lessonType(lesson.getLessonType())
                                        .isPreview(lesson.getIsPreview())
                                        .resourceUrl(showContent && resource != null ? resource.getResourceUrl() : null)
                                        .textContent(showContent && resource != null ? resource.getTextContent() : null)
                                        .durationSeconds(resource != null ? resource.getDurationSeconds() : null)
                                        .isDownloadable(resource != null && resource.getIsDownloadable())
                                        .videoStatus(resource != null && resource.getVideoStatus() != null
                                                ? resource.getVideoStatus().name()
                                                : "NONE");
                                if (completedLessonIds != null) {
                                    builder.isCompleted(completedLessonIds.contains(lesson.getId()));
                                }
                                return builder.build();
                            })
                            .collect(Collectors.toList());

                    return ChapterResponse.builder()
                            .id(chapter.getId())
                            .title(chapter.getTitle())
                            .orderIndex(chapter.getOrderIndex())
                            .lessons(lessons)
                            .build();
                })
                .collect(Collectors.toList());
    }


    @Override
    @Transactional(readOnly = true)
    public PublicStatsResponse getPublicStats() {
        return PublicStatsResponse.builder()
                .totalCourses(courseRepository.countByStatusAndDeletedAtIsNull(CourseStatus.PUBLISHED))
                .totalStudents(userRepository.countUsersByRoleName(AppConstants.ROLE_STUDENT))
                .totalInstructors(userRepository.countUsersByRoleName(AppConstants.ROLE_INSTRUCTOR))
                .totalCategories(categoryRepository.count())
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public CourseResponse getCourseDetailPublic(UUID courseId) {
        CourseEntity course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));
        if (course.getDeletedAt() != null) {
            throw new ResourceNotFoundException("Course", "id", courseId);
        }
        validateCourseAccess(course, null);
        return buildCourseWithPreviewCurriculum(course);
    }

    @Override
    @Transactional(readOnly = true)
    public LearningCourseResponse getLearningCourseContent(UUID userId, UUID courseId) {
        CourseEntity course = courseRepository.findById(courseId)
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", courseId));

        // Check if user is actively enrolled
        EnrollmentEntity enrollment = enrollmentRepository.findByUserIdAndCourseId(userId, courseId)
                .filter(e -> e.getStatus() != com.coursehub.enums.EnrollmentStatus.REFUNDED)
                .orElseThrow(() -> new BadRequestException("VALID_001", "Bạn chưa đăng ký khóa học này."));

        List<ChapterEntity> chapterEntities = chapterRepository.findByCourseIdOrderByOrderIndexAsc(courseId);
        long totalStudents = enrollmentRepository.countByCourseId(course.getId());
        CourseResponse courseResponse = courseMapper.toResponse(course, totalStudents, chapterEntities.size());

        // Load progress
        List<ProgressEntity> progressList = progressRepository.findByEnrollmentId(enrollment.getId());
        Set<UUID> completedLessonIds = progressList.stream()
                .filter(ProgressEntity::getIsCompleted)
                .map(p -> p.getLesson().getId())
                .collect(Collectors.toSet());

        List<ChapterResponse> chapters = loadCourseCurriculum(courseId, chapterEntities, true, completedLessonIds);

        return LearningCourseResponse.builder()
                .course(courseResponse)
                .chapters(chapters)
                .build();
    }

    private String getExtension(String filename) {
        if (filename == null || !filename.contains(".")) return "";
        return filename.substring(filename.lastIndexOf("."));
    }
}
