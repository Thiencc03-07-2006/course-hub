import React from 'react';
import { Col, Form, Input, Modal, Row, Typography } from 'antd';
import { CreditCardOutlined } from '@ant-design/icons';

const { Paragraph, Text } = Typography;

interface CoursePaymentModalProps {
  open: boolean;
  price: number;
  activeOrderId: string | null;
  loading: boolean;
  onCancel: () => void;
  onConfirmPayment: () => void;
}

export const CoursePaymentModal: React.FC<CoursePaymentModalProps> = ({
  open,
  price,
  activeOrderId,
  loading,
  onCancel,
  onConfirmPayment,
}) => {
  const isMockPaymentEnabled =
    !import.meta.env.PROD && import.meta.env.VITE_ENABLE_MOCK_PAYMENT === 'true';

  return (
    <Modal
      title={isMockPaymentEnabled ? 'Thanh toán học phí (Dev Mode)' : 'Thanh toán khóa học'}
      open={open}
      onCancel={onCancel}
      onOk={isMockPaymentEnabled ? onConfirmPayment : onCancel}
      okText={isMockPaymentEnabled ? 'Thực hiện thanh toán' : 'Đã hiểu'}
      cancelText="Đóng"
      confirmLoading={loading}
      width={450}
    >
      <div style={{ marginTop: 16, textAlign: 'center', marginBottom: 24 }}>
        <Text style={{ fontSize: 14, color: 'var(--text-color)', opacity: 0.7 }}>
          Tổng chi phí:
        </Text>
        <div
          style={{
            fontSize: 24,
            fontWeight: 'bold',
            color: 'var(--primary-color)',
            marginTop: 4,
          }}
        >
          {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price)}
        </div>
      </div>

      {isMockPaymentEnabled ? (
        <Form layout="vertical" requiredMark={false} noValidate>
          <Form.Item label="Số thẻ tín dụng / Ghi nợ" required>
            <Input
              prefix={<CreditCardOutlined />}
              placeholder="4111 2222 3333 4444"
              defaultValue="4111222233334444"
            />
          </Form.Item>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="Hạn dùng (MM/YY)" required>
                <Input placeholder="12/29" defaultValue="12/29" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="Mã bảo mật CVV" required>
                <Input placeholder="123" defaultValue="123" />
              </Form.Item>
            </Col>
          </Row>
          <Paragraph type="secondary" style={{ fontSize: 12, marginTop: 8 }}>
            * Chỉ khả dụng ở môi trường phát triển cục bộ.
          </Paragraph>
        </Form>
      ) : (
        <Paragraph type="secondary" style={{ fontSize: 14, textAlign: 'center' }}>
          Đơn hàng đã được khởi tạo ({activeOrderId}). Cổng thanh toán trực tuyến chính thức đang
          được hoàn tất tích hợp — môi trường production không cho phép xác nhận giao dịch giả lập.
        </Paragraph>
      )}
    </Modal>
  );
};

