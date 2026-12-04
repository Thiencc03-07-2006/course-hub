import React from 'react';
import { Form, Modal, Select } from 'antd';
import { FlagFilled } from '@ant-design/icons';
import { Input } from '../common/UI/Input';

interface ReportContentModalProps {
  title: string;
  open: boolean;
  reason: string;
  description: string;
  descriptionError: string;
  submitting: boolean;
  placeholder: string;
  onReasonChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}

export const ReportContentModal: React.FC<ReportContentModalProps> = ({
  title,
  open,
  reason,
  description,
  descriptionError,
  submitting,
  placeholder,
  onReasonChange,
  onDescriptionChange,
  onCancel,
  onSubmit,
}) => {
  return (
    <Modal
      title={
        <span>
          <FlagFilled style={{ color: '#ff4d4f', marginRight: 8 }} />
          {title}
        </span>
      }
      open={open}
      onCancel={onCancel}
      onOk={onSubmit}
      okText="Gửi báo cáo"
      cancelText="Hủy"
      confirmLoading={submitting}
    >
      <Form layout="vertical" style={{ marginTop: 16 }} noValidate>
        <Form.Item label="Lý do báo cáo" required>
          <Select value={reason} onChange={onReasonChange}>
            <Select.Option value="Spam">Spam</Select.Option>
            <Select.Option value="Thông tin sai">Thông tin sai</Select.Option>
            <Select.Option value="Lừa đảo">Lừa đảo</Select.Option>
            <Select.Option value="Nội dung phản cảm">Nội dung phản cảm</Select.Option>
            <Select.Option value="Vi phạm bản quyền">Vi phạm bản quyền</Select.Option>
            <Select.Option value="Khác">Khác</Select.Option>
          </Select>
        </Form.Item>
        <Form.Item label="Mô tả chi tiết" required={reason === 'Khác'}>
          <Input.TextArea
            rows={4}
            value={description}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              onDescriptionChange(e.target.value)
            }
            placeholder={placeholder}
          />
          {descriptionError && (
            <div style={{ color: '#ff4d4f', marginTop: '4px', fontSize: '14px' }}>
              {descriptionError}
            </div>
          )}
        </Form.Item>
      </Form>
    </Modal>
  );
};
