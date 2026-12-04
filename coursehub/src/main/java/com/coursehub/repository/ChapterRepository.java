package com.coursehub.repository;

import com.coursehub.entity.ChapterEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ChapterRepository extends JpaRepository<ChapterEntity, UUID> {
    List<ChapterEntity> findByCourseIdOrderByOrderIndexAsc(UUID courseId);
    long countByCourseId(UUID courseId);

    @Query("SELECT c.course.id, COUNT(c) FROM ChapterEntity c WHERE c.course.id IN :courseIds GROUP BY c.course.id")
    List<Object[]> countByCourseIdIn(@Param("courseIds") Collection<UUID> courseIds);

    default Map<UUID, Integer> countMapByCourseIds(Collection<UUID> courseIds) {
        if (courseIds == null || courseIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Integer> counts = new HashMap<>();
        for (Object[] row : countByCourseIdIn(courseIds)) {
            counts.put((UUID) row[0], ((Number) row[1]).intValue());
        }
        return counts;
    }

    @Query("SELECT COALESCE(MAX(c.orderIndex), 0) FROM ChapterEntity c WHERE c.course.id = :courseId")
    int findMaxOrderIndexByCourseId(@Param("courseId") UUID courseId);

    @Modifying
    @Query("UPDATE ChapterEntity c SET c.orderIndex = :orderIndex WHERE c.id = :id")
    void updateOrderIndex(@Param("id") UUID id, @Param("orderIndex") int orderIndex);
}
