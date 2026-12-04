package com.coursehub.repository;

import com.coursehub.entity.QuestionEntity;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface QuestionRepository extends JpaRepository<QuestionEntity, UUID> {
    @EntityGraph(attributePaths = {"answers"})
    List<QuestionEntity> findByQuizIdOrderByOrderIndexAsc(UUID quizId);

    @EntityGraph(attributePaths = {"answers"})
    @Query("SELECT q FROM QuestionEntity q WHERE q.quiz.id IN :quizIds ORDER BY q.orderIndex ASC")
    List<QuestionEntity> findByQuizIdInOrderByOrderIndexAsc(@Param("quizIds") Collection<UUID> quizIds);
}
