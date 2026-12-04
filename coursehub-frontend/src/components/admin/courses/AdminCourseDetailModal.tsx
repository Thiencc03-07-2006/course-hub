import React from 'react';
import {
  Avatar,
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  List,
  Modal,
  Rate,
  Row,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import {
  BookOutlined,
  CheckCircleFilled,
  CheckOutlined,
  CloseOutlined,
  FileTextOutlined,
  LockOutlined,
  QuestionCircleOutlined,
  UnlockOutlined,
  UserOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons';
import type {
  AdminCourseDetail,
  AdminCourseLessonDetail,
  AdminCourseReviewItem,
} from '../../../types/admin.types';
import type { QuizAnswerOption, QuizQuestion } from '../../../types/learning.types';

const { Title, Text } = Typography;
const { TabPane } = Tabs;
const { Panel } = Collapse;

interface AdminCourseDetailModalProps {
  open: boolean;
  loading: boolean;
  course: AdminCourseDetail | null;
  onClose: () => void;
  onOpenReviewNote: (courseId: string, type: 'APPROVE' | 'REJECT') => void;
  onOpenBlockModal: (courseId: string) => void;
  onUnblockCourse: (courseId: string) => void;
}

export const AdminCourseDetailModal: React.FC<AdminCourseDetailModalProps> = ({
  open,
  loading,
  course,
  onClose,
  onOpenReviewNote,
  onOpenBlockModal,
  onUnblockCourse,
}) => {
  const footer =
    course?.status === 'PENDING'
      ? [
          <Button key="close" onClick={onClose}>
            Đóng
          </Button>,
          <Button
            key="reject"
            type="primary"
            danger
            icon={<CloseOutlined />}
            onClick={() => onOpenReviewNote(course.id, 'REJECT')}
          >
            Từ chối duyệt
          </Button>,
          <Button
            key="approve"
            type="primary"
            style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
            icon={<CheckOutlined />}
            onClick={() => onOpenReviewNote(course.id, 'APPROVE')}
          >
            Duyệt xuất bản
          </Button>,
        ]
      : course?.status === 'ACTIVE'
        ? [
            <Button key="close" onClick={onClose}>
              Đóng
            </Button>,
            <Button
              key="block"
              type="primary"
              danger
              icon={<LockOutlined />}
              onClick={() => onOpenBlockModal(course.id)}
            >
              Chặn khóa học
            </Button>,
          ]
        : course?.status === 'BLOCKED' || course?.status === 'BLOCKED_EDITED'
          ? [
              <Button key="close" onClick={onClose}>
                Đóng
              </Button>,
              <Button
                key="unblock"
                type="primary"
                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                icon={<UnlockOutlined />}
                onClick={() => onUnblockCourse(course.id)}
              >
                Bỏ chặn khóa học
              </Button>,
            ]
          : [
              <Button key="close" onClick={onClose}>
                Đóng
              </Button>,
            ];

  return (
    <Modal
      title={
        <Space>
          <BookOutlined style={{ color: '#1890ff' }} />
          <span>Chi tiết khóa học: {course?.title}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={950}
      footer={footer}
      loading={loading}
    >
      {course && (
        <Tabs defaultActiveKey="info" style={{ marginTop: '12px' }}>
          <TabPane tab="Thông tin cơ bản" key="info">
            <Row gutter={[24, 24]}>
              <Col span={24}>
                {course.thumbnailUrl && (
                  <img
                    src={course.thumbnailUrl}
                    alt="banner"
                    style={{
                      width: '100%',
                      maxHeight: '300px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      marginBottom: '16px',
                    }}
                  />
                )}
              </Col>
              <Col span={24}>
                <Descriptions bordered column={2}>
                  <Descriptions.Item label="Tên khóa học" span={2}>
                    <Text strong>{course.title}</Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Mô tả ngắn" span={2}>
                    {course.shortDescription}
                  </Descriptions.Item>
                  <Descriptions.Item label="Mô tả chi tiết" span={2}>
                    <div
                      style={{
                        maxHeight: '150px',
                        overflowY: 'auto',
                        background: '#f5f5f5',
                        padding: '12px',
                        borderRadius: '4px',
                        whiteSpace: 'pre-wrap',
                      }}
                    >
                      {course.description}
                    </div>
                  </Descriptions.Item>
                  <Descriptions.Item label="Giảng viên">
                    {course.instructor?.fullName} ({course.instructor?.email})
                  </Descriptions.Item>
                  <Descriptions.Item label="Danh mục">{course.category?.name}</Descriptions.Item>
                  <Descriptions.Item label="Cấp độ">{course.level}</Descriptions.Item>
                  <Descriptions.Item label="Ngôn ngữ">{course.language}</Descriptions.Item>
                  <Descriptions.Item label="Giá">
                    <Text type="danger" strong>
                      {course.price === 0
                        ? 'Miễn phí'
                        : new Intl.NumberFormat('vi-VN', {
                            style: 'currency',
                            currency: 'VND',
                          }).format(course.price)}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label="Trạng thái">
                    <Tag
                      color={
                        course.status === 'ACTIVE'
                          ? 'success'
                          : course.status === 'BLOCKED'
                            ? 'red'
                            : course.status === 'BLOCKED_EDITED'
                              ? 'orange'
                              : course.status === 'PENDING'
                                ? 'warning'
                                : 'error'
                      }
                    >
                      {course.status}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="Ngày tạo">
                    {new Date(course.createdAt).toLocaleString('vi-VN')}
                  </Descriptions.Item>
                  <Descriptions.Item label="Đăng ký">
                    {course.enrollmentCount} học viên
                  </Descriptions.Item>
                </Descriptions>
              </Col>

              {(course.status === 'BLOCKED' || course.status === 'BLOCKED_EDITED') && (
                <Col span={24}>
                  <Card
                    title={<span style={{ color: '#cf1322' }}>Thông tin chặn khóa học</span>}
                    size="small"
                    headStyle={{ backgroundColor: '#fff1f0', borderColor: '#ffa39e' }}
                    style={{ borderColor: '#ffa39e', backgroundColor: '#fff2f0' }}
                  >
                    <Descriptions column={1}>
                      <Descriptions.Item label="Lý do chặn">
                        <Text strong style={{ color: '#cf1322' }}>
                          {course.blockedReason}
                        </Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Người thực hiện">
                        {course.blockedBy && typeof course.blockedBy === 'object'
                          ? course.blockedBy.fullName || 'Không xác định'
                          : course.blockedBy || 'Không xác định'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Thời gian chặn">
                        {course.blockedAt
                          ? new Date(course.blockedAt).toLocaleString('vi-VN')
                          : ''}
                      </Descriptions.Item>
                    </Descriptions>
                  </Card>
                </Col>
              )}

              {course.status === 'REJECTED' && (
                <Col span={24}>
                  <Card
                    title={<span style={{ color: '#cf1322' }}>Thông tin từ chối duyệt</span>}
                    size="small"
                    headStyle={{ backgroundColor: '#fff1f0', borderColor: '#ffa39e' }}
                    style={{ borderColor: '#ffa39e', backgroundColor: '#fff2f0' }}
                  >
                    <Descriptions column={1}>
                      <Descriptions.Item label="Lý do từ chối">
                        <Text strong style={{ color: '#cf1322' }}>
                          {course.rejectReason}
                        </Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="Người thực hiện">
                        {course.rejectedBy}
                      </Descriptions.Item>
                      <Descriptions.Item label="Thời gian xử lý">
                        {course.rejectedAt
                          ? new Date(course.rejectedAt).toLocaleString('vi-VN')
                          : ''}
                      </Descriptions.Item>
                    </Descriptions>
                  </Card>
                </Col>
              )}
            </Row>
          </TabPane>

          <TabPane tab="Nội dung khóa học" key="curriculum">
            {course.chapters && course.chapters.length > 0 ? (
              <Collapse defaultActiveKey={[course.chapters[0].id]}>
                {course.chapters.map((chapter) => (
                  <Panel header={<Text strong>{chapter.title}</Text>} key={chapter.id}>
                    <List
                      dataSource={chapter.lessons}
                      renderItem={(lesson: AdminCourseLessonDetail) => (
                        <List.Item>
                          <div style={{ width: '100%' }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <Space>
                                {lesson.lessonType === 'VIDEO' && (
                                  <VideoCameraOutlined style={{ color: '#1890ff' }} />
                                )}
                                {lesson.lessonType === 'PDF' && (
                                  <FileTextOutlined style={{ color: '#52c41a' }} />
                                )}
                                {lesson.lessonType === 'TEXT' && (
                                  <FileTextOutlined style={{ color: '#fa8c16' }} />
                                )}
                                {lesson.lessonType === 'QUIZ' && (
                                  <QuestionCircleOutlined style={{ color: '#eb2f96' }} />
                                )}
                                <Text strong>{lesson.title}</Text>
                                {lesson.isPreview && <Tag color="green">Preview</Tag>}
                                <Tag>{lesson.lessonType}</Tag>
                              </Space>
                              {lesson.durationSeconds ? (
                                <Text type="secondary">
                                  {Math.floor(lesson.durationSeconds / 60)} phút{' '}
                                  {lesson.durationSeconds % 60} giây
                                </Text>
                              ) : null}
                            </div>

                            {lesson.textContent && (
                              <div
                                style={{
                                  marginTop: '8px',
                                  padding: '8px',
                                  background: '#fafafa',
                                  borderRadius: '4px',
                                  fontSize: '13px',
                                }}
                              >
                                <Text type="secondary">{lesson.textContent}</Text>
                              </div>
                            )}

                            {lesson.resourceUrl && (
                              <div style={{ marginTop: '8px' }}>
                                <Text type="secondary">Đường dẫn tài liệu/video: </Text>
                                <a
                                  href={lesson.resourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {lesson.resourceUrl}
                                </a>
                              </div>
                            )}
                          </div>
                        </List.Item>
                      )}
                    />
                  </Panel>
                ))}
              </Collapse>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center' }}>Khóa học chưa có nội dung.</div>
            )}
          </TabPane>

          <TabPane tab="Trắc nghiệm (Quiz)" key="quizzes">
            {course.chapters &&
            course.chapters.some((ch) => ch.lessons.some((l) => l.lessonType === 'QUIZ')) ? (
              <div>
                {course.chapters.map((chapter) => {
                  const quizLessons = chapter.lessons.filter((l) => l.lessonType === 'QUIZ');
                  if (quizLessons.length === 0) return null;
                  return (
                    <div key={chapter.id} style={{ marginBottom: '24px' }}>
                      <Title
                        level={5}
                        style={{
                          color: '#002140',
                          borderBottom: '1px solid #f0f0f0',
                          paddingBottom: '8px',
                        }}
                      >
                        Chương: {chapter.title}
                      </Title>
                      {quizLessons.map((quiz) => (
                        <Card
                          title={`Bài tập: ${quiz.title}`}
                          key={quiz.id}
                          style={{ marginBottom: '16px' }}
                          size="small"
                        >
                          {quiz.questions && quiz.questions.length > 0 ? (
                            <List
                              dataSource={quiz.questions}
                              renderItem={(q: QuizQuestion, idx) => (
                                <div
                                  style={{
                                    marginBottom: '16px',
                                    paddingBottom: '16px',
                                    borderBottom:
                                      idx < quiz.questions!.length - 1
                                        ? '1px dashed #f0f0f0'
                                        : 'none',
                                  }}
                                >
                                  <div style={{ marginBottom: '8px' }}>
                                    <Text strong>
                                      {q.orderIndex}. {q.content}
                                    </Text>
                                    <Tag style={{ marginLeft: '8px' }}>{q.questionType}</Tag>
                                    <Tag color="cyan">{q.points} điểm</Tag>
                                  </div>
                                  <List
                                    grid={{ gutter: 16, column: 2 }}
                                    dataSource={q.answers}
                                    renderItem={(ans: QuizAnswerOption) => (
                                      <List.Item>
                                        <Card
                                          size="small"
                                          style={{
                                            borderColor: ans.isCorrect ? '#52c41a' : '#f0f0f0',
                                            backgroundColor: ans.isCorrect ? '#f6ffed' : '#ffffff',
                                          }}
                                        >
                                          <Space>
                                            {ans.isCorrect ? (
                                              <CheckCircleFilled style={{ color: '#52c41a' }} />
                                            ) : null}
                                            <Text>{ans.content}</Text>
                                          </Space>
                                        </Card>
                                      </List.Item>
                                    )}
                                  />
                                  {q.explanation && (
                                    <div
                                      style={{
                                        marginTop: '8px',
                                        padding: '8px',
                                        backgroundColor: '#e6f7ff',
                                        borderRadius: '4px',
                                        fontSize: '13px',
                                      }}
                                    >
                                      <Text type="secondary">
                                        <span style={{ fontWeight: 'bold' }}>Giải thích: </span>
                                        {q.explanation}
                                      </Text>
                                    </div>
                                  )}
                                </div>
                              )}
                            />
                          ) : (
                            <div style={{ textAlign: 'center', padding: '12px' }}>
                              Không có câu hỏi trắc nghiệm nào trong bài học này.
                            </div>
                          )}
                        </Card>
                      ))}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '24px', textAlign: 'center' }}>
                Khóa học này không chứa bài trắc nghiệm nào.
              </div>
            )}
          </TabPane>

          <TabPane tab="Đánh giá" key="reviews">
            {course.reviews && course.reviews.length > 0 ? (
              <List
                itemLayout="horizontal"
                dataSource={course.reviews}
                renderItem={(rev: AdminCourseReviewItem) => (
                  <List.Item>
                    <List.Item.Meta
                      avatar={
                        <Avatar src={rev.studentAvatar || undefined} icon={<UserOutlined />} />
                      }
                      title={
                        <Space>
                          <Text strong>{rev.studentName}</Text>
                          <Rate disabled defaultValue={rev.rating} style={{ fontSize: '12px' }} />
                          <Text type="secondary" style={{ fontSize: '12px' }}>
                            {new Date(rev.createdAt).toLocaleString('vi-VN')}
                          </Text>
                        </Space>
                      }
                      description={rev.comment}
                    />
                  </List.Item>
                )}
              />
            ) : (
              <div style={{ padding: '24px', textAlign: 'center' }}>
                Khóa học chưa có đánh giá nào.
              </div>
            )}
          </TabPane>
        </Tabs>
      )}
    </Modal>
  );
};

