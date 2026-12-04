import React, { useEffect, useState } from 'react';
import { Checkbox, Form, message, Modal as AntdModal, Space, Typography, Upload } from 'antd';
import { SaveOutlined, UploadOutlined } from '@ant-design/icons';
import { Button } from '../../common/UI/Button';
import { Input } from '../../common/UI/Input';
import { courseService } from '../../../services/courseService';
import { curriculumService } from '../../../services/curriculumService';
import type { LessonItem } from '../../../types/course.types';
import { openSafeExternalUrl } from '../../../utils/urlUtils';
import { RichTextEditor } from './RichTextEditor';

const { Text } = Typography;

interface ResourceFormValues {
  resourceUrl?: string;
  durationSeconds?: number;
  isDownloadable?: boolean;
}

interface LessonResourceModalProps {
  open: boolean;
  courseId?: string;
  chapterId?: string;
  lesson: LessonItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

const getResourceUrlPreview = (url: string) => {
  if (!url) return null;
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    if (match && match[2].length === 11) {
      return (
        <iframe
          src={`https://www.youtube.com/embed/${match[2]}`}
          style={{ width: '100%', height: '240px', border: 'none', borderRadius: '8px' }}
          allowFullScreen
          title="Video Preview"
        />
      );
    }
  }
  return <video src={url} controls style={{ width: '100%', maxHeight: '240px', borderRadius: '8px' }} />;
};

