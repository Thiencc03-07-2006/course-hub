package com.coursehub.dto.response;

import com.coursehub.entity.OrderEntity;
import com.coursehub.entity.OrderItemEntity;
import com.coursehub.enums.PaymentStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record OrderResponse(
        UUID id,
        UUID userId,
        String userEmail,
        BigDecimal totalAmount,
        BigDecimal discountAmount,
        BigDecimal finalAmount,
        PaymentStatus paymentStatus,
        String transactionId,
        LocalDateTime createdAt,
        List<OrderCourseItem> items
) {
    public static OrderResponse from(OrderEntity order, List<OrderItemEntity> orderItems) {
        List<OrderCourseItem> mappedItems = orderItems.stream()
                .map(OrderCourseItem::from)
                .toList();
        return new OrderResponse(
                order.getId(),
                order.getUser().getId(),
                order.getUser().getEmail(),
                order.getTotalAmount(),
                order.getDiscountAmount(),
                order.getFinalAmount(),
                order.getPaymentStatus(),
                order.getTransactionId(),
                order.getCreatedAt(),
                mappedItems
        );
    }

    public record OrderCourseItem(
            UUID courseId,
            String courseTitle,
            String courseSlug,
            String thumbnailUrl,
            BigDecimal price
    ) {
        public static OrderCourseItem from(OrderItemEntity item) {
            var course = item.getCourse();
            return new OrderCourseItem(
                    course != null ? course.getId() : null,
                    course != null ? course.getTitle() : null,
                    course != null ? course.getSlug() : null,
                    course != null ? course.getThumbnailUrl() : null,
                    item.getPrice()
            );
        }
    }
}
