package com.coursehub.service.impl;

import com.coursehub.dto.request.CheckoutRequest;
import com.coursehub.dto.response.OrderResponse;
import com.coursehub.dto.response.PageResponse;
import com.coursehub.entity.*;
import com.coursehub.enums.CourseStatus;
import com.coursehub.enums.EnrollmentStatus;
import com.coursehub.enums.PaymentStatus;
import com.coursehub.exception.BadRequestException;
import com.coursehub.exception.ForbiddenException;
import com.coursehub.exception.ResourceNotFoundException;
import com.coursehub.repository.*;
import com.coursehub.service.OrderService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderServiceImpl implements OrderService {

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;
    private final EnrollmentRepository enrollmentRepository;

    @Value("${app.payment.mock-enabled:false}")
    private boolean mockPaymentEnabled = false;

    @Override
    @Transactional
    public OrderResponse checkout(UUID userId, CheckoutRequest request) {
        if (enrollmentRepository.existsByUserIdAndCourseId(userId, request.getCourseId())) {
            throw new BadRequestException("VALID_001", "Bạn đã đăng ký khóa học này rồi.");
        }

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        CourseEntity course = courseRepository.findById(request.getCourseId())
                .filter(c -> c.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Course", "id", request.getCourseId()));

        if (course.getInstructor().getId().equals(userId)) {
            throw new BadRequestException("VALID_001", "Giảng viên không thể mua khóa học của chính mình.");
        }

        if (course.getStatus() != CourseStatus.PUBLISHED) {
            throw new BadRequestException("VALID_001", "Khóa học chưa được xuất bản.");
        }

        List<OrderEntity> existingPending = orderRepository.findPendingOrdersForUserAndCourse(userId, course.getId());
        if (!existingPending.isEmpty()) {
            return mapToResponse(existingPending.get(0));
        }

        BigDecimal amount = course.getPrice() != null ? course.getPrice() : BigDecimal.ZERO;

        OrderEntity order = OrderEntity.builder()
                .user(user)
                .totalAmount(amount)
                .discountAmount(BigDecimal.ZERO)
                .finalAmount(amount)
                .paymentStatus(PaymentStatus.PENDING)
                .build();

        order = orderRepository.save(order);

        OrderItemEntity orderItem = OrderItemEntity.builder()
                .order(order)
                .course(course)
                .price(amount)
                .build();

        orderItemRepository.save(orderItem);

        log.info("Created PENDING order {} for user {} buying course {}", order.getId(), userId, course.getId());
        return mapToResponse(order);
    }

    @Override
    @Transactional
    public OrderResponse completeOrder(UUID userId, UUID orderId, String transactionId) {
        if (!mockPaymentEnabled) {
            throw new ForbiddenException("PAYMENT_MOCK_DISABLED",
                    "Thanh toán giả lập đã bị tắt trên môi trường này. Vui lòng sử dụng cổng thanh toán chính thức.");
        }

        OrderEntity order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

        if (!order.getUser().getId().equals(userId)) {
            throw new BadRequestException("AUTHZ_003", "Đơn hàng này không thuộc về bạn.");
        }

        if (order.getPaymentStatus() == PaymentStatus.COMPLETED) {
            return mapToResponse(order);
        }
        if (order.getPaymentStatus() != PaymentStatus.PENDING) {
            throw new BadRequestException("PAYMENT_002", "Đơn hàng không ở trạng thái chờ thanh toán.");
        }

        order.setPaymentStatus(PaymentStatus.COMPLETED);
        order.setTransactionId(transactionId);
        order = orderRepository.save(order);

        // Fetch order items and activate enrollment
        var items = orderItemRepository.findByOrderId(orderId);
        for (var item : items) {
            CourseEntity course = item.getCourse();
            if (course == null || course.getDeletedAt() != null || course.getStatus() != CourseStatus.PUBLISHED) {
                throw new BadRequestException("VALID_001", "Khóa học trong đơn hàng không còn khả dụng để kích hoạt.");
            }
            if (!enrollmentRepository.existsByUserIdAndCourseId(userId, course.getId())) {
                EnrollmentEntity enrollment = EnrollmentEntity.builder()
                        .user(order.getUser())
                        .course(course)
                        .enrollmentDate(LocalDateTime.now())
                        .progressPercent(BigDecimal.ZERO)
                        .status(EnrollmentStatus.ACTIVE)
                        .build();
                enrollmentRepository.save(enrollment);
                log.info("Activated enrollment for user {} in course {} after order {}", userId, course.getId(), orderId);
            }
        }

        return mapToResponse(order);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> getMyOrders(UUID userId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(Math.max(page, 0), safeSize);
        Page<OrderEntity> orders = orderRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
        List<UUID> orderIds = orders.getContent().stream().map(OrderEntity::getId).toList();
        java.util.Map<UUID, List<OrderItemEntity>> itemsByOrderId = orderIds.isEmpty()
                ? java.util.Map.of()
                : orderItemRepository.findByOrderIdInWithCourse(orderIds).stream()
                        .collect(java.util.stream.Collectors.groupingBy(oi -> oi.getOrder().getId()));
        return PageResponse.from(orders.map(order ->
                OrderResponse.from(order, itemsByOrderId.getOrDefault(order.getId(), List.of()))));
    }

    private OrderResponse mapToResponse(OrderEntity order) {
        var orderItems = orderItemRepository.findByOrderId(order.getId());
        return OrderResponse.from(order, orderItems);
    }
}
