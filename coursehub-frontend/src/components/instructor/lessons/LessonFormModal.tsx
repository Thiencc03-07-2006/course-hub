import React, { useEffect } from 'react';
import { Form, message, Modal as AntdModal, Space } from 'antd';
import { Button } from '../../common/UI/Button';
import { Input } from '../../common/UI/Input';
import { Select } from '../../common/UI/Select';
import { curriculumService } from '../../../services/curriculumService';
import type { LessonItem } from '../../../types/course.types';

const { Option } = Select;

interface LessonFormValues {
  title: string;
  lessonType: string;
  orderIndex?: number | string;
  isPreview: string;
}

interface LessonFormModalProps {
  open: boolean;
  chapterId?: string;
  editingLesson: LessonItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const LessonFormModal: React.FC<LessonFormModalProps> = ({
  open,
  chapterId,
  editingLesson,
  onClose,
  onSuccess,
}) => {
  const [form] = Form.useForm<LessonFormValues>();

  useEffect(() => {
    if (!open) return;
    if (editingLesson) {
      form.setFieldsValue({
        title: editingLesson.title,
        orderIndex: editingLesson.orderIndex,
        lessonType: editingLesson.lessonType,
        isPreview: String(editingLesson.isPreview),
      });
    } else {
      form.resetFields();
    }
  }, [open, editingLesson, form]);

  const handleSaveLesson = async (values: LessonFormValues) => {
    if (!chapterId) return;
    try {
      const payload = {
        title: values.title,
        lessonType: values.lessonType,
        isPreview: values.isPreview === 'true',
      };
      if (editingLesson) {
        await curriculumService.updateLesson(editingLesson.id, payload);
        message.success('Cập nhật bài học thành công!');
      } else {
        await curriculumService.createLesson(chapterId, payload);
        message.success('Tạo bài học thành công!');
      }
      form.resetFields();
      onClose();
      onSuccess();
    } catch {
      message.error('Không thể lưu bài học.');
    }
  };

  return (
    <AntdModal
      title={editingLesson ? 'Chỉnh sửa bài học' : 'Thêm bài học mới'}
      open={open}
      onCancel={onClose}
      footer={null}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSaveLesson}
        style={{ marginTop: '16px' }}
        noValidate
      >
        <Form.Item
          label="Tiêu đề bài học"
          name="title"
          rules={[
            { required: true, message: 'Tiêu đề bài học không được để trống' },
            { min: 5, max: 150, message: 'Tiêu đề bài học phải từ 5 đến 150 ký tự' },
          ]}
        >
          <Input placeholder="Ví dụ: Cài đặt JDK & IDE Eclipse" />
        </Form.Item>

        <Form.Item
          label="Loại bài học"
          name="lessonType"
          rules={[{ required: true, message: 'Loại bài học không được để trống' }]}
        >
          <Select placeholder="Chọn định dạng bài học">
            <Option value="VIDEO">Video bài giảng</Option>
            <Option value="PDF">Tài liệu PDF</Option>
            <Option value="TEXT">Văn bản hướng dẫn (Reading)</Option>
            <Option value="QUIZ">Trắc nghiệm ôn tập</Option>
          </Select>
        </Form.Item>

        <Form.Item
          label="Số thứ tự hiển thị"
          name="orderIndex"
          rules={[
            {
              validator: (_, value) => {
                if (value !== undefined && value !== null && value !== '') {
                  if (Number(value) < 1) {
                    return Promise.reject(new Error('Giá trị tối thiểu là 1'));
                  }
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input type="number" min={1} placeholder="Thứ tự bài học trong chương" />
        </Form.Item>

        <Form.Item label="Cho phép xem thử miễn phí?" name="isPreview" initialValue="false">
          <Select>
            <Option value="false">Không cho phép</Option>
            <Option value="true">Cho phép xem thử</Option>
          </Select>
        </Form.Item>

        <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 16 }}>
          <Space>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" htmlType="submit">
              Lưu lại
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </AntdModal>
  );
};