export const LessonResourceModal: React.FC<LessonResourceModalProps> = ({
  open,
  courseId,
  chapterId,
  lesson,
  onClose,
  onSuccess,
}) => {
  const [resourceForm] = Form.useForm<ResourceFormValues>();
  const [readingHtml, setReadingHtml] = useState('');
  const [readingError, setReadingError] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    if (!open || !lesson) return;
    setReadingHtml(lesson.textContent || '');
    setReadingError('');
    resourceForm.setFieldsValue({
      resourceUrl: lesson.resourceUrl || '',
      durationSeconds: lesson.durationSeconds || 0,
      isDownloadable: lesson.isDownloadable || false,
    });
  }, [open, lesson, resourceForm]);

  const handleSaveResource = async (values: ResourceFormValues) => {
    if (!lesson || !courseId || !chapterId) return;
    if (lesson.lessonType === 'TEXT') {
      const stripped = readingHtml ? readingHtml.replace(/<[^>]*>/g, '').trim() : '';
      if (!stripped) {
        setReadingError('Trường này là bắt buộc');
        return;
      }
    }
    setReadingError('');
    try {
      const payload = {
        resourceUrl: values.resourceUrl || '',
        durationSeconds: values.durationSeconds ? Number(values.durationSeconds) : 0,
        textContent: lesson.lessonType === 'TEXT' ? readingHtml : '',
        isDownloadable: values.isDownloadable || false,
      };

      await curriculumService.updateLessonResource(courseId, chapterId, lesson.id, payload);
      message.success('Cập nhật nội dung bài học thành công!');
      onClose();
      onSuccess();
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể lưu tài nguyên.'));
    }
  };

  const handleUploadFile = async (file: File, successMessage: string, errorMessage: string) => {
    if (!lesson || !courseId || !chapterId) return;
    setUploadingFile(true);
    try {
      const res = await courseService.uploadLessonResourceFile(courseId, chapterId, lesson.id, file);
      if (res.success && res.data?.resourceUrl) {
        resourceForm.setFieldsValue({ resourceUrl: res.data.resourceUrl });
        message.success(successMessage);
        onSuccess();
      }
    } catch (err) {
      message.error(getErrorMessage(err, errorMessage));
    } finally {
      setUploadingFile(false);
    }
  };

  return (
    <AntdModal
      title={`Thiết lập tài nguyên bài học: ${lesson?.title}`}
      open={open}
      onCancel={onClose}
      footer={null}
      width={750}
    >
      <Form
        form={resourceForm}
        layout="vertical"
        onFinish={handleSaveResource}
        style={{ marginTop: '16px' }}
        noValidate
      >
        {lesson?.lessonType === 'VIDEO' && (
          <>
            <Form.Item
              label="Đường dẫn Video URL"
              name="resourceUrl"
              rules={[
                { required: true, message: 'Trường này là bắt buộc' },
                { type: 'url', message: 'Vui lòng nhập URL hợp lệ!' },
              ]}
            >
              <Input placeholder="Nhập URL video: Cloudinary, YouTube, Vimeo..." />
            </Form.Item>

            <Form.Item label="Hoặc tải lên file Video (MP4/WebM tối đa 100MB)">
              <Upload
                accept="video/mp4,video/webm,video/x-msvideo"
                showUploadList={false}
                customRequest={({ file }) =>
                  void handleUploadFile(
                    file as File,
                    'Tải lên video thành công!',
                    'Upload video thất bại.',
                  )
                }
              >
                <Button type="default" icon={<UploadOutlined />} loading={uploadingFile}>
                  Tải lên Video lên Cloudinary
                </Button>
              </Upload>
            </Form.Item>

            <Form.Item
              label="Thời lượng Video (giây)"
              name="durationSeconds"
              rules={[
                { required: true, message: 'Trường này là bắt buộc' },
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
              <Input type="number" min={1} placeholder="Ví dụ: 300 (5 phút)" />
            </Form.Item>

            <Form.Item label="Xem trước Video (Preview)">
              <Form.Item shouldUpdate={(prev, curr) => prev.resourceUrl !== curr.resourceUrl} noStyle>
                {() => {
                  const url = resourceForm.getFieldValue('resourceUrl');
                  return url ? (
                    getResourceUrlPreview(url)
                  ) : (
                    <Text type="secondary">Nhập URL hợp lệ để xem trước video</Text>
                  );
                }}
              </Form.Item>
            </Form.Item>
          </>
        )}

        {lesson?.lessonType === 'PDF' && (
          <>
            <Form.Item
              label="Đường dẫn tài liệu PDF URL"
              name="resourceUrl"
              rules={[
                { required: true, message: 'Trường này là bắt buộc' },
                { type: 'url', message: 'Vui lòng nhập URL hợp lệ!' },
              ]}
            >
              <Input placeholder="Nhập link tài liệu PDF (https://...)" />
            </Form.Item>

            <Form.Item label="Hoặc tải lên file PDF (tối đa 20MB)">
              <Upload
                accept="application/pdf"
                showUploadList={false}
                customRequest={({ file }) =>
                  void handleUploadFile(
                    file as File,
                    'Tải lên tài liệu PDF thành công!',
                    'Upload PDF thất bại.',
                  )
                }
              >
                <Button type="default" icon={<UploadOutlined />} loading={uploadingFile}>
                  Tải lên file PDF lên Cloudinary
                </Button>
              </Upload>
            </Form.Item>

            <Form.Item name="isDownloadable" valuePropName="checked" initialValue={false}>
              <Checkbox style={{ color: 'var(--text-color)' }}>
                Cho phép học viên tải xuống tệp PDF này
              </Checkbox>
            </Form.Item>

            <Form.Item shouldUpdate={(prev, curr) => prev.resourceUrl !== curr.resourceUrl} noStyle>
              {() => {
                const url = resourceForm.getFieldValue('resourceUrl');
                return url ? (
                  <Button
                    type="default"
                    onClick={() => openSafeExternalUrl(url)}
                    style={{ marginBottom: 16 }}
                  >
                    Xem thử tệp PDF
                  </Button>
                ) : null;
              }}
            </Form.Item>
          </>
        )}

        {lesson?.lessonType === 'TEXT' && (
          <Form.Item label="Nội dung bài viết (Reading)" required>
            <RichTextEditor value={readingHtml} onChange={setReadingHtml} />
            {readingError && <div className="input-error">{readingError}</div>}
          </Form.Item>
        )}

        <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0, marginTop: 24 }}>
          <Space>
            <Button onClick={onClose}>Hủy</Button>
            <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
              Lưu nội dung
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </AntdModal>
  );
};

