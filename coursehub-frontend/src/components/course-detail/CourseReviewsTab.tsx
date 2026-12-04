import React, { useCallback, useEffect, useState } from 'react';
import {
  Avatar,
  Col,
  Form,
  Input,
  List,
  message,
  Modal,
  Pagination,
  Progress,
  Rate,
  Row,
  Select,
  Space,
  Spin,
  Tooltip,
} from 'antd';
import { DeleteOutlined, EditOutlined, FlagFilled, StarFilled, UserOutlined } from '@ant-design/icons';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../common/UI/Button';
import { reviewService, type RatingSummary, type Review } from '../../services/reviewService';
import { reportService } from '../../services/reportService';
import { ReportContentModal } from '../learning/ReportContentModal';

interface CourseReviewsTabProps {
  courseId: string;
  isEnrolled: boolean;
  progressPercent: number;
  onReviewSubmit: () => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

export const CourseReviewsTab: React.FC<CourseReviewsTabProps> = ({
  courseId,
  isEnrolled,
  progressPercent,
  onReviewSubmit,
}) => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<RatingSummary | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [page, setPage] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [commentError, setCommentError] = useState('');

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportingReview, setReportingReview] = useState<Review | null>(null);
  const [reportReason, setReportReason] = useState('Spam');
  const [reportDescription, setReportDescription] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportDescriptionError, setReportDescriptionError] = useState('');

  const fetchSummary = useCallback(async () => {
    try {
      const res = await reviewService.getRatingSummary(courseId);
      if (res?.success) {
        setSummary(res.data ?? null);
      }
    } catch {
      console.warn('Failed to load rating summary');
    }
  }, [courseId]);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reviewService.getCourseReviews(courseId, page, 5, sort);
      if (res?.success && res.data) {
        setReviews(res.data.content);
        setTotalElements(res.data.totalElements);
      }
    } catch {
      message.error('Không thể tải danh sách đánh giá.');
    } finally {
      setLoading(false);
    }
  }, [courseId, page, sort]);

  useEffect(() => {
    let cancelled = false;
    const loadSummary = async () => {
      try {
        const res = await reviewService.getRatingSummary(courseId);
        if (!cancelled && res?.success) {
          setSummary(res.data ?? null);
        }
      } catch {
        console.warn('Failed to load rating summary');
      }
    };
    loadSummary();
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  useEffect(() => {
    let cancelled = false;
    const loadReviews = async () => {
      setLoading(true);
      try {
        const res = await reviewService.getCourseReviews(courseId, page, 5, sort);
        if (!cancelled && res?.success && res.data) {
          setReviews(res.data.content);
          setTotalElements(res.data.totalElements);
        }
      } catch {
        if (!cancelled) {
          message.error('Không thể tải danh sách đánh giá.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    loadReviews();
    return () => {
      cancelled = true;
    };
  }, [courseId, page, sort]);

  const handleSubmit = async () => {
    if (!comment || !comment.trim()) {
      setCommentError('Nội dung đánh giá không được để trống');
      return;
    }
    if (comment.trim().length < 5 || comment.trim().length > 1000) {
      setCommentError('Nội dung đánh giá phải từ 5 đến 1000 ký tự');
      return;
    }
    setCommentError('');
    setSubmitting(true);
    try {
      if (editingReviewId) {
        await reviewService.updateReview(editingReviewId, rating, comment);
        message.success('Cập nhật đánh giá thành công.');
      } else {
        await reviewService.createOrUpdateReview(courseId, rating, comment);
        message.success('Đánh giá khóa học thành công.');
      }
      setModalOpen(false);
      setComment('');
      setRating(5);
      setEditingReviewId(null);
      await Promise.all([fetchSummary(), fetchReviews()]);
      onReviewSubmit();
    } catch (err) {
      message.error(getErrorMessage(err, 'Gửi đánh giá thất bại.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (review: Review) => {
    setEditingReviewId(review.id);
    setRating(review.rating);
    setComment(review.comment);
    setCommentError('');
    setModalOpen(true);
  };

  const handleDelete = (reviewId: string) => {
    Modal.confirm({
      title: 'Xác nhận xóa',
      content: 'Bạn có chắc chắn muốn xóa đánh giá này không?',
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await reviewService.deleteReview(reviewId);
          message.success('Xóa đánh giá thành công.');
          await Promise.all([fetchSummary(), fetchReviews()]);
          onReviewSubmit();
        } catch {
          message.error('Xóa đánh giá thất bại.');
        }
      },
    });
  };

  const openAddModal = () => {
    const myReview = reviews.find((r) => user && r.studentId === user.id);
    if (myReview) {
      setEditingReviewId(myReview.id);
      setRating(myReview.rating);
      setComment(myReview.comment);
    } else {
      setEditingReviewId(null);
      setRating(5);
      setComment('');
    }
    setCommentError('');
    setModalOpen(true);
  };

  const handleOpenReportModal = (review: Review) => {
    setReportingReview(review);
    setReportReason('Spam');
    setReportDescription('');
    setReportDescriptionError('');
    setReportModalOpen(true);
  };

  const handleReportSubmit = async () => {
    if (!reportingReview) return;
    if (reportReason === 'Khác' && reportDescription.trim().length === 0) {
      setReportDescriptionError('Lý do báo cáo không được để trống');
      return;
    }
    setReportDescriptionError('');
    setSubmittingReport(true);
    try {
      await reportService.reportReview(reportingReview.id, reportReason, reportDescription);
      message.success('Báo cáo đánh giá vi phạm thành công. Báo cáo của bạn đang chờ xử lý.');
      setReportModalOpen(false);
    } catch (err) {
      message.error(getErrorMessage(err, 'Gửi báo cáo thất bại.'));
    } finally {
      setSubmittingReport(false);
    }
  };

  const totalDist = summary ? Object.values(summary.distribution).reduce((a, b) => a + b, 0) : 0;

  return (
    <div style={{ color: 'var(--text-color)', padding: '8px 0' }}>
      <Row gutter={[32, 24]} align="middle" style={{ marginBottom: 32 }}>
        <Col xs={24} md={8} style={{ textAlign: 'center', borderRight: '1px solid #E2E8F0' }}>
          <div style={{ fontSize: 64, fontWeight: 'bold', color: 'var(--text-color)', lineHeight: 1 }}>
            {summary?.averageRating?.toFixed(1) || '0.0'}
          </div>
          <Rate
            disabled
            allowHalf
            value={summary?.averageRating || 0}
            style={{ margin: '12px 0 8px', color: '#fadb14' }}
          />
          <div style={{ color: 'var(--text-color)', opacity: 0.7 }}>
            {summary?.totalReviews || 0} đánh giá
          </div>
        </Col>
        <Col xs={24} md={16}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = summary ? summary.distribution[String(stars)] || 0 : 0;
              const percent = totalDist > 0 ? (count / totalDist) * 100 : 0;
              return (
                <div key={stars} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ width: 50, display: 'flex', alignItems: 'center', gap: 4 }}>
                    {stars} <StarFilled style={{ color: '#fadb14', fontSize: 13 }} />
                  </span>
                  <Progress
                    percent={percent}
                    showInfo={false}
                    strokeColor="var(--primary-color)"
                    trailColor="#E2E8F0"
                    style={{ flex: 1, margin: 0 }}
                  />
                  <span style={{ width: 40, textAlign: 'right', fontSize: 13, opacity: 0.8 }}>
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </Col>
      </Row>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '1px solid #E2E8F0',
          paddingBottom: 16,
          marginBottom: 24,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontWeight: 600 }}>Sắp xếp theo:</span>
          <Select
            value={sort}
            onChange={(val) => {
              setSort(val);
              setPage(0);
            }}
            style={{ width: 180 }}
          >
            <Select.Option value="newest">Mới nhất</Select.Option>
            <Select.Option value="oldest">Cũ nhất</Select.Option>
            <Select.Option value="highest">Đánh giá cao nhất</Select.Option>
            <Select.Option value="lowest">Đánh giá thấp nhất</Select.Option>
          </Select>
        </div>
        {isEnrolled && (
          <Tooltip
            title={
              progressPercent >= 30
                ? 'Chia sẻ cảm nhận của bạn về khóa học'
                : `Bạn cần hoàn thành tối thiểu 30% khóa học để đánh giá (hiện tại: ${Math.round(progressPercent)}%)`
            }
          >
            <span>
              <Button type="primary" onClick={openAddModal} disabled={progressPercent < 30}>
                Viết đánh giá
              </Button>
            </span>
          </Tooltip>
        )}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <Spin description="Đang tải đánh giá..." />
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', opacity: 0.6 }}>
          Chưa có đánh giá nào cho khóa học này.
        </div>
      ) : (
        <List
          dataSource={reviews}
          renderItem={(item) => (
            <div style={{ padding: '16px 0', borderBottom: '1px solid #F1F5F9', display: 'flex', gap: 16 }}>
              <Avatar src={item.studentAvatar} icon={<UserOutlined />} size={48} />
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{item.studentName}</div>
                    <Space size="middle" style={{ marginTop: 4 }}>
                      <Rate disabled value={item.rating} style={{ fontSize: 12, color: '#fadb14' }} />
                      <span style={{ fontSize: 12, opacity: 0.6 }}>
                        {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                        {item.isEdited && (
                          <span style={{ marginLeft: 8, fontStyle: 'italic' }}>(đã chỉnh sửa)</span>
                        )}
                      </span>
                    </Space>
                  </div>
                  {user && item.studentId === user.id ? (
                    <Space>
                      <Button type="text" size="small" icon={<EditOutlined />} onClick={() => handleEdit(item)}>
                        Sửa
                      </Button>
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        onClick={() => handleDelete(item.id)}
                      >
                        Xóa
                      </Button>
                    </Space>
                  ) : (
                    user && (
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<FlagFilled />}
                        onClick={() => handleOpenReportModal(item)}
                      >
                        Báo cáo
                      </Button>
                    )
                  )}
                </div>
                <div style={{ marginTop: 12, lineHeight: 1.6, fontSize: 14 }}>{item.comment}</div>
              </div>
            </div>
          )}
        />
      )}

      {totalElements > 5 && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
          <Pagination
            current={page + 1}
            pageSize={5}
            total={totalElements}
            onChange={(p) => setPage(p - 1)}
            showSizeChanger={false}
          />
        </div>
      )}

      <Modal
        title={editingReviewId ? 'Chỉnh sửa đánh giá' : 'Viết đánh giá khóa học'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSubmit()}
        okText="Gửi đánh giá"
        cancelText="Hủy"
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form layout="vertical" style={{ marginTop: 16 }} noValidate>
          <Form.Item label="Đánh giá của bạn" required>
            <Rate value={rating} onChange={setRating} style={{ color: '#fadb14' }} />
          </Form.Item>
          <Form.Item label="Nội dung nhận xét" required>
            <Input.TextArea
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ cảm nghĩ của bạn về giảng viên và khóa học..."
              maxLength={1000}
            />
            {commentError && (
              <div style={{ color: '#ff4d4f', marginTop: '4px', fontSize: '14px' }}>
                {commentError}
              </div>
            )}
            <div style={{ textAlign: 'right', fontSize: 12, opacity: 0.6, marginTop: 4 }}>
              {comment.length}/1000 ký tự
            </div>
          </Form.Item>
        </Form>
      </Modal>

      <ReportContentModal
        title="Báo cáo đánh giá vi phạm"
        open={reportModalOpen}
        reason={reportReason}
        description={reportDescription}
        descriptionError={reportDescriptionError}
        submitting={submittingReport}
        placeholder="Mô tả cụ thể về hành vi vi phạm..."
        onReasonChange={setReportReason}
        onDescriptionChange={setReportDescription}
        onCancel={() => setReportModalOpen(false)}
        onSubmit={() => void handleReportSubmit()}
      />
    </div>
  );
};

