package com.coursehub.repository;

import com.coursehub.entity.EnrollmentEntity;
import com.coursehub.enums.EnrollmentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EnrollmentRepository extends JpaRepository<EnrollmentEntity, UUID> {

    @Query("SELECT e FROM EnrollmentEntity e JOIN FETCH e.course WHERE e.course.instructor.id = :instructorId ORDER BY e.enrollmentDate ASC")
    List<EnrollmentEntity> findEnrollmentsByInstructorId(@Param("instructorId") UUID instructorId);

    @Query("SELECT e FROM EnrollmentEntity e WHERE e.user.id = :userId AND e.course.id = :courseId AND e.course.deletedAt IS NULL")
    Optional<EnrollmentEntity> findByUserIdAndCourseId(@Param("userId") UUID userId, @Param("courseId") UUID courseId);

    @Query("SELECT COUNT(e) > 0 FROM EnrollmentEntity e WHERE e.user.id = :userId AND e.course.id = :courseId AND e.course.deletedAt IS NULL")
    boolean existsByUserIdAndCourseId(@Param("userId") UUID userId, @Param("courseId") UUID courseId);

    @EntityGraph(attributePaths = {"course", "course.instructor", "course.instructor.instructorProfile", "course.category"})
    @Query("SELECT e FROM EnrollmentEntity e WHERE e.user.id = :userId AND e.status = :status AND e.course.deletedAt IS NULL")
    Page<EnrollmentEntity> findByUserIdAndStatus(@Param("userId") UUID userId, @Param("status") EnrollmentStatus status, Pageable pageable);

    @EntityGraph(attributePaths = {"course", "course.instructor", "course.instructor.instructorProfile", "course.category"})
    @Query("SELECT e FROM EnrollmentEntity e WHERE e.user.id = :userId AND e.course.deletedAt IS NULL")
    Page<EnrollmentEntity> findByUserId(@Param("userId") UUID userId, Pageable pageable);

    long countByCourseId(UUID courseId);

    @Query("SELECT e.course.id, COUNT(e) FROM EnrollmentEntity e WHERE e.course.id IN :courseIds GROUP BY e.course.id")
    List<Object[]> countByCourseIdIn(@Param("courseIds") Collection<UUID> courseIds);

    default Map<UUID, Long> countMapByCourseIds(Collection<UUID> courseIds) {
        if (courseIds == null || courseIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Long> counts = new HashMap<>();
        for (Object[] row : countByCourseIdIn(courseIds)) {
            counts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        return counts;
    }

    long countByCourseIdAndStatus(UUID courseId, EnrollmentStatus status);

    @Modifying
    @Query("UPDATE EnrollmentEntity e SET e.progressPercent = :progress, e.status = CASE WHEN :progress >= 100 THEN 'COMPLETED' ELSE e.status END WHERE e.id = :id")
    void updateProgress(@Param("id") UUID id, @Param("progress") BigDecimal progress);

    @Query("SELECT COUNT(e) FROM EnrollmentEntity e WHERE e.course.instructor.id = :instructorId")
    long countTotalStudentsByInstructorId(@Param("instructorId") UUID instructorId);

    @Query("SELECT COALESCE(SUM(c.price), 0.0) FROM EnrollmentEntity e JOIN e.course c WHERE c.instructor.id = :instructorId")
    BigDecimal sumRevenueByInstructorId(@Param("instructorId") UUID instructorId);

    @Query(value = "SELECT e FROM EnrollmentEntity e JOIN FETCH e.user u JOIN FETCH e.course c " +
                   "WHERE c.instructor.id = :instructorId AND c.deletedAt IS NULL " +
                   "AND (:courseId IS NULL OR c.id = :courseId) " +
                   "AND (:keyword IS NULL OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
                   "     OR LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
                   "     OR LOWER(c.title) LIKE LOWER(CONCAT('%', :keyword, '%')))",
           countQuery = "SELECT COUNT(e) FROM EnrollmentEntity e JOIN e.user u JOIN e.course c " +
                        "WHERE c.instructor.id = :instructorId AND c.deletedAt IS NULL " +
                        "AND (:courseId IS NULL OR c.id = :courseId) " +
                        "AND (:keyword IS NULL OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
                        "     OR LOWER(u.email) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
                        "     OR LOWER(c.title) LIKE LOWER(CONCAT('%', :keyword, '%')))")
    Page<EnrollmentEntity> findStudentsByInstructor(@Param("instructorId") UUID instructorId,
                                                    @Param("courseId") UUID courseId,
                                                    @Param("keyword") String keyword,
                                                    Pageable pageable);
}
