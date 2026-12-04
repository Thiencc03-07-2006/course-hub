package com.coursehub.mapper;

import com.coursehub.dto.response.AdminCourseDetailResponse;
import com.coursehub.dto.response.AdminCourseResponse;
import com.coursehub.dto.response.CourseResponse;
import com.coursehub.dto.response.OrderResponse;
import com.coursehub.dto.response.PageResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.*;
import com.coursehub.exception.CourseHubException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.repository.*;
import com.coursehub.service.AdminCourseService;
import com.coursehub.service.CourseService;
import com.coursehub.service.OrderService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
@Transactional
@DisplayName("Phase 2 CourseMapper, Batch Query & N+1 Optimization Integration Tests")
class Phase2CourseMapperAndBatchQueryTest {

    @Autowired private CourseMapper courseMapper;
    @Autowired private CourseService courseService;
    @Autowired private AdminCourseService adminCourseService;
    @Autowired private OrderService orderService;

    @Autowired private UserRepository userRepository;
    @Autowired private RoleRepository roleRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private ChapterRepository chapterRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private LessonResourceRepository lessonResourceRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private OrderRepository orderRepository;
    @Autowired private OrderItemRepository orderItemRepository;

    @Autowired private EntityManager em;
    @Autowired private EntityManagerFactory emf;

