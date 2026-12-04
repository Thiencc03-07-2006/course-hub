import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { List, message, Modal as AntdModal, Space, Tag, Typography } from 'antd';
import {
  ArrowLeftOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Card } from '../components/common/UI/Card';
import { Button } from '../components/common/UI/Button';
import { Loading } from '../components/common/UI/Loading';
import { LessonFormModal } from '../components/instructor/lessons/LessonFormModal';
import { LessonResourceModal } from '../components/instructor/lessons/LessonResourceModal';
import { QuizBuilderModal } from '../components/instructor/lessons/QuizBuilderModal';
import { curriculumService } from '../services/curriculumService';
import type { ChapterItem, LessonItem } from '../types/course.types';

const { Title, Text } = Typography;

const InstructorLessonManagementPage: React.FC = () => {
  const { courseId, chapterId } = useParams<{ courseId: string; chapterId: string }>();
  const navigate = useNavigate();
  const [chapter, setChapter] = useState<ChapterItem | null>(null);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null);

  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [contentLesson, setContentLesson] = useState<LessonItem | null>(null);

  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizLesson, setQuizLesson] = useState<LessonItem | null>(null);

  const fetchChapterAndLessons = useCallback(async () => {
    if (!courseId || !chapterId) return;
    try {
      const chapterRes = await curriculumService.getChapters(courseId);
      if (chapterRes?.success && chapterRes.data) {
        const found = chapterRes.data.find((c) => c.id === chapterId) || null;
        setChapter(found);
      }
      const lessonRes = await curriculumService.getLessons(chapterId);
      if (lessonRes?.success) {
        setLessons(lessonRes.data || []);
      }
    } catch {
      message.error('Không thể tải danh sách bài học.');
    } finally {
      setLoading(false);
    }
  }, [courseId, chapterId]);

  useEffect(() => {
    let cancelled = false;
    if (!courseId || !chapterId) return;

    const loadData = async () => {
      try {
        const chapterRes = await curriculumService.getChapters(courseId);
        if (!cancelled && chapterRes?.success && chapterRes.data) {
          const found = chapterRes.data.find((c) => c.id === chapterId) || null;
          setChapter(found);
        }
        const lessonRes = await curriculumService.getLessons(chapterId);
        if (!cancelled && lessonRes?.success) {
          setLessons(lessonRes.data || []);
        }
      } catch {
        if (!cancelled) {
          message.error('Không thể tải danh sách bài học.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [courseId, chapterId]);

  const handleDeleteLesson = (lessonId: string) => {
    AntdModal.confirm({
      title: 'Xác nhận xóa',
      content: 'Bạn có chắc chắn muốn xóa bài học này?',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await curriculumService.deleteLesson(lessonId);
          message.success('Đã xóa bài học.');
          await fetchChapterAndLessons();
        } catch {
          message.error('Không thể xóa bài học.');
        }
      },
    });
  };

  if (loading) {
    return <Loading message="Đang tải danh sách bài học..." />;
  }

  return (
    <div>
      <Space style={{ marginBottom: 16 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/instructor/courses/${courseId}/chapters`)}
        >
          Quay lại chương học
        </Button>
      </Space>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ color: 'var(--text-color)', margin: 0 }}>
            Quản lý bài học
          </Title>
          <Text type="secondary">Chương học: {chapter?.title}</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingLesson(null);
            setIsModalOpen(true);
          }}
        >
          Thêm bài học mới
        </Button>
      </div>

      <Card>
        <List
          itemLayout="horizontal"
          dataSource={lessons}
          renderItem={(lesson) => (
            <List.Item
              actions={[
                lesson.lessonType === 'QUIZ' ? (
                  <Button
                    key="quiz"
                    type="primary"
                    size="small"
                    icon={<SettingOutlined />}
                    onClick={() => {
                      setQuizLesson(lesson);
                      setQuizModalOpen(true);
                    }}
                  >
                    Quiz Builder
                  </Button>
                ) : (
                  <Button
                    key="content"
                    type="primary"
                    size="small"
                    icon={<EditOutlined />}
                    onClick={() => {
                      setContentLesson(lesson);
                      setContentModalOpen(true);
                    }}
                  >
                    Thiết lập Nội dung
                  </Button>
                ),
                <Button
                  key="edit"
                  type="text"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditingLesson(lesson);
                    setIsModalOpen(true);
                  }}
                />,
                <Button
                  key="delete"
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleDeleteLesson(lesson.id)}
                />,
              ]}
            >
              <List.Item.Meta
                title={
                  <Space wrap>
                    <Text strong style={{ color: 'var(--text-color)', fontSize: 16 }}>
                      {`Bài ${lesson.orderIndex}: ${lesson.title}`}
                    </Text>
                    <Tag color="cyan">{lesson.lessonType}</Tag>
                    {lesson.isPreview && <Tag color="green">Xem thử miễn phí</Tag>}
                  </Space>
                }
              />
            </List.Item>
          )}
        />
      </Card>

      <LessonFormModal
        open={isModalOpen}
        chapterId={chapterId}
        editingLesson={editingLesson}
        onClose={() => {
          setIsModalOpen(false);
          setEditingLesson(null);
        }}
        onSuccess={() => void fetchChapterAndLessons()}
      />

      <LessonResourceModal
        open={contentModalOpen}
        courseId={courseId}
        chapterId={chapterId}
        lesson={contentLesson}
        onClose={() => setContentModalOpen(false)}
        onSuccess={() => void fetchChapterAndLessons()}
      />

      <QuizBuilderModal
        open={quizModalOpen}
        courseId={courseId}
        lesson={quizLesson}
        onClose={() => setQuizModalOpen(false)}
      />
    </div>
  );
};

export default InstructorLessonManagementPage;
