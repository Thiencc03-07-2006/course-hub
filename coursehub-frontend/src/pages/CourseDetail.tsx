import React, { useCallback, useEffect, useState } from 'react';
import { Avatar, Col, Layout, message, Row, Space, Spin, Tabs, Tag, Typography } from 'antd';
import {
  ArrowLeftOutlined,
  BookOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  FlagFilled,
  FlagOutlined,
  GlobalOutlined,
  HeartFilled,
  HeartOutlined,
  PlayCircleOutlined,
  SolutionOutlined,
  StarFilled,
  UserOutlined,
} from '@ant-design/icons';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Footer } from '../components/common/Layout/Footer';
import { Header } from '../components/common/Layout/Header';
import { Button } from '../components/common/UI/Button';
import { Card } from '../components/common/UI/Card';
import { CoursePaymentModal } from '../components/course-detail/CoursePaymentModal';
import { CoursePreviewModal } from '../components/course-detail/CoursePreviewModal';
import { CourseReportModal } from '../components/course-detail/CourseReportModal';
import { CourseReviewsTab } from '../components/course-detail/CourseReviewsTab';
import { useAuth } from '../context/AuthContext';
import { courseService } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { favoriteService } from '../services/favoriteService';
import { orderService } from '../services/orderService';
import { wishlistService } from '../services/wishlistService';
import type { CourseSummary, EnrollmentRecord, LessonItem } from '../types/course.types';

const { Content } = Layout;
const { Title, Paragraph, Text } = Typography;

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

