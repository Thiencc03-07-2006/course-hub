import React from 'react';
import { Button, Form, Input, Modal, Space, Typography } from 'antd';
import { EyeOutlined } from '@ant-design/icons';

const { Text } = Typography;

interface AdminCourseActionModalsProps {
  blockOpen: boolean;
  blockReason: string;
  blockReasonError: string;
  submittingBlock: boolean;
  onBlockReasonChange: (value: string) => void;
  onBlockCancel: () => void;
  onBlockSubmit: () => void;
  noteOpen: boolean;
  actionType: 'APPROVE' | 'REJECT' | null;
  reviewNote: string;
  submittingReview: boolean;
  onReviewNoteChange: (value: string) => void;
  onNoteCancel: () => void;
  onNoteSubmit: () => void;
  reasonModalOpen: boolean;
  reasonModalTitle: string;
  reasonModalContent: string;
  onReasonCancel: () => void;
}

export const AdminCourseActionModals: React.FC<AdminCourseActionModalsProps> = ({
  blockOpen,
  blockReason,
  blockReasonError,
  submittingBlock,
  onBlockReasonChange,
  onBlockCancel,
  onBlockSubmit,
  noteOpen,
  actionType,
  reviewNote,
  submittingReview,
  onReviewNoteChange,
  onNoteCancel,
  onNoteSubmit,
  reasonModalOpen,
  reasonModalTitle,
  reasonModalContent,
  onReasonCancel,
}) => {
  return (
    <>
      <Modal
        title="Lý do chặn khóa học"
        open={blockOpen}
        onCancel={onBlockCancel}
        onOk={onBlockSubmit}
        okText="Chặn khóa học"
        cancelText="Hủy"
        okButtonProps={{ danger: true, loading: submittingBlock }}
      >
        <Form layout="vertical" style={{ marginTop: '16px' }} noValidate>
          <Form.Item label="Nhập lý do chặn (bắt buộc):">
            <Input.TextArea
              rows={4}
              value={blockReason}
              onChange={(e) => onBlockReasonChange(e.target.value)}
              placeholder="Ví dụ: Khóa học chứa nội dung vi phạm chính sách"
            />
            {blockReasonError && (
              <div style={{ color: '#ff4d4f', marginTop: '4px', fontSize: '14px' }}>
                {blockReasonError}
              </div>
            )}
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={actionType === 'APPROVE' ? 'Ghi chú Duyệt khóa học' : 'Lý do từ chối duyệt'}
        open={noteOpen}
        onCancel={onNoteCancel}
        onOk={onNoteSubmit}
        okText="Gửi kết quả"
        cancelText="Hủy"
        confirmLoading={submittingReview}
      >
        <div style={{ marginTop: '16px' }}>
          <Text style={{ display: 'block', marginBottom: '8px' }}>
            Gửi lời nhắn tới giảng viên:
          </Text>
          <Input.TextArea
            rows={4}
            value={reviewNote}
            onChange={(e) => onReviewNoteChange(e.target.value)}
            placeholder="Lời nhắn/Lý do xét duyệt..."
          />
        </div>
      </Modal>

      <Modal
        title={
          <Space>
            <EyeOutlined style={{ color: '#1890ff' }} />
            <span>{reasonModalTitle}</span>
          </Space>
        }
        open={reasonModalOpen}
        onCancel={onReasonCancel}
        footer={[
          <Button key="close" onClick={onReasonCancel}>
            Đóng
          </Button>,
        ]}
      >
        <div
          style={{
            marginTop: 16,
            padding: '16px',
            background: '#fafafa',
            borderRadius: '8px',
            border: '1px solid #f0f0f0',
          }}
        >
          <Text style={{ fontSize: '15px', whiteSpace: 'pre-wrap' }}>{reasonModalContent}</Text>
        </div>
      </Modal>
    </>
  );
};

