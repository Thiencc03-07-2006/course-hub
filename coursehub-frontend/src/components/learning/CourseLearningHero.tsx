import React from 'react';
import { Progress, Tag, Typography } from 'antd';
import { FlagFilled, UserOutlined } from '@ant-design/icons';
import { Button } from '../common/UI/Button';
import type { CourseSummary } from '../../types/course.types';

const { Title, Text, Paragraph } = Typography;

interface CourseLearningHeroProps {
  course: CourseSummary | null;
  chaptersCount: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  canReportCourse: boolean;
  onOpenCourseReport: () => void;
}

export const CourseLearningHero: React.FC<CourseLearningHeroProps> = ({
  course,
  chaptersCount,
  totalLessons,
  completedLessons,
  progressPercent,
  canReportCourse,
  onOpenCourseReport,
}) => {
  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: '16px',
        border: '1px solid var(--border-color)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
        overflow: 'hidden',
      }}
    >
      {/* Course Thumbnail */}
      <div style={{ position: 'relative', width: '100%' }}>
        <img
          src={
            course?.thumbnailUrl ||
            'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=900'
          }
          alt={course?.title}
          style={{ width: '100%', maxHeight: '400px', objectFit: 'cover', display: 'block' }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to top, rgba(17,24,39,0.8) 0%, transparent 60%)',
          }}
        />
        <div style={{ position: 'absolute', bottom: 24, left: 24, right: 24 }}>
          <Title
            level={2}
            style={{
              color: '#FFFFFF',
              margin: 0,
              fontSize: 'clamp(18px, 3vw, 28px)',
              textShadow: '0 2px 8px rgba(0,0,0,0.5)',
            }}
          >
            {course?.title}
          </Title>
        </div>
      </div>

      {/* Course Info */}
      <div style={{ padding: '28px' }}>
        <Paragraph style={{ color: 'var(--text-muted)', fontSize: 15, lineHeight: 1.6, marginBottom: 24 }}>
          {course?.shortDescription ||
            'Hãy chọn một bài học từ danh sách bên phải để bắt đầu học.'}
        </Paragraph>

        {/* Stats Row */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '20px',
            padding: '20px',
            background: 'var(--bg-primary)',
            borderRadius: '12px',
            marginBottom: 24,
          }}
        >
          <div style={{ textAlign: 'center', flex: 1, minWidth: 80 }}>
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: 11,
                marginBottom: 4,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Chương
            </Text>
            <Text strong style={{ fontSize: 24, color: 'var(--primary)' }}>
              {chaptersCount}
            </Text>
          </div>
          <div style={{ textAlign: 'center', flex: 1, minWidth: 80 }}>
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: 11,
                marginBottom: 4,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Bài học
            </Text>
            <Text strong style={{ fontSize: 24, color: 'var(--primary)' }}>
              {totalLessons}
            </Text>
          </div>
          <div style={{ textAlign: 'center', flex: 1, minWidth: 80 }}>
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: 11,
                marginBottom: 4,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Hoàn thành
            </Text>
            <Text strong style={{ fontSize: 24, color: '#22C55E' }}>
              {completedLessons}
            </Text>
          </div>
          <div style={{ textAlign: 'center', flex: 1, minWidth: 80 }}>
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: 11,
                marginBottom: 4,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Cấp độ
            </Text>
            <Tag color="blue" style={{ fontSize: 12, padding: '2px 10px', borderRadius: 20, marginTop: 2 }}>
              {course?.level || 'N/A'}
            </Tag>
          </div>
        </div>

        {/* Instructor Info */}
        {course?.instructor && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '16px',
              background: '#EFF6FF',
              borderRadius: '12px',
              border: '1px solid var(--primary-lighter)',
            }}
          >
            {course.instructor.avatarUrl ? (
              <img
                src={course.instructor.avatarUrl}
                alt={course.instructor.fullName}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid var(--primary-lighter)',
                }}
              />
            ) : (
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <UserOutlined style={{ color: '#FFFFFF', fontSize: 20 }} />
              </div>
            )}
            <div>
              <Text strong style={{ display: 'block', color: 'var(--text-h)', fontSize: 14 }}>
                {course.instructor.fullName || 'Giảng viên'}
              </Text>
              <Text style={{ color: 'var(--primary)', fontSize: 12 }}>Giảng viên khóa học</Text>
            </div>
          </div>
        )}

        {canReportCourse && (
          <div style={{ marginTop: 20 }}>
            <Button
              type="text"
              danger
              icon={<FlagFilled />}
              style={{ padding: 0, height: 'auto', display: 'flex', alignItems: 'center', gap: 6 }}
              onClick={onOpenCourseReport}
            >
              🚩 Báo cáo khóa học
            </Button>
          </div>
        )}

        {/* Progress */}
        <div style={{ marginTop: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text strong style={{ color: 'var(--text-h)', fontSize: 14 }}>
              Tiến trình học tập
            </Text>
            <Text style={{ color: 'var(--primary)', fontWeight: 700, fontSize: 14 }}>
              {progressPercent}%
            </Text>
          </div>
          <Progress
            percent={progressPercent}
            showInfo={false}
            strokeColor={{ '0%': '#2563EB', '100%': '#3B82F6' }}
            trailColor="#E5E7EB"
            strokeWidth={10}
            style={{ borderRadius: 99 }}
          />
          <Text type="secondary" style={{ fontSize: 12, marginTop: 6, display: 'block' }}>
            {completedLessons}/{totalLessons} bài học đã hoàn thành
          </Text>
        </div>

        <div style={{ marginTop: 20, textAlign: 'center' }}>
          <Text type="secondary" style={{ fontSize: 14 }}>
            👈 Chọn một bài học từ danh sách bên phải để bắt đầu
          </Text>
        </div>
      </div>
    </div>
  );
};