const CourseDetail: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [checkingEnrollment, setCheckingEnrollment] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);
  const [enrollmentDetails, setEnrollmentDetails] = useState<EnrollmentRecord | null>(null);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [previewLesson, setPreviewLesson] = useState<LessonItem | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const fetchCourseDetails = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    try {
      const res = await courseService.getCourseBySlug(slug);
      if (res?.success && res?.data) {
        const courseData = res.data;
        setCourse(courseData);

        if (user && courseData.id) {
          setCheckingEnrollment(true);
          try {
            const [enrollRes, wishlistRes, favoriteRes] = await Promise.all([
              enrollmentService.checkEnrollment(courseData.id),
              wishlistService.checkWishlist(courseData.id),
              favoriteService.checkFavorite(courseData.id),
            ]);
            if (enrollRes?.success) setIsEnrolled(enrollRes.data ?? false);
            if (wishlistRes?.success) setIsWishlisted(wishlistRes.data ?? false);
            if (favoriteRes?.success) setIsFavorited(favoriteRes.data ?? false);
          } catch {
            console.warn('Failed to check user course status');
          } finally {
            setCheckingEnrollment(false);
          }
        }
      }
    } catch {
      message.error('Không thể tải chi tiết khóa học.');
      navigate('/courses');
    } finally {
      setLoading(false);
    }
  }, [slug, user, navigate]);

  useEffect(() => {
    void fetchCourseDetails();
  }, [fetchCourseDetails]);

  useEffect(() => {
    if (!user || !course?.id || !isEnrolled) return;
    let cancelled = false;

    const loadEnrollmentDetails = async () => {
      try {
        const res = await enrollmentService.getEnrollmentDetails(course.id);
        if (!cancelled && res?.success) {
          setEnrollmentDetails(res.data ?? null);
        }
      } catch {
        console.warn('Failed to fetch enrollment details');
      }
    };

    loadEnrollmentDetails();

    return () => {
      cancelled = true;
    };
  }, [isEnrolled, course?.id, user]);

  const handleWishlistToggle = async () => {
    if (!user || !course) {
      message.info('Vui lòng đăng nhập để sử dụng chức năng yêu thích.');
      navigate('/login');
      return;
    }
    try {
      if (isWishlisted) {
        await wishlistService.removeFromWishlist(course.id);
        setIsWishlisted(false);
        message.success('Đã xóa khỏi danh sách mong muốn.');
      } else {
        await wishlistService.addToWishlist(course.id);
        setIsWishlisted(true);
        message.success('Đã thêm vào danh sách mong muốn.');
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể cập nhật danh sách mong muốn.'));
    }
  };

  const handleFavoriteToggle = async () => {
    if (!user || !course) {
      message.info('Vui lòng đăng nhập để sử dụng chức năng yêu thích.');
      navigate('/login');
      return;
    }
    try {
      if (isFavorited) {
        await favoriteService.removeFavorite(course.id);
        setIsFavorited(false);
        message.success('Đã xóa khỏi danh sách yêu thích.');
      } else {
        await favoriteService.addFavorite(course.id);
        setIsFavorited(true);
        message.success('Đã thêm vào danh sách yêu thích.');
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể cập nhật danh sách yêu thích.'));
    }
  };

  const handleEnrollClick = async () => {
    if (!user || !course) {
      message.info('Vui lòng đăng nhập để đăng ký khóa học.');
      navigate('/login');
      return;
    }
    if (course.price > 0) {
      setPaymentLoading(true);
      try {
        const res = await orderService.checkout(course.id);
        if (res?.success && res?.data) {
          setActiveOrderId(res.data.id);
          setPaymentOpen(true);
        }
      } catch (err) {
        message.error(getErrorMessage(err, 'Khởi tạo đơn hàng thất bại.'));
      } finally {
        setPaymentLoading(false);
      }
    } else {
      setPaymentLoading(true);
      try {
        await enrollmentService.enrollCourse(course.id);
        message.success('Đăng ký khóa học thành công!');
        setIsEnrolled(true);
      } catch (err) {
        message.error(getErrorMessage(err, 'Đăng ký học thất bại.'));
      } finally {
        setPaymentLoading(false);
      }
    }
  };

  const handleConfirmPayment = async () => {
    if (import.meta.env.PROD || import.meta.env.VITE_ENABLE_MOCK_PAYMENT !== 'true') {
      message.warning('Thanh toán trực tuyến đang được tích hợp cổng thanh toán chính thức.');
      return;
    }
    if (!course || !activeOrderId) return;
    setPaymentLoading(true);
    try {
      const mockTxId = 'MOCK-TX-' + Date.now();
      await orderService.completeOrder(activeOrderId, mockTxId);
      message.success('Thanh toán thành công và đăng ký khóa học thành công!');
      setIsEnrolled(true);
      setPaymentOpen(false);
      setActiveOrderId(null);
    } catch (err) {
      message.error(getErrorMessage(err, 'Thanh toán thất bại.'));
    } finally {
      setPaymentLoading(false);
    }
  };

  if (loading || !course) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          height: '100vh',
          background: '#F0F4F8',
        }}
      >
        <Spin size="large" description="Đang tải chi tiết khóa học..." />
      </div>
    );
  }

  const tabItems = [
    {
      key: '1',
      label: 'Giới thiệu khóa học',
      children: (
        <div style={{ color: 'var(--text-color)', lineHeight: '1.8' }}>
          <Paragraph style={{ color: 'var(--text-color)', fontSize: 16 }}>
            {course.description || 'Chưa có mô tả chi tiết cho khóa học này.'}
          </Paragraph>
          <Title level={4} style={{ color: 'var(--text-color)', marginTop: 24 }}>
            Bạn sẽ học được gì?
          </Title>
          <ul style={{ paddingLeft: 20, color: 'var(--text-color)' }}>
            <li>Kiến thức nền tảng và chuyên sâu về môn học.</li>
            <li>Các bài thực hành thực tế, giải quyết tình huống doanh nghiệp.</li>
            <li>Lộ trình bài bản giúp tiết kiệm thời gian tự nghiên cứu.</li>
            <li>Hỗ trợ giải đáp thắc mắc trực tiếp từ giảng viên.</li>
          </ul>
        </div>
      ),
    },
    {
      key: '2',
      label: 'Đề cương chi tiết',
      children: (
        <div style={{ color: 'var(--text-color)' }}>
          <Paragraph>
            Khóa học gồm {course.chapters?.length || 0} chương và {course.totalLessons || 0} bài học.
          </Paragraph>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
            {course.chapters && course.chapters.length > 0 ? (
              course.chapters.map((chap) => (
                <Card
                  key={chap.id}
                  style={{
                    background: '#FFFFFF',
                    border: '1px solid #E2E8F0',
                    color: 'var(--text-color)',
                  }}
                  bodyStyle={{ padding: 16 }}
                >
                  <Text strong style={{ color: 'var(--text-color)', fontSize: 16 }}>
                    {`Chương ${chap.orderIndex}: ${chap.title}`}
                  </Text>

                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      marginTop: 12,
                      paddingLeft: 8,
                    }}
                  >
                    {chap.lessons?.map((les) => {
                      let icon = <BookOutlined />;
                      if (les.lessonType === 'VIDEO') {
                        icon = <PlayCircleOutlined style={{ color: 'var(--primary-color)' }} />;
                      }
                      if (les.lessonType === 'PDF') {
                        icon = <FileTextOutlined style={{ color: '#fa8c16' }} />;
                      }
                      if (les.lessonType === 'QUIZ') {
                        icon = <CheckCircleOutlined style={{ color: '#52c41a' }} />;
                      }

                      return (
                        <div
                          key={les.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '6px 8px',
                            borderRadius: 6,
                            cursor: les.isPreview ? 'pointer' : 'default',
                            background: les.isPreview ? '#f8fafc' : 'transparent',
                          }}
                          onClick={() => {
                            if (les.isPreview) {
                              setPreviewLesson(les);
                            }
                          }}
                        >
                          <Space>
                            {icon}
                            <Text style={{ color: 'var(--text-color)' }}>{les.title}</Text>
                          </Space>
                          <Space size={6}>
                            {les.isPreview && (
                              <Button
                                type="link"
                                size="small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewLesson(les);
                                }}
                                style={{ padding: 0 }}
                              >
                                Học thử
                              </Button>
                            )}
                            <Tag color={les.isPreview ? 'green' : 'blue'}>{les.lessonType}</Tag>
                          </Space>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              ))
            ) : (
              <Text type="secondary">Đang cập nhật đề cương bài học.</Text>
            )}
          </div>
        </div>
      ),
    },
    {
      key: '3',
      label: `Đánh giá & Phản hồi (${course.totalReviews || 0})`,
      children: (
        <CourseReviewsTab
          courseId={course.id}
          isEnrolled={isEnrolled}
          progressPercent={Number(enrollmentDetails?.progressPercent || 0)}
          onReviewSubmit={() => void fetchCourseDetails()}
        />
      ),
    },
  ];

  return (
    <Layout style={{ minHeight: '100vh', background: '#F0F4F8' }}>
      <Header />

      <div style={{ background: '#FFFFFF', borderBottom: '1px solid #E2E8F0', padding: '12px 24px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <Button
            type="link"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/courses')}
            style={{ paddingLeft: 0 }}
          >
            Quay lại danh mục
          </Button>
        </div>
      </div>

      <Content style={{ padding: '32px 24px', color: 'var(--text-color)' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <Row gutter={[24, 24]}>
            <Col xs={24} lg={16}>
              <div style={{ marginBottom: 24 }}>
                <Tag color="blue" style={{ marginBottom: 12 }}>
                  {course.category?.name}
                </Tag>
                <Title
                  style={{ color: 'var(--text-color)', fontSize: 32, marginTop: 0, fontWeight: 700 }}
                >
                  {course.title}
                </Title>
                <Paragraph style={{ color: 'var(--text-color)', opacity: 0.8, fontSize: 16 }}>
                  {course.shortDescription}
                </Paragraph>

                <Space size="large" wrap style={{ marginTop: 16 }}>
                  <Space>
                    <StarFilled style={{ color: '#fadb14' }} />
                    <Text style={{ color: 'var(--text-color)', fontWeight: 'bold' }}>
                      {course.averageRating?.toFixed(1) || '0.0'}
                    </Text>
                    <Text style={{ color: 'var(--text-color)', opacity: 0.7 }}>
                      ({course.totalReviews || 0} đánh giá)
                    </Text>
                  </Space>
                  <Space style={{ color: 'var(--text-color)', opacity: 0.8 }}>
                    <BookOutlined />
                    <span>{course.chapters?.length || 0} Chương</span>
                  </Space>
                  <Space style={{ color: 'var(--text-color)', opacity: 0.8 }}>
                    <GlobalOutlined />
                    <span>{course.language || 'Tiếng Việt'}</span>
                  </Space>
                </Space>
              </div>

              <Card
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 8,
                  marginBottom: 24,
                }}
              >
                <Space size="middle">
                  <Avatar size={64} src={course.instructor?.avatarUrl} icon={<UserOutlined />} />
                  <div>
                    <Text
                      style={{
                        color: 'var(--text-color)',
                        opacity: 0.7,
                        fontSize: 12,
                        display: 'block',
                      }}
                    >
                      Giảng viên
                    </Text>
                    <Link
                      to={`/instructors/public/${course.instructor?.id}`}
                      style={{ textDecoration: 'none' }}
                    >
                      <Text strong style={{ color: 'var(--primary)', fontSize: 18 }}>
                        {course.instructor?.fullName}
                      </Text>
                    </Link>
                    <Text
                      style={{
                        color: 'var(--text-color)',
                        opacity: 0.8,
                        fontSize: 13,
                        display: 'block',
                      }}
                    >
                      {course.instructor?.headline || 'Chuyên gia đào tạo tại CourseHub'}
                    </Text>
                  </div>
                </Space>
              </Card>

              <Card style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8 }}>
                <Tabs defaultActiveKey="1" items={tabItems} />
              </Card>
            </Col>

            <Col xs={24} lg={8}>
              <Card
                cover={
                  <img
                    alt={course.title}
                    src={
                      course.thumbnailUrl ||
                      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?q=80&w=600'
                    }
                    style={{ height: 200, objectFit: 'cover' }}
                  />
                }
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: 8,
                  overflow: 'hidden',
                  position: 'sticky',
                  top: 24,
                  boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                }}
              >
                <div style={{ textAlign: 'center', padding: '12px 0' }}>
                  <Text style={{ color: 'var(--text-color)', opacity: 0.7, fontSize: 14 }}>
                    Học phí:
                  </Text>
                  <div
                    style={{
                      color: 'var(--primary-color)',
                      fontSize: 32,
                      fontWeight: 'bold',
                      margin: '8px 0',
                    }}
                  >
                    {course.price === 0
                      ? 'Miễn phí'
                      : new Intl.NumberFormat('vi-VN', {
                          style: 'currency',
                          currency: 'VND',
                        }).format(course.price)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={{ display: 'flex', gap: 12, width: '100%' }}>
                    {checkingEnrollment ? (
                      <Button disabled size="large" style={{ flex: 1 }}>
                        <Spin size="small" />
                      </Button>
                    ) : isEnrolled ? (
                      <Button
                        type="primary"
                        size="large"
                        style={{ background: '#52c41a', borderColor: '#52c41a', flex: 1 }}
                        onClick={() => navigate(`/learning/course/${course.id}`)}
                      >
                        Bắt đầu học ngay
                      </Button>
                    ) : (
                      <Button
                        type="primary"
                        size="large"
                        style={{ flex: 1 }}
                        onClick={() => void handleEnrollClick()}
                      >
                        Đăng ký học ngay
                      </Button>
                    )}

                    <Button
                      size="large"
                      icon={
                        isWishlisted ? <FlagFilled style={{ color: '#1890ff' }} /> : <FlagOutlined />
                      }
                      onClick={() => void handleWishlistToggle()}
                      style={{
                        borderColor: isWishlisted ? '#1890ff' : undefined,
                        transition: 'transform 0.1s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                      onMouseDown={(e) => {
                        e.currentTarget.style.transform = 'scale(0.9)';
                      }}
                      onMouseUp={(e) => {
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                    />

                    <Button
                      size="large"
                      icon={
                        isFavorited ? (
                          <HeartFilled style={{ color: '#EF4444' }} />
                        ) : (
                          <HeartOutlined />
                        )
                      }
                      onClick={() => void handleFavoriteToggle()}
                      style={{
                        borderColor: isFavorited ? '#EF4444' : undefined,
                        color: isFavorited ? '#EF4444' : undefined,
                        transition: 'transform 0.1s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                      }}
                      onMouseDown={(e) => {
                        e.currentTarget.style.transform = 'scale(0.9)';
                      }}
                      onMouseUp={(e) => {
                        e.currentTarget.style.transform = 'scale(1)';
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    borderTop: '1px solid #E2E8F0',
                    paddingTop: 16,
                  }}
                >
                  <Space style={{ color: 'var(--text-color)', opacity: 0.8, fontSize: 13 }}>
                    <SolutionOutlined style={{ color: 'var(--primary-color)' }} />
                    <span>Quyền truy cập khóa học trọn đời</span>
                  </Space>
                  <Space style={{ color: 'var(--text-color)', opacity: 0.8, fontSize: 13 }}>
                    <BookOutlined style={{ color: 'var(--primary-color)' }} />
                    <span>Bài giảng chi tiết chất lượng cao</span>
                  </Space>
                  {(!user || user.id !== course.instructor?.id) && (
                    <Button
                      type="text"
                      danger
                      icon={<FlagFilled />}
                      style={{
                        marginTop: 12,
                        padding: 0,
                        height: 'auto',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                      onClick={() => {
                        if (!user) {
                          message.info('Vui lòng đăng nhập để báo cáo khóa học.');
                          navigate('/login');
                          return;
                        }
                        setReportModalOpen(true);
                      }}
                    >
                      Báo cáo khóa học vi phạm
                    </Button>
                  )}
                </div>
              </Card>
            </Col>
          </Row>
        </div>
      </Content>

      <Footer />

      <CourseReportModal
        open={reportModalOpen}
        courseId={course.id}
        onClose={() => setReportModalOpen(false)}
      />

      <CoursePreviewModal lesson={previewLesson} onClose={() => setPreviewLesson(null)} />

      <CoursePaymentModal
        open={paymentOpen}
        price={course.price || 0}
        activeOrderId={activeOrderId}
        loading={paymentLoading}
        onCancel={() => setPaymentOpen(false)}
        onConfirmPayment={() => void handleConfirmPayment()}
      />
    </Layout>
  );
};

export default CourseDetail;
