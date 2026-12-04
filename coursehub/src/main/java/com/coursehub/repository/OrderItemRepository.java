package com.coursehub.repository;

import com.coursehub.entity.OrderItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface OrderItemRepository extends JpaRepository<OrderItemEntity, UUID> {
    List<OrderItemEntity> findByOrderId(UUID orderId);

    @Query("SELECT oi FROM OrderItemEntity oi LEFT JOIN FETCH oi.course WHERE oi.order.id IN :orderIds")
    List<OrderItemEntity> findByOrderIdInWithCourse(@Param("orderIds") Collection<UUID> orderIds);
}
