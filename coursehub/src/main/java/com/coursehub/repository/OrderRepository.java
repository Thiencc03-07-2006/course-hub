package com.coursehub.repository;

import com.coursehub.entity.OrderEntity;
import com.coursehub.enums.PaymentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Repository
public interface OrderRepository extends JpaRepository<OrderEntity, UUID> {
    List<OrderEntity> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Page<OrderEntity> findByUserIdOrderByCreatedAtDesc(UUID userId, Pageable pageable);

    @Query("SELECT COALESCE(SUM(o.finalAmount), 0) FROM OrderEntity o WHERE o.paymentStatus = :status")
    BigDecimal sumFinalAmountByPaymentStatus(@Param("status") PaymentStatus status);

    @Query("SELECT o FROM OrderEntity o JOIN OrderItemEntity oi ON oi.order.id = o.id " +
           "WHERE o.user.id = :userId AND oi.course.id = :courseId AND o.paymentStatus = 'PENDING' " +
           "ORDER BY o.createdAt DESC")
    List<OrderEntity> findPendingOrdersForUserAndCourse(@Param("userId") UUID userId, @Param("courseId") UUID courseId);
}
