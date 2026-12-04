package com.coursehub.service;

import com.coursehub.dto.response.NotificationResponse;
import com.coursehub.dto.response.PageResponse;
import com.coursehub.enums.NotificationType;

import java.util.UUID;

public interface NotificationService {
    void sendNotification(UUID recipientId, String title, String content,
                          NotificationType type, String targetUrl);
    PageResponse<NotificationResponse> getMyNotifications(UUID userId, int page, int size);
    long getUnreadCount(UUID userId);
    void markAsRead(UUID userId, UUID notificationId);
    void markAllAsRead(UUID userId);
}
