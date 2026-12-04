import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Dropdown, Empty, List, Spin, Typography } from 'antd';
import { BellOutlined, CheckOutlined } from '@ant-design/icons';
import { notificationService } from '../../services/notificationService';
import type { NotificationItem } from '../../services/notificationService';
import { formatDate } from '../../utils/formatters';

const { Text } = Typography;

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUnreadCount = async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Ignore silent polling errors when offline
    }
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const res = await notificationService.getMyNotifications(0, 12);
      setItems(res.data?.content || []);
    } catch {
      // Handled gracefully by empty state
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const timer = window.setInterval(fetchUnreadCount, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications();
      fetchUnreadCount();
    }
  };

  const handleClickItem = async (item: NotificationItem) => {
    try {
      if (!item.isRead) {
        await notificationService.markAsRead(item.id);
        setUnreadCount((c) => Math.max(0, c - 1));
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)));
      }
    } catch {
      // Ignore mark read transient failures
    }
    setOpen(false);
    if (item.targetUrl) {
      navigate(item.targetUrl);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore error
    }
  };

  const overlayContent = (
    <div
      style={{
        width: 340,
        maxWidth: '90vw',
        background: '#fff',
        borderRadius: 12,
        boxShadow: '0 10px 30px rgba(15, 23, 42, 0.14)',
        border: '1px solid #e2e8f0',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text strong>Thông báo</Text>
        {unreadCount > 0 && (
          <Button type="link" size="small" icon={<CheckOutlined />} onClick={handleMarkAllRead}>
            Đọc tất cả
          </Button>
        )}
      </div>

      <div style={{ maxHeight: 360, overflowY: 'auto' }}>
        {loading ? (
          <div style={{ padding: 24, textAlign: 'center' }}>
            <Spin size="small" />
          </div>
        ) : items.length === 0 ? (
          <Empty description="Chưa có thông báo nào" style={{ padding: '24px 0' }} />
        ) : (
          <List
            dataSource={items}
            renderItem={(item) => (
              <List.Item
                onClick={() => handleClickItem(item)}
                style={{
                  padding: '10px 16px',
                  cursor: 'pointer',
                  background: item.isRead ? '#ffffff' : '#eff6ff',
                  borderBottom: '1px solid #f8fafc',
                }}
              >
                <div style={{ width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Text strong={!item.isRead} style={{ fontSize: 13 }}>
                      {item.title}
                    </Text>
                    {!item.isRead && (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: '#2563EB',
                          flexShrink: 0,
                          marginTop: 5,
                        }}
                      />
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{item.content}</div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>{formatDate(item.createdAt)}</div>
                </div>
              </List.Item>
            )}
          />
        )}
      </div>
    </div>
  );

  return (
    <Dropdown
      open={open}
      onOpenChange={handleOpenChange}
      popupRender={() => overlayContent}
      trigger={['click']}
      placement="bottomRight"
    >
      <Badge count={unreadCount} size="small" overflowCount={99}>
        <Button
          type="text"
          icon={<BellOutlined style={{ fontSize: 18, color: '#334155' }} />}
          aria-label="Thông báo"
        />
      </Badge>
    </Dropdown>
  );
};

export default NotificationBell;

