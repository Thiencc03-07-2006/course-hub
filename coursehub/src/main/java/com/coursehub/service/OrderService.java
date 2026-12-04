package com.coursehub.service;

import com.coursehub.dto.request.CheckoutRequest;
import com.coursehub.dto.response.OrderResponse;
import com.coursehub.dto.response.PageResponse;

import java.util.UUID;

public interface OrderService {
    OrderResponse checkout(UUID userId, CheckoutRequest request);
    OrderResponse completeOrder(UUID userId, UUID orderId, String transactionId);
    PageResponse<OrderResponse> getMyOrders(UUID userId, int page, int size);
}
