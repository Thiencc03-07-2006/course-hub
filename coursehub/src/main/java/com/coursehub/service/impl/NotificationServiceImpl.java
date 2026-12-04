package com.coursehub.service.impl;

import com.coursehub.dto.response.NotificationResponse;
import com.coursehub.dto.response.PageResponse;
import com.coursehub.entity.NotificationEntity;
import com.coursehub.entity.UserEntity;
import com.coursehub.enums.NotificationType;
import com.coursehub.exception.ResourceNotFoundException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import com.coursehub.repository.NotificationRepository;
import com.coursehub.repository.UserRepository;
import com.coursehub.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class NotificationServiceImpl implements NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional
    public void sendNotification(UUID recipientId, String title, String content,
                                 NotificationType type, String targetUrl) {
        try {
            UserEntity recipient = userRepository.getReferenceById(recipientId);
            NotificationEntity notification = NotificationEntity.builder()
                    .recipient(recipient)
                    .title(title)
                    .content(content)
                    .notificationType(type)
                    .targetUrl(targetUrl)
                    .isRead(false)
                    .build();
            notificationRepository.save(notification);
            log.debug("Notification sent to user {}: {}", recipientId, title);
        } catch (Exception e) {
            log.error("Failed to send notification to user {}: {}", recipientId, e.getMessage());
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> getMyNotifications(UUID userId, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 100);
        Pageable pageable = PageRequest.of(Math.max(page, 0), safeSize);
        Page<NotificationEntity> result = notificationRepository.findByRecipientIdOrderByCreatedAtDesc(userId, pageable);
        return PageResponse.from(result.map(n -> NotificationResponse.builder()
                .id(n.getId())
                .title(n.getTitle())
                .content(n.getContent())
                .type(n.getNotificationType())
                .isRead(Boolean.TRUE.equals(n.getIsRead()))
                .targetUrl(n.getTargetUrl())
                .createdAt(n.getCreatedAt())
                .build()));
    }

    @Override
    @Transactional(readOnly = true)
    public long getUnreadCount(UUID userId) {
        return notificationRepository.countByRecipientIdAndIsRead(userId, false);
    }

    @Override
    @Transactional
    public void markAsRead(UUID userId, UUID notificationId) {
        int updated = notificationRepository.markAsRead(notificationId, userId);
        if (updated == 0 && !notificationRepository.existsById(notificationId)) {
            throw new ResourceNotFoundException("Notification", "id", notificationId);
        }
    }

    @Override
    @Transactional
    public void markAllAsRead(UUID userId) {
        notificationRepository.markAllAsRead(userId);
    }
}
