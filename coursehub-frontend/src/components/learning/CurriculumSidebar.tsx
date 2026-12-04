import React from 'react';
import { Drawer, Progress, Typography } from 'antd';
import {
  BookOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import type { ChapterItem, LessonItem } from '../../types/course.types';

const { Text } = Typography;

interface CurriculumSidebarProps {
  chapters: ChapterItem[];
  activeLessonId?: string;
  expandedChapters: Set<string>;
  progressPercent: number;
  completedLessons: number;
  totalLessons: number;
  mobileOpen: boolean;
  onToggleChapter: (chapterId: string) => void;
  onSelectLesson: (lesson: LessonItem) => void;
  onCloseMobile: () => void;
}

const getLessonIcon = (lessonType: string) => {
  if (lessonType === 'VIDEO') {
    return <PlayCircleOutlined style={{ fontSize: 13, color: 'var(--primary)' }} />;
  }
  if (lessonType === 'PDF') {
    return <FileTextOutlined style={{ fontSize: 13, color: '#F59E0B' }} />;
  }
  if (lessonType === 'QUIZ') {
    return <SafetyCertificateOutlined style={{ fontSize: 13, color: '#8B5CF6' }} />;
  }
  return <BookOutlined style={{ fontSize: 13 }} />;
};

export const CurriculumSidebar: React.FC<CurriculumSidebarProps> = ({
  chapters,
  activeLessonId,
  expandedChapters,
  progressPercent,
  completedLessons,
  totalLessons,
  mobileOpen,
  onToggleChapter,
  onSelectLesson,
  onCloseMobile,
}) => {
  return (
    <>
      {/* Desktop Sidebar */}
      <div
        className="hidden-mobile"
        style={{
          width: '300px',
          minWidth: '300px',
          maxWidth: '300px',
          background: '#FFFFFF',
          borderLeft: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-color)',
            background: 'var(--bg-primary)',
          }}
        >
          <Text
            strong
            style={{
              color: 'var(--text-h)',
              fontSize: 13,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              display: 'block',
              marginBottom: 10,
            }}
          >
            Đề cương khóa học
          </Text>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Progress
              percent={progressPercent}
              showInfo={false}
              strokeColor={{ '0%': '#2563EB', '100%': '#3B82F6' }}
              trailColor="#E5E7EB"
              strokeWidth={6}
              style={{ flex: 1 }}
            />
            <Text style={{ color: 'var(--primary)', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
              {progressPercent}%
            </Text>
          </div>
          <Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
            {completedLessons}/{totalLessons} bài học
          </Text>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {chapters.map((chap) => {
            const isExpanded = expandedChapters.has(chap.id);
            const chapCompleted = chap.lessons?.filter((l) => l.isCompleted).length || 0;
            const chapTotal = chap.lessons?.length || 0;

            return (
              <div key={chap.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                <div
                  style={{
                    padding: '14px 20px',
                    background: isExpanded ? '#EFF6FF' : '#FFFFFF',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 8,
                    transition: 'background 0.2s',
                  }}
                  onClick={() => onToggleChapter(chap.id)}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      strong
                      style={{
                        color: isExpanded ? 'var(--primary)' : 'var(--text-h)',
                        fontSize: 13,
                        display: 'block',
                        lineHeight: 1.4,
                      }}
                    >
                      {`Ch.${chap.orderIndex}: ${chap.title}`}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 11, marginTop: 2, display: 'block' }}>
                      {chapCompleted}/{chapTotal} bài hoàn thành
                    </Text>
                  </div>
                  <div
                    style={{
                      flexShrink: 0,
                      color: isExpanded ? 'var(--primary)' : 'var(--text-muted)',
                      transition: 'transform 0.2s',
                      transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  >
                    ▾
                  </div>
                </div>

                {isExpanded && (
                  <div style={{ background: '#FAFBFF' }}>
                    {chap.lessons?.map((les) => {
                      const isSelected = activeLessonId === les.id;
                      const iconEl = getLessonIcon(les.lessonType);

                      return (
                        <div
                          key={les.id}
                          onClick={() => onSelectLesson(les)}
                          style={{
                            padding: '10px 20px 10px 28px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            background: isSelected ? 'var(--primary)' : 'transparent',
                            transition: 'all 0.15s ease',
                            borderLeft: isSelected
                              ? '3px solid var(--primary-dark)'
                              : '3px solid transparent',
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) e.currentTarget.style.background = 'var(--primary-light)';
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) e.currentTarget.style.background = 'transparent';
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                            <span style={{ flexShrink: 0, color: isSelected ? '#FFFFFF' : undefined }}>
                              {iconEl}
                            </span>
                            <Text
                              ellipsis={{ tooltip: les.title }}
                              style={{
                                color: isSelected ? '#FFFFFF' : 'var(--text-body)',
                                fontWeight: isSelected ? 600 : 400,
                                fontSize: 13,
                                flex: 1,
                              }}
                            >
                              {les.title}
                            </Text>
                          </div>
                          <div style={{ flexShrink: 0, marginLeft: 4 }}>
                            {les.isCompleted ? (
                              <CheckCircleOutlined
                                style={{ color: isSelected ? '#FFFFFF' : '#22C55E', fontSize: 14 }}
                              />
                            ) : (
                              <span
                                style={{
                                  fontSize: '10px',
                                  color: isSelected
                                    ? 'rgba(255,255,255,0.7)'
                                    : 'var(--text-muted)',
                                }}
                              >
                                {les.lessonType}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Curriculum Drawer */}
      <Drawer
        title="Đề cương khóa học"
        placement="right"
        open={mobileOpen}
        onClose={onCloseMobile}
        styles={{ body: { padding: 0 } }}
      >
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-color)' }}>
          <Progress percent={progressPercent} size="small" />
          <Text type="secondary" style={{ fontSize: 12 }}>
            {completedLessons}/{totalLessons} bài học hoàn thành
          </Text>
        </div>
        {chapters.map((chap) => (
          <div key={chap.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
            <div style={{ padding: '12px 16px', background: '#f8fafc', fontWeight: 600, fontSize: 13 }}>
              {`Ch.${chap.orderIndex}: ${chap.title}`}
            </div>
            {(chap.lessons || []).map((les) => {
              const selected = activeLessonId === les.id;
              return (
                <div
                  key={les.id}
                  onClick={() => {
                    onSelectLesson(les);
                    onCloseMobile();
                  }}
                  style={{
                    padding: '10px 20px',
                    cursor: 'pointer',
                    background: selected ? 'var(--primary)' : '#fff',
                    color: selected ? '#fff' : 'inherit',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span style={{ fontSize: 13 }}>{les.title}</span>
                  {les.isCompleted && (
                    <CheckCircleOutlined style={{ color: selected ? '#fff' : '#22c55e' }} />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </Drawer>
    </>
  );
};

