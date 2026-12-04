import React, { useState } from 'react';
import { Space, Typography } from 'antd';
import {
  CompassOutlined,
  DownloadOutlined,
  FileTextOutlined,
  ZoomInOutlined,
  ZoomOutOutlined,
} from '@ant-design/icons';
import DOMPurify from 'dompurify';
import { Button } from '../common/UI/Button';
import type { LessonItem } from '../../types/course.types';
import { getSafeHttpUrl, getVideoEmbedInfo, openSafeExternalUrl } from '../../utils/urlUtils';
import { LearningQuizSection } from './LearningQuizSection';

const { Title, Text, Paragraph } = Typography;

interface LessonContentViewerProps {
  courseId?: string;
  lesson: LessonItem;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onAutoMarkComplete: () => void;
  onQuizSubmitted: () => Promise<void>;
}

export const LessonContentViewer: React.FC<LessonContentViewerProps> = ({
  courseId,
  lesson,
  videoRef,
  onAutoMarkComplete,
  onQuizSubmitted,
}) => {
  const [pdfZoom, setPdfZoom] = useState<number>(100);

  const renderVideoPlayer = (url?: string) => {
    const embed = getVideoEmbedInfo(url);
    if (embed.type === 'invalid') {
      return <Text type="secondary">Liên kết video chưa được thiết lập hoặc không hợp lệ.</Text>;
    }

    if (embed.type === 'youtube' || embed.type === 'vimeo') {
      return (
        <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0 }}>
          <iframe
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              borderRadius: '8px',
              border: 'none',
            }}
            src={embed.embedUrl}
            title={embed.type === 'youtube' ? 'YouTube Video Player' : 'Vimeo Video Player'}
            allow={
              embed.type === 'youtube'
                ? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
                : 'autoplay; fullscreen; picture-in-picture'
            }
            allowFullScreen
          />
        </div>
      );
    }

    return (
      <video
        key={embed.videoUrl}
        ref={videoRef}
        src={embed.videoUrl}
        controls
        onEnded={onAutoMarkComplete}
        style={{
          width: '100%',
          aspectRatio: '16/9',
          display: 'block',
          borderRadius: '8px',
          background: '#000000',
        }}
      />
    );
  };

  if (lesson.lessonType === 'VIDEO') {
    return (
      <div style={{ borderRadius: '10px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
        {renderVideoPlayer(lesson.resourceUrl)}
      </div>
    );
  }

  if (lesson.lessonType === 'PDF') {
    const safePdfUrl = getSafeHttpUrl(lesson.resourceUrl);
    return (
      <div
        style={{
          background: 'var(--bg-primary)',
          padding: '32px 24px',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          textAlign: 'center',
        }}
      >
        <FileTextOutlined style={{ fontSize: 56, color: '#F59E0B', marginBottom: 12 }} />
        <Title level={4} style={{ marginBottom: 8 }}>
          Tài liệu PDF đi kèm
        </Title>
        <Paragraph style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
          Bạn có thể mở tài liệu trực tiếp hoặc tải về máy để phục vụ nghiên cứu học tập.
        </Paragraph>

        {safePdfUrl ? (
          <>
            <Space size="middle" style={{ marginBottom: 20 }}>
              <Button
                type="primary"
                icon={<CompassOutlined />}
                onClick={() => openSafeExternalUrl(safePdfUrl)}
                style={{ background: 'var(--primary)', borderColor: 'var(--primary)' }}
              >
                Xem tài liệu PDF
              </Button>
              <Button
                type="default"
                icon={<DownloadOutlined />}
                href={safePdfUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
              >
                Tải PDF xuống
              </Button>
            </Space>
            <div
              style={{
                marginTop: 16,
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                overflow: 'hidden',
              }}
            >
              <iframe
                src={`${safePdfUrl}#zoom=${pdfZoom}`}
                style={{ width: '100%', height: '500px', border: 'none', display: 'block' }}
                title="PDF Document Viewer"
              />
              <div
                style={{
                  background: '#FFFFFF',
                  padding: '10px',
                  borderTop: '1px solid var(--border-color)',
                  display: 'flex',
                  justifyContent: 'center',
                  gap: 12,
                }}
              >
                <Button
                  size="small"
                  icon={<ZoomInOutlined />}
                  onClick={() => setPdfZoom((prev) => Math.min(prev + 20, 200))}
                >
                  Phóng to
                </Button>
                <Button
                  size="small"
                  icon={<ZoomOutOutlined />}
                  onClick={() => setPdfZoom((prev) => Math.max(prev - 20, 50))}
                >
                  Thu nhỏ
                </Button>
              </div>
            </div>
          </>
        ) : (
          <Text type="secondary">Chưa đính kèm đường dẫn tài liệu PDF hợp lệ.</Text>
        )}
      </div>
    );
  }

  if (lesson.lessonType === 'TEXT') {
    return (
      <div
        style={{
          background: '#FAFBFF',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '24px',
        }}
      >
        <div
          className="reading-view-container"
          style={{ color: '#334155', fontSize: '16px', lineHeight: '1.8' }}
          dangerouslySetInnerHTML={{
            __html: DOMPurify.sanitize(
              lesson.textContent || '<p>Nội dung bài viết chưa được cập nhật.</p>',
            ),
          }}
        />
      </div>
    );
  }

  if (lesson.lessonType === 'QUIZ') {
    return (
      <LearningQuizSection
        courseId={courseId}
        lessonId={lesson.id}
        onQuizSubmitted={onQuizSubmitted}
      />
    );
  }

  return <Text type="secondary">Kiểu bài học không hỗ trợ.</Text>;
};

