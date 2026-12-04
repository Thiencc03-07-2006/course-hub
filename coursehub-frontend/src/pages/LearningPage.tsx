import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, message, Space, Tabs, Tag, Typography } from 'antd';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  FlagFilled,
  HomeOutlined,
  MenuOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { Footer } from '../components/common/Layout/Footer';
import { Button } from '../components/common/UI/Button';
import { Loading } from '../components/common/UI/Loading';
import { CourseLearningHero } from '../components/learning/CourseLearningHero';
import { CurriculumSidebar } from '../components/learning/CurriculumSidebar';
import { LessonCommentsSection } from '../components/learning/LessonCommentsSection';
import { LessonContentViewer } from '../components/learning/LessonContentViewer';
import { LessonNotesPanel } from '../components/learning/LessonNotesPanel';
import { ReportContentModal } from '../components/learning/ReportContentModal';
import { useAuth } from '../context/AuthContext';
import type { CommentResponse } from '../services/commentService';
import { enrollmentService } from '../services/enrollmentService';
import { noteService } from '../services/noteService';
import { reportService } from '../services/reportService';
import type { ChapterItem, CourseSummary, LessonItem } from '../types/course.types';
import type { NoteItem } from '../types/learning.types';

const { Title, Text } = Typography;

type ReportTarget =
  | { type: 'comment'; comment: CommentResponse }
  | { type: 'course' }
  | null;

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

const computeProgressPercent = (chapterList: ChapterItem[]) => {
  let total = 0;
  let completed = 0;
  chapterList.forEach((ch) => {
    ch.lessons?.forEach((les) => {
      total++;
      if (les.isCompleted) completed++;
    });
  });
  return total > 0 ? Math.round((completed / total) * 100) : 0;
};

const LearningPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [activeLesson, setActiveLesson] = useState<LessonItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());
  const [mobileCurriculumOpen, setMobileCurriculumOpen] = useState(false);

  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportDescription, setReportDescription] = useState('');
  const [reportDescriptionError, setReportDescriptionError] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fetchNotes = useCallback(async () => {
    if (!courseId) return;
    try {
      const res = await noteService.getNotesByCourse(courseId);
      if (res?.success) setNotes(res.data || []);
    } catch {
      console.warn('Failed to load notes');
    }
  }, [courseId]);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;

    const loadLearningData = async () => {
      try {
        setLoading(true);
        const res = await enrollmentService.getLearningCourseContent(courseId);
        if (!cancelled && res?.success && res.data) {
          const data = res.data;
          const chaps = data.chapters || [];
          setCourse(data.course);
          setChapters(chaps);
          setProgressPercent(computeProgressPercent(chaps));
          void fetchNotes();
          setExpandedChapters(new Set<string>(chaps.map((ch) => ch.id)));
          const flat = chaps.flatMap((ch) => ch.lessons || []);
          if (flat.length > 0) {
            const nextUnfinished = flat.find((l) => !l.isCompleted) || flat[0];
            setActiveLesson((prev) => prev || nextUnfinished);
          }
        }
      } catch (err) {
        if (!cancelled) {
          message.error(getErrorMessage(err, 'Không thể tải nội dung học tập.'));
          navigate('/courses');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadLearningData();

    return () => {
      cancelled = true;
    };
  }, [courseId, fetchNotes, navigate]);

  const refreshCourseProgress = useCallback(async () => {
    if (!courseId) return;
    const updatedRes = await enrollmentService.getLearningCourseContent(courseId);
    if (updatedRes?.success && updatedRes.data) {
      const freshChapters = updatedRes.data.chapters || [];
      setChapters(freshChapters);
      setProgressPercent(computeProgressPercent(freshChapters));
      setActiveLesson((prev) => {
        if (!prev) return prev;
        const found = freshChapters
          .flatMap((c) => c.lessons || [])
          .find((l) => l.id === prev.id);
        return found || prev;
      });
    }
  }, [courseId]);

  const handleMarkComplete = useCallback(async () => {
    if (!activeLesson || !courseId) return;
    try {
      const res = await enrollmentService.updateProgress(courseId, activeLesson.id);
      if (res?.success) {
        message.success('Đã cập nhật tiến độ bài học!');
        await refreshCourseProgress();
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể cập nhật tiến độ.'));
    }
  }, [activeLesson, courseId, refreshCourseProgress]);

  const handleAutoMarkComplete = useCallback(() => {
    if (activeLesson && !activeLesson.isCompleted) {
      void handleMarkComplete();
    }
  }, [activeLesson, handleMarkComplete]);

  const handleOpenCommentReport = useCallback((comment: CommentResponse) => {
    setReportTarget({ type: 'comment', comment });
    setReportReason('Spam');
    setReportDescription('');
    setReportDescriptionError('');
  }, []);

  const handleOpenCourseReport = useCallback(() => {
    setReportTarget({ type: 'course' });
    setReportReason('Spam');
    setReportDescription('');
    setReportDescriptionError('');
  }, []);

  const handleReportSubmit = async () => {
    if (!reportTarget) return;
    if (reportReason === 'Khác' && reportDescription.trim().length === 0) {
      setReportDescriptionError('Lý do báo cáo không được để trống');
      return;
    }
    setReportDescriptionError('');
    setSubmittingReport(true);
    try {
      if (reportTarget.type === 'comment') {
        await reportService.reportComment(
          reportTarget.comment.id,
          reportReason,
          reportDescription,
        );
        message.success('Báo cáo bình luận vi phạm thành công. Báo cáo của bạn đang chờ xử lý.');
      } else if (courseId) {
        await reportService.reportCourse(courseId, reportReason, reportDescription);
        message.success('Báo cáo khóa học vi phạm thành công. Báo cáo của bạn đang chờ xử lý.');
      }
      setReportTarget(null);
    } catch (err) {
      message.error(getErrorMessage(err, 'Gửi báo cáo thất bại.'));
    } finally {
      setSubmittingReport(false);
    }
  };

  const toggleChapter = useCallback((chapId: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(chapId)) next.delete(chapId);
      else next.add(chapId);
      return next;
    });
  }, []);

  if (loading) {
    return <Loading message="Đang chuẩn bị không gian học tập..." />;
  }

  const flatLessons = chapters.flatMap((ch) => ch.lessons || []);
  const currentLessonIndex = activeLesson
    ? flatLessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const prevLesson = currentLessonIndex > 0 ? flatLessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < flatLessons.length - 1
      ? flatLessons[currentLessonIndex + 1]
      : null;

  const totalLessons = chapters.reduce((acc, ch) => acc + (ch.lessons?.length || 0), 0);
  const completedLessons = chapters.reduce(
    (acc, ch) => acc + (ch.lessons?.filter((l) => l.isCompleted).length || 0),
    0,
  );
  const canReportCourse = Boolean(user && course && user.id !== course.instructor?.id);

  return (
    <div
      style={{
        background: 'var(--bg-primary)',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        maxWidth: '100%',
        overflowX: 'hidden',
      }}
    >
      {/* Top Navbar */}
      <div
        style={{
          background: '#FFFFFF',
          borderBottom: '1px solid var(--border-color)',
          boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          height: '60px',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
          flexShrink: 0,
        }}
      >
        <Space size="small" style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/courses/${course?.slug}`)}
            style={{ paddingLeft: 0, flexShrink: 0, color: 'var(--primary)', fontWeight: 600 }}
          >
            <span className="hidden-mobile">Quay lại</span>
          </Button>
          <Text
            strong
            ellipsis
            style={{ color: 'var(--text-h)', fontWeight: 700, fontSize: 15, maxWidth: 400 }}
          >
            {course?.title}
          </Text>
        </Space>

        <Space size="small" style={{ flexShrink: 0 }}>
          <div
            style={{
              background: progressPercent >= 100 ? '#F0FDF4' : '#EFF6FF',
              border: `1px solid ${progressPercent >= 100 ? '#BBF7D0' : 'var(--primary-lighter)'}`,
              borderRadius: 20,
              padding: '4px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
            className="hidden-mobile"
          >
            {progressPercent >= 100 ? (
              <TrophyOutlined style={{ color: '#22C55E', fontSize: 13 }} />
            ) : (
              <CheckCircleOutlined style={{ color: 'var(--primary)', fontSize: 13 }} />
            )}
            <Text
              style={{
                color: progressPercent >= 100 ? '#166534' : 'var(--primary)',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {progressPercent}% hoàn thành
            </Text>
          </div>

          {canReportCourse && (
            <Button
              size="small"
              type="text"
              danger
              icon={<FlagFilled />}
              onClick={handleOpenCourseReport}
              style={{ borderRadius: 8, display: 'flex', alignItems: 'center' }}
            >
              <span className="hidden-mobile">Báo cáo khóa học</span>
            </Button>
          )}

          <Button
            size="small"
            type="default"
            onClick={() => navigate('/dashboard')}
            style={{ borderRadius: 8 }}
          >
            <span className="hidden-mobile">Bảng điều khiển</span>
            <HomeOutlined className="show-mobile" />
          </Button>
          <Button
            size="small"
            type="default"
            icon={<MenuOutlined />}
            onClick={() => setMobileCurriculumOpen(true)}
            className="show-mobile"
            style={{ borderRadius: 8 }}
          >
            Đề cương
          </Button>
        </Space>
      </div>

      {/* Main Layout Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          width: '100%',
          maxWidth: '100%',
          overflow: 'hidden',
          alignItems: 'stretch',
        }}
      >
        {/* Left Side: Lesson Viewer */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: '24px',
            boxSizing: 'border-box',
          }}
        >
          <Breadcrumb
            style={{ marginBottom: 16 }}
            items={[
              {
                title: (
                  <Link to="/">
                    <HomeOutlined />
                  </Link>
                ),
              },
              { title: <Link to="/courses">Khóa học</Link> },
              { title: <Link to={`/courses/${course?.slug}`}>{course?.title}</Link> },
              ...(activeLesson ? [{ title: activeLesson.title }] : []),
            ]}
          />

          {activeLesson ? (
            <div
              style={{
                background: '#FFFFFF',
                padding: '24px',
                borderRadius: '16px',
                border: '1px solid var(--border-color)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 20,
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Title
                    level={3}
                    style={{
                      color: 'var(--text-h)',
                      margin: 0,
                      fontSize: 'clamp(16px, 2.5vw, 22px)',
                    }}
                  >
                    {activeLesson.title}
                  </Title>
                </div>
                {activeLesson.isCompleted && (
                  <Tag
                    color="success"
                    style={{ fontSize: 12, padding: '3px 10px', borderRadius: 20, flexShrink: 0 }}
                  >
                    <CheckCircleOutlined /> Đã hoàn thành
                  </Tag>
                )}
              </div>

              <div style={{ marginBottom: 24 }}>
                <LessonContentViewer
                  courseId={courseId}
                  lesson={activeLesson}
                  videoRef={videoRef}
                  onAutoMarkComplete={handleAutoMarkComplete}
                  onQuizSubmitted={refreshCourseProgress}
                />
              </div>

              {/* Lesson Navigation & Mark Complete */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: 20,
                }}
              >
                <Space>
                  <Button
                    type="default"
                    icon={<ArrowLeftOutlined />}
                    disabled={!prevLesson}
                    onClick={() => {
                      if (prevLesson) setActiveLesson(prevLesson);
                    }}
                  >
                    Bài trước
                  </Button>
                  <Button
                    type="default"
                    disabled={!nextLesson}
                    onClick={() => {
                      if (nextLesson) setActiveLesson(nextLesson);
                    }}
                  >
                    Bài tiếp theo <ArrowRightOutlined />
                  </Button>
                </Space>

                {activeLesson.lessonType !== 'QUIZ' && (
                  <Button
                    type={activeLesson.isCompleted ? 'default' : 'primary'}
                    icon={<CheckCircleOutlined />}
                    disabled={activeLesson.isCompleted}
                    onClick={handleMarkComplete}
                    style={
                      activeLesson.isCompleted
                        ? { borderRadius: 8, color: '#22C55E', borderColor: '#22C55E' }
                        : {
                            background: 'var(--primary)',
                            borderColor: 'var(--primary)',
                            borderRadius: 8,
                          }
                    }
                  >
                    {activeLesson.isCompleted ? 'Đã hoàn thành bài học' : 'Hoàn thành bài học'}
                  </Button>
                )}
              </div>

              {/* Notes & Comments Area */}
              <div style={{ marginTop: 40 }}>
                <Tabs defaultActiveKey="notes">
                  <Tabs.TabPane tab="Ghi chú cá nhân" key="notes">
                    <LessonNotesPanel
                      courseId={courseId}
                      activeLesson={activeLesson}
                      notes={notes}
                      videoRef={videoRef}
                      onNotesChanged={fetchNotes}
                    />
                  </Tabs.TabPane>
                  <Tabs.TabPane tab="Hỏi đáp & Thảo luận" key="qa">
                    <LessonCommentsSection
                      lessonId={activeLesson.id}
                      user={user}
                      onReportComment={handleOpenCommentReport}
                    />
                  </Tabs.TabPane>
                </Tabs>
              </div>
            </div>
          ) : (
            <CourseLearningHero
              course={course}
              chaptersCount={chapters.length}
              totalLessons={totalLessons}
              completedLessons={completedLessons}
              progressPercent={progressPercent}
              canReportCourse={canReportCourse}
              onOpenCourseReport={handleOpenCourseReport}
            />
          )}
        </div>

        <CurriculumSidebar
          chapters={chapters}
          activeLessonId={activeLesson?.id}
          expandedChapters={expandedChapters}
          progressPercent={progressPercent}
          completedLessons={completedLessons}
          totalLessons={totalLessons}
          mobileOpen={mobileCurriculumOpen}
          onToggleChapter={toggleChapter}
          onSelectLesson={setActiveLesson}
          onCloseMobile={() => setMobileCurriculumOpen(false)}
        />
      </div>

      <Footer />

      <ReportContentModal
        title={
          reportTarget?.type === 'comment'
            ? 'Báo cáo bình luận vi phạm'
            : 'Báo cáo khóa học vi phạm'
        }
        open={reportTarget !== null}
        reason={reportReason}
        description={reportDescription}
        descriptionError={reportDescriptionError}
        submitting={submittingReport}
        placeholder={
          reportTarget?.type === 'comment'
            ? 'Mô tả cụ thể về hành vi vi phạm...'
            : 'Mô tả chi tiết về hành vi vi phạm của khóa học...'
        }
        onReasonChange={setReportReason}
        onDescriptionChange={setReportDescription}
        onCancel={() => setReportTarget(null)}
        onSubmit={handleReportSubmit}
      />
    </div>
  );
};

export default LearningPage;