    private RoleEntity ensureRole(String roleName) {
        return roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.save(RoleEntity.builder().name(roleName).description(roleName).build()));
    }

    private UserEntity createUser(String email, String fullName, String roleName) {
        RoleEntity role = ensureRole(roleName);
        UserEntity user = UserEntity.builder()
                .email(email)
                .passwordHash("hashed")
                .fullName(fullName)
                .status(UserStatus.ACTIVE)
                .roles(new java.util.HashSet<>(List.of(role)))
                .build();
        if ("ROLE_INSTRUCTOR".equals(roleName)) {
            user.setInstructorProfile(InstructorProfileEntity.builder()
                    .user(user)
                    .headline("Senior Instructor")
                    .detailedBio("Experienced engineer")
                    .build());
        }
        return userRepository.save(user);
    }

    private CategoryEntity createCategory(String slug) {
        return categoryRepository.save(CategoryEntity.builder()
                .name("Category " + slug)
                .slug(slug + "-" + UUID.randomUUID().toString().substring(0, 6))
                .build());
    }

    private CourseEntity createCourse(
            UserEntity instructor,
            CategoryEntity category,
            String title,
            CourseStatus status,
            LocalDateTime deletedAt) {
        return courseRepository.save(CourseEntity.builder()
                .instructor(instructor)
                .category(category)
                .title(title)
                .slug("slug-" + UUID.randomUUID().toString().substring(0, 8))
                .shortDescription("Short description with enough characters for validation.")
                .description("Detailed description")
                .price(BigDecimal.valueOf(199))
                .level(CourseLevel.BEGINNER)
                .language("Vietnamese")
                .status(status)
                .deletedAt(deletedAt)
                .averageRating(BigDecimal.valueOf(4.5))
                .totalReviews(3)
                .build());
    }

    private void addChaptersAndLessons(CourseEntity course, int chapterCount, int lessonsPerChapter) {
        for (int c = 1; c <= chapterCount; c++) {
            ChapterEntity chapter = chapterRepository.save(ChapterEntity.builder()
                    .course(course)
                    .title("Chapter " + c)
                    .orderIndex(c)
                    .build());
            for (int l = 1; l <= lessonsPerChapter; l++) {
                LessonEntity lesson = lessonRepository.save(LessonEntity.builder()
                        .chapter(chapter)
                        .title("Lesson " + c + "." + l)
                        .orderIndex(l)
                        .lessonType(LessonType.TEXT)
                        .isPreview(l == 1)
                        .build());
                lessonResourceRepository.save(LessonResourceEntity.builder()
                        .lesson(lesson)
                        .textContent("Content " + c + "." + l)
                        .isDownloadable(false)
                        .build());
            }
        }
    }

    @Test
    @DisplayName("1. CourseMapper maps CourseEntity fields and pre-computed stats accurately")
    void courseMapper_mapsFieldsAccurately() {
        UserEntity instructor = createUser("mapper-inst@test.com", "Inst Name", "ROLE_INSTRUCTOR");
        UserEntity admin = createUser("mapper-admin@test.com", "Admin Blocker", "ROLE_ADMIN");
        CategoryEntity category = createCategory("java");
        CourseEntity course = createCourse(instructor, category, "Spring Boot Pro", CourseStatus.BLOCKED, null);
        course.setBlockedBy(admin);
        course.setBlockedReason("Policy check");
        course.setBlockedAt(LocalDateTime.now());

        CourseResponse dto = courseMapper.toResponse(course, 42L, 5);

        assertThat(dto.getId()).isEqualTo(course.getId());
        assertThat(dto.getTitle()).isEqualTo("Spring Boot Pro");
        assertThat(dto.getTotalStudents()).isEqualTo(42L);
        assertThat(dto.getTotalChapters()).isEqualTo(5);
        assertThat(dto.getInstructor().getFullName()).isEqualTo("Inst Name");
        assertThat(dto.getInstructor().getHeadline()).isEqualTo("Senior Instructor");
        assertThat(dto.getCategory().getName()).isEqualTo(category.getName());
        assertThat(dto.getBlockedBy().getEmail()).isEqualTo("mapper-admin@test.com");
        assertThat(dto.getBlockedReason()).isEqualTo("Policy check");
    }

    @Test
    @DisplayName("2. Course without lessons & 3. Course without orders return 0 counts cleanly")
    void courseWithoutLessonsOrOrders_returnsZeroCounts() {
        UserEntity instructor = createUser("empty-inst@test.com", "Empty Inst", "ROLE_INSTRUCTOR");
        UserEntity student = createUser("empty-stu@test.com", "Empty Stu", "ROLE_STUDENT");
        CategoryEntity category = createCategory("empty");
        CourseEntity course = createCourse(instructor, category, "Zero Lessons Course", CourseStatus.PUBLISHED, null);

        em.flush();
        em.clear();

        CourseResponse detail = courseService.getCourseDetailPublic(course.getId());
        assertThat(detail.getTotalStudents()).isZero();
        assertThat(detail.getTotalChapters()).isZero();
        assertThat(detail.getTotalLessons()).isZero();
        assertThat(detail.getChapters()).isEmpty();

        PageResponse<OrderResponse> orders = orderService.getMyOrders(student.getId(), 0, 10);
        assertThat(orders.getContent()).isEmpty();
    }

    @Test
    @DisplayName("4. Course with many chapters & lessons uses single batch lesson+resource query")
    void courseWithManyLessons_batchesCurriculumFetch() {
        UserEntity instructor = createUser("cur-inst@test.com", "Cur Inst", "ROLE_INSTRUCTOR");
        CategoryEntity category = createCategory("cur");
        CourseEntity course = createCourse(instructor, category, "Multi Chapter Course", CourseStatus.PUBLISHED, null);
        addChaptersAndLessons(course, 4, 3); // 4 chapters, 12 lessons, 12 resources

        em.flush();
        em.clear();

        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        CourseResponse detail = courseService.getCourseDetailPublic(course.getId());
        long statementCount = stats.getPrepareStatementCount();

        assertThat(detail.getTotalChapters()).isEqualTo(4);
        assertThat(detail.getTotalLessons()).isEqualTo(12);
        assertThat(detail.getChapters()).hasSize(4);
        assertThat(detail.getChapters().get(0).getLessons()).hasSize(3);
        // Without batch query: 1 + 4 (lessons) + 12 (resources) + counts >= 20 queries.
        // With batch fetch: course + enrollment count + chapters + 1 batch lessons+resources + instructor/category <= 8 queries.
        assertThat(statementCount).isLessThanOrEqualTo(8L);
    }

    @Test
    @DisplayName("5. Multiple courses & orders execute O(1) batch count/item queries instead of N+1")
    void listOfMultipleCoursesAndOrders_usesConstantBatchQueries() {
        UserEntity instructor = createUser("batch-inst@test.com", "Batch Inst", "ROLE_INSTRUCTOR");
        UserEntity student = createUser("batch-stu@test.com", "Batch Stu", "ROLE_STUDENT");
        CategoryEntity category = createCategory("batch");

        List<CourseEntity> courses = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            CourseEntity c = createCourse(instructor, category, "Batch Course " + i, CourseStatus.PUBLISHED, null);
            addChaptersAndLessons(c, 2, 1);
            enrollmentRepository.save(EnrollmentEntity.builder()
                    .user(student)
                    .course(c)
                    .status(EnrollmentStatus.ACTIVE)
                    .build());
            OrderEntity order = orderRepository.save(OrderEntity.builder()
                    .user(student)
                    .totalAmount(BigDecimal.valueOf(199))
                    .discountAmount(BigDecimal.ZERO)
                    .finalAmount(BigDecimal.valueOf(199))
                    .paymentStatus(PaymentStatus.COMPLETED)
                    .transactionId("TX-" + i)
                    .build());
            orderItemRepository.save(OrderItemEntity.builder()
                    .order(order)
                    .course(c)
                    .price(BigDecimal.valueOf(199))
                    .build());
            courses.add(c);
        }

        em.flush();
        em.clear();

        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();

        // Search 5 courses: 1 page query + 1 count + 1 batch student count + 1 batch chapter count = 4 queries!
        stats.clear();
        PageResponse<CourseResponse> searchResult = courseService.searchCourses(
                "Batch Course", null, null, null, null, null, null, null, "newest", 0, 10);
        long searchStatements = stats.getPrepareStatementCount();

        assertThat(searchResult.getContent()).hasSize(5);
        assertThat(searchResult.getContent()).allSatisfy(c -> {
            assertThat(c.getTotalStudents()).isEqualTo(1L);
            assertThat(c.getTotalChapters()).isEqualTo(2);
        });
        assertThat(searchStatements).isLessThanOrEqualTo(5L);

        // Fetch 5 orders: 1 page query + 1 count + 1 batch orderItem+course query = 3 queries!
        em.clear();
        stats.clear();
        PageResponse<OrderResponse> orders = orderService.getMyOrders(student.getId(), 0, 10);
        long orderStatements = stats.getPrepareStatementCount();

        assertThat(orders.getContent()).hasSize(5);
        assertThat(orders.getContent()).allSatisfy(o -> assertThat(o.items()).hasSize(1));
        assertThat(orderStatements).isLessThanOrEqualTo(4L);
    }

    @Test
    @DisplayName("6. Soft-deleted course is excluded from public/admin lists and throws ResourceNotFoundException on detail")
    void softDeletedCourse_excludedAndRejected() {
        UserEntity instructor = createUser("del-inst@test.com", "Del Inst", "ROLE_INSTRUCTOR");
        CategoryEntity category = createCategory("del");
        CourseEntity deletedCourse = createCourse(
                instructor, category, "Deleted Course Target", CourseStatus.PUBLISHED, LocalDateTime.now());

        em.flush();
        em.clear();

        PageResponse<CourseResponse> publicSearch = courseService.searchCourses(
                "Deleted Course Target", null, null, null, null, null, null, null, "newest", 0, 10);
        assertThat(publicSearch.getContent()).isEmpty();

        PageResponse<AdminCourseResponse> adminList = adminCourseService.getCourses(
                null, null, null, "Deleted Course Target", 0, 10);
        assertThat(adminList.getContent()).isEmpty();

        assertThatThrownBy(() -> courseService.getCourseDetailPublic(deletedCourse.getId()))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    @DisplayName("7. Different statuses & 8. Admin vs normal user access preserve API contract")
    void statusesAndAdminVsRegularUserAccess() {
        UserEntity instructor = createUser("stat-inst@test.com", "Stat Inst", "ROLE_INSTRUCTOR");
        UserEntity regularUser = createUser("stat-stu@test.com", "Stat Stu", "ROLE_STUDENT");
        CategoryEntity category = createCategory("stat");

        CourseEntity published = createCourse(instructor, category, "Status Course Published", CourseStatus.PUBLISHED, null);
        CourseEntity pending = createCourse(instructor, category, "Status Course Pending", CourseStatus.PENDING_REVIEW, null);
        CourseEntity draft = createCourse(instructor, category, "Status Course Draft", CourseStatus.DRAFT, null);

        em.flush();
        em.clear();

        // AdminCourseResponse preserves ACTIVE/PENDING/DRAFT contract
        PageResponse<AdminCourseResponse> adminCourses = adminCourseService.getCourses(
                null, null, null, "Status Course", 0, 10);
        assertThat(adminCourses.getContent())
                .extracting(AdminCourseResponse::getStatus)
                .containsExactlyInAnyOrder("ACTIVE", "PENDING", "DRAFT");

        // Admin can inspect detail of DRAFT/PENDING course
        AdminCourseDetailResponse adminDraftDetail = adminCourseService.getCourseDetail(draft.getId());
        assertThat(adminDraftDetail.getStatus()).isEqualTo("DRAFT");

        // Regular user cannot access non-published course, but can access published course
        assertThatThrownBy(() -> courseService.getCourseById(pending.getId(), regularUser.getId()))
                .isInstanceOf(CourseHubException.class);
        CourseResponse publicView = courseService.getCourseById(published.getId(), regularUser.getId());
        assertThat(publicView.getStatus()).isEqualTo(CourseStatus.PUBLISHED);
    }
}

