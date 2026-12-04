import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Table, Tag, Typography, Card, Space, Button, message } from 'antd';
import { ShoppingOutlined, CheckCircleOutlined, ClockCircleOutlined, ReloadOutlined } from '@ant-design/icons';
import { orderService } from '../services/orderService';
import type { OrderCourseItem, OrderRecord } from '../types/course.types';
import { formatVND, formatDate } from '../utils/formatters';

const { Title, Text } = Typography;

export const OrderHistoryPage: React.FC = () => {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const loadOrders = async (p = 0) => {
    setLoading(true);
    try {
      const res = await orderService.getMyOrders(p, 15);
      const data = res.data;
      setOrders(data?.content || []);
      setTotal(data?.totalElements || 0);
      setPage(p);
    } catch {
      message.error('Không thể tải lịch sử đơn hàng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders(0);
  }, []);

  const renderStatus = (status: OrderRecord['paymentStatus']) => {
    switch (status) {
      case 'COMPLETED':
        return <Tag icon={<CheckCircleOutlined />} color="success">Đã thanh toán</Tag>;
      case 'PENDING':
        return <Tag icon={<ClockCircleOutlined />} color="warning">Chờ thanh toán</Tag>;
      case 'FAILED':
        return <Tag color="error">Thất bại</Tag>;
      case 'REFUNDED':
        return <Tag color="default">Đã hoàn tiền</Tag>;
      default:
        return <Tag>{status}</Tag>;
    }
  };

  const columns = [
    {
      title: 'Khóa học',
      dataIndex: 'items',
      key: 'items',
      render: (items: OrderCourseItem[] | undefined) => (
        <Space direction="vertical" size={4}>
          {(items || []).length === 0 ? (
            <Text type="secondary">Đơn hàng khóa học</Text>
          ) : (
            (items || []).map((item, idx) => (
              <div key={item.courseId || idx}>
                {item.courseSlug ? (
                  <Link to={`/courses/${item.courseSlug}`} style={{ fontWeight: 500 }}>
                    {item.courseTitle || 'Khóa học'}
                  </Link>
                ) : (
                  <Text strong>{item.courseTitle || 'Khóa học'}</Text>
                )}
              </div>
            ))
          )}
        </Space>
      ),
    },
    {
      title: 'Mã giao dịch',
      dataIndex: 'transactionId',
      key: 'transactionId',
      render: (tx?: string) => tx ? <Text code>{tx}</Text> : <Text type="secondary">—</Text>,
    },
    {
      title: 'Số tiền',
      dataIndex: 'finalAmount',
      key: 'finalAmount',
      render: (amount: number) => <Text strong style={{ color: '#059669' }}>{formatVND(amount || 0)}</Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'paymentStatus',
      key: 'paymentStatus',
      render: renderStatus,
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => formatDate(date),
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div>
          <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingOutlined style={{ color: '#2563EB' }} /> Lịch sử đơn hàng
          </Title>
          <Text type="secondary">Theo dõi các giao dịch và khóa học bạn đã thanh toán</Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={() => loadOrders(page)} loading={loading}>
          Làm mới
        </Button>
      </div>

      <Card styles={{ body: { padding: 0 } }} style={{ borderRadius: 12, overflow: 'hidden' }}>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={orders}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page + 1,
            pageSize: 15,
            total,
            onChange: (nextPage) => loadOrders(nextPage - 1),
          }}
        />
      </Card>
    </div>
  );
};

export default OrderHistoryPage;

