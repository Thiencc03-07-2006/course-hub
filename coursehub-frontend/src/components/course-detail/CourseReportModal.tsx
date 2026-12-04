import React, { useState } from 'react';
import { Form, Input, message, Modal, Select, Space } from 'antd';
import { FlagFilled } from '@ant-design/icons';
import { Button } from '../common/UI/Button';
import { reportService } from '../../services/reportService';

const { TextArea } = Input;

interface CourseReportModalProps {
  open: boolean;
  courseId: string;
  onClose: () => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

export const CourseReportModal: React.FC<CourseReportModalProps> = ({
  open,
  courseId,
  onClose,
}) => {
  const [form] = Form.useForm<{ reason: string; description: string }>();
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: { reason: string; description: string }) => {
    setSubmitting(true);
    try {
      await reportService.reportCourse(courseId, values.reason, values.description);
      message.success('Báo cáo khóa học vi phạm thành công. Báo cáo của bạn đang chờ xử lý.');
      handleClose();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gửi báo cáo thất bại.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title={
        <span>
          <FlagFilled style={{ color: '#ff4d4f', marginRight: 8 }} />
          Báo cáo khóa học vi phạm
        </span>
      }
      open={open}
      onCancel={handleClose}
      footer={null}
      width={480}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={(values) => void handleSubmit(values)}
        style={{ marginTop: 16 }}
        noValidate
      >
        <Form.Item
          name="reason"
          label="Lý do báo cáo"
          rules={[{ required: true, message: 'Trường này là bắt buộc' }]}
        >
          <Select placeholder="Chọn lý do báo cáo...">
            <Select.Option value="Spam">Spam</Select.Option>
            <Select.Option value="Thông tin sai">Thông tin sai</Select.Option>
            <Select.Option value="Lừa đảo">Lừa đảo</Select.Option>
            <Select.Option value="Nội dung phản cảm">Nội dung phản cảm</Select.Option>
            <Select.Option value="Vi phạm bản quyền">Vi phạm bản quyền</Select.Option>
            <Select.Option value="Khác">Khác</Select.Option>
          </Select>
        </Form.Item>

        <Form.Item
          noStyle
          shouldUpdate={(prevValues, currentValues) => prevValues.reason !== currentValues.reason}
        >
          {({ getFieldValue }) => {
            const isOther = getFieldValue('reason') === 'Khác';
            return (
              <Form.Item
                name="description"
                label="Mô tả chi tiết"
                rules={[{ required: isOther, message: 'Trường này là bắt buộc' }]}
              >
                <TextArea
                  rows={4}
                  placeholder="Mô tả chi tiết về hành vi vi phạm của khóa học..."
                />
              </Form.Item>
            );
          }}
        </Form.Item>

        <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
          <Space>
            <Button onClick={handleClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" loading={submitting} danger>
              Gửi báo cáo
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Modal>
  );
};

