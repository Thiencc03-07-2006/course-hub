import React from 'react';
import { Modal, Typography } from 'antd';
import DOMPurify from 'dompurify';
import type { LessonItem } from '../../types/course.types';
import { getSafeHttpUrl, getVideoEmbedInfo } from '../../utils/urlUtils';

const { Paragraph } = Typography;

interface CoursePreviewModalProps {
  lesson: LessonItem | null;
  onClose: () => void;
}

export const CoursePreviewModal: React.FC<CoursePreviewModalProps> = ({ lesson, onClose }) => {
  return (
    <Modal
      open={Boolean(lesson)}
      title={`Học thử: ${lesson?.title || ''}`}
      onCancel={onClose}
      footer={null}
      width={760}
      destroyOnClose
    >
      {lesson?.lessonType === 'VIDEO' &&
        (() => {
          const embed = getVideoEmbedInfo(lesson.resourceUrl);
          if (embed.type === 'youtube' || embed.type === 'vimeo') {
            return (
              <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0 }}>
                <iframe
                  src={embed.embedUrl}
                  title={lesson.title}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    borderRadius: 8,
                    border: 'none',
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            );
          }
          if (embed.type === 'direct') {
            return (
              <video
                src={embed.videoUrl}
                controls
                style={{ width: '100%', borderRadius: 8, maxHeight: 420 }}
              />
            );
          }
          return <Paragraph type="secondary">Video học thử đang được cập nhật.</Paragraph>;
        })()}
      {lesson?.lessonType === 'PDF' &&
        (() => {
          const safePdfUrl = getSafeHttpUrl(lesson.resourceUrl);
          return safePdfUrl ? (
            <iframe
              src={safePdfUrl}
              title={lesson.title}
              style={{ width: '100%', height: 460, border: 'none' }}
            />
          ) : (
            <Paragraph type="secondary">Tài liệu PDF học thử đang được cập nhật.</Paragraph>
          );
        })()}
      {lesson?.lessonType === 'TEXT' && (
        <div
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(
              lesson.textContent || '<p>Chưa có nội dung xem trước.</p>',
            ),
          }}
          style={{ maxHeight: 420, overflowY: 'auto', lineHeight: 1.7 }}
        />
      )}
      {lesson?.lessonType === 'QUIZ' && (
        <Paragraph type="secondary">
          Bài kiểm tra trắc nghiệm chỉ mở cho học viên đã đăng ký khóa học.
        </Paragraph>
      )}
    </Modal>
  );
};

