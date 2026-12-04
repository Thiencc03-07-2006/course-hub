import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Input,
  message,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EyeOutlined,
  LockOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarFilled,
  UnlockOutlined,
} from '@ant-design/icons';
import { AdminCourseActionModals } from '../components/admin/courses/AdminCourseActionModals';
import { AdminCourseDetailModal } from '../components/admin/courses/AdminCourseDetailModal';
import { adminService } from '../services/adminService';
import { courseService } from '../services/courseService';
import type { AdminCourseDetail, AdminCourseSummary } from '../types/admin.types';

const { Title, Text } = Typography;
const { Option } = Select;

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

const AdminCourses: React.FC = () => {
  const [courses, setCourses] = useState<AdminCourseSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchStatus, setSearchStatus] = useState<string | undefined>(undefined);
  const [searchInstructor, setSearchInstructor] = useState('');
  const [searchCategory, setSearchCategory] = useState('');

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<AdminCourseDetail | null>(null);

  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [blockTargetId, setBlockTargetId] = useState<string | null>(null);
  const [submittingBlock, setSubmittingBlock] = useState(false);
  const [blockReasonError, setBlockReasonError] = useState('');

  const [noteOpen, setNoteOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [actionType, setActionType] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [actionCourseId, setActionCourseId] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [reasonModalTitle, setReasonModalTitle] = useState('');
  const [reasonModalContent, setReasonModalContent] = useState('');

  const showReason = (title: string, content: string) => {
    setReasonModalTitle(title);
    setReasonModalContent(content || 'Không có lý do chi tiết.');
    setReasonModalOpen(true);
  };

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminService.getCoursesForReview({
        page,
        size: pageSize,
        keyword: searchKeyword || undefined,
        status: searchStatus || undefined,
        instructor: searchInstructor || undefined,
        category: searchCategory || undefined,
      });
      if (res?.success && res?.data) {
        setCourses(res.data.content);
        setTotal(res.data.totalElements);
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể tải danh sách khóa học.'));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchKeyword, searchStatus, searchInstructor, searchCategory]);

  useEffect(() => {
    void fetchCourses();
  }, [page, pageSize]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSearchStatus(undefined);
    setSearchInstructor('');
    setSearchCategory('');
    setPage(0);
  };

  const handleViewDetails = async (courseId: string) => {
    setDetailLoading(true);
    setDetailOpen(true);
    try {
      const res = await adminService.getCourseDetail(courseId);
      if (res?.success && res?.data) {
        setSelectedCourse(res.data);
      }
    } catch {
      message.error('Không thể tải chi tiết khóa học.');
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenBlockModal = (courseId: string) => {
    setBlockTargetId(courseId);
    setBlockReason('');
    setBlockReasonError('');
    setBlockOpen(true);
  };

  const handleBlockCourse = async () => {
    if (!blockTargetId || !blockReason.trim()) {
      setBlockReasonError('Lý do chặn không được để trống');
      return;
    }
    setBlockReasonError('');
    setSubmittingBlock(true);
    try {
      await adminService.blockCourse(blockTargetId, blockReason);
      message.success('Chặn khóa học thành công.');
      setBlockOpen(false);
      await fetchCourses();
      if (selectedCourse && selectedCourse.id === blockTargetId) {
        await handleViewDetails(blockTargetId);
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Chặn khóa học thất bại.'));
    } finally {
      setSubmittingBlock(false);
    }
  };

  const handleUnblockCourse = (courseId: string) => {
    Modal.confirm({
      title: 'Xác nhận bỏ chặn khóa học',
      content:
        'Bạn có chắc chắn muốn bỏ chặn khóa học này? Khóa học sẽ trở về trạng thái hiển thị công khai.',
      okText: 'Bỏ chặn',
      cancelText: 'Hủy',
      okType: 'primary',
      onOk: async () => {
        try {
          await adminService.unblockCourse(courseId);
          message.success('Bỏ chặn khóa học thành công.');
          await fetchCourses();
          if (selectedCourse && selectedCourse.id === courseId) {
            await handleViewDetails(courseId);
          }
        } catch (err) {
          message.error(getErrorMessage(err, 'Bỏ chặn khóa học thất bại.'));
        }
      },
    });
  };

  const handleOpenReviewNote = (courseId: string, type: 'APPROVE' | 'REJECT') => {
    setActionCourseId(courseId);
    setActionType(type);
    setReviewNote(type === 'APPROVE' ? 'Nội dung đạt yêu cầu.' : 'Nội dung chưa đạt yêu cầu.');
    setNoteOpen(true);
  };

  const submitReview = async () => {
    if (!actionCourseId || !actionType) return;
    setSubmittingReview(true);
    try {
      if (actionType === 'APPROVE') {
        await courseService.approveCourse(actionCourseId, reviewNote);
      } else {
        await courseService.rejectCourse(actionCourseId, reviewNote);
      }
      message.success(
        actionType === 'APPROVE'
          ? 'Đã duyệt khóa học thành công!'
          : 'Đã từ chối duyệt khóa học!',
      );
      setNoteOpen(false);
      setDetailOpen(false);
      await fetchCourses();
    } catch (err) {
      message.error(getErrorMessage(err, 'Xét duyệt thất bại.'));
    } finally {
      setSubmittingReview(false);
    }
  };

  const columns = [
    {
      title: 'Thumbnail',
      dataIndex: 'thumbnail',
      key: 'thumbnail',
      render: (url: string) => (
        <img
          src={url || 'https://via.placeholder.com/120x80?text=No+Image'}
          alt="thumbnail"
          style={{
            width: '80px',
            height: '50px',
            objectFit: 'cover',
            borderRadius: '4px',
            border: '1px solid #e8e8e8',
          }}
        />
      ),
    },
    {
      title: 'Tên khóa học',
      dataIndex: 'title',
      key: 'title',
      render: (text: string) => (
        <Text strong style={{ color: '#002140' }}>
          {text}
        </Text>
      ),
    },
    {
      title: 'Giảng viên',
      dataIndex: 'instructor',
      key: 'instructor',
      render: (instructor: string) => <Text>{instructor}</Text>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        let color = 'blue';
        let label = status;
        if (status === 'ACTIVE') color = 'success';
        if (status === 'BLOCKED') color = 'red';
        if (status === 'BLOCKED_EDITED') {
          color = 'orange';
          label = 'BLOCKED_EDITED';
        }
        if (status === 'PENDING') color = 'warning';
        if (status === 'REJECTED') color = 'error';
        return (
          <Space direction="vertical" size={2}>
            <Tag color={color} style={{ fontWeight: 'bold' }}>
              {label}
            </Tag>
            {status === 'BLOCKED_EDITED' && (
              <Tag color="purple" style={{ fontSize: '10px' }}>
                Đã cập nhật - Đợi xét duyệt
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Ngày tạo',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (dateStr: string) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
      },
    },
    {
      title: 'Đăng ký',
      dataIndex: 'enrollmentCount',
      key: 'enrollmentCount',
      align: 'center' as const,
      render: (count: number) => <Text>{count || 0}</Text>,
    },
    {
      title: 'Rating',
      dataIndex: 'rating',
      key: 'rating',
      render: (rating: number) => (
        <Space size={4}>
          <StarFilled style={{ color: '#fadb14' }} />
          <Text>{rating ? Number(rating).toFixed(1) : '0.0'}</Text>
        </Space>
      ),
    },
    {
      title: 'Hành động',
      key: 'action',
      render: (_: unknown, record: AdminCourseSummary) => (
        <Space size="middle">
          <Button
            type="primary"
            icon={<EyeOutlined />}
            onClick={() => void handleViewDetails(record.id)}
            style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
          >
            Chi tiết
          </Button>

          {record.status === 'PENDING' && (
            <>
              <Button
                type="primary"
                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                icon={<CheckOutlined />}
                onClick={() => handleOpenReviewNote(record.id, 'APPROVE')}
              >
                Duyệt
              </Button>
              <Button
                type="primary"
                danger
                icon={<CloseOutlined />}
                onClick={() => handleOpenReviewNote(record.id, 'REJECT')}
              >
                Từ chối
              </Button>
            </>
          )}

          {record.status === 'ACTIVE' && (
            <Button
              type="primary"
              danger
              icon={<LockOutlined />}
              onClick={() => handleOpenBlockModal(record.id)}
            >
              Chặn
            </Button>
          )}

          {record.status === 'REJECTED' && (
            <Button
              type="default"
              icon={<EyeOutlined />}
              onClick={() =>
                showReason('Lý do từ chối duyệt khóa học', record.rejectReason || '')
              }
            >
              Xem lý do từ chối
            </Button>
          )}

          {(record.status === 'BLOCKED' || record.status === 'BLOCKED_EDITED') && (
            <>
              <Button
                type="default"
                icon={<EyeOutlined />}
                onClick={() => showReason('Lý do chặn khóa học', record.blockedReason || '')}
              >
                Xem lý do bị chặn
              </Button>
              <Button
                type="primary"
                style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
                icon={<UnlockOutlined />}
                onClick={() => handleUnblockCourse(record.id)}
              >
                Bỏ chặn
              </Button>
            </>
          )}

          <Popconfirm
            title="Xóa mềm khóa học này?"
            description="Khóa học sẽ bị ẩn khỏi hệ thống công khai."
            onConfirm={async () => {
              try {
                await adminService.softDeleteCourse(record.id);
                message.success('Đã xóa khóa học.');
                await fetchCourses();
              } catch (err) {
                message.error(getErrorMessage(err, 'Không thể xóa khóa học.'));
              }
            }}
            okText="Xóa"
            cancelText="Hủy"
          >
            <Button danger icon={<DeleteOutlined />}>
              Xóa
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: '24px', background: '#f0f2f5', minHeight: '100vh' }}>
      <Card bordered={false} style={{ marginBottom: '24px', borderRadius: '8px' }}>
        <Title level={3} style={{ marginBottom: '24px', color: '#002140' }}>
          Quản Lý Khóa Học
        </Title>
        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <Input
              placeholder="Tìm theo tên/mô tả..."
              prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onPressEnter={() => void fetchCourses()}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Select
              placeholder="Chọn trạng thái"
              style={{ width: '100%' }}
              value={searchStatus}
              onChange={setSearchStatus}
              allowClear
            >
              <Option value="ACTIVE">ACTIVE (Công khai)</Option>
              <Option value="BLOCKED">BLOCKED (Bị chặn)</Option>
              <Option value="BLOCKED_EDITED">BLOCKED_EDITED (Đã sửa chờ duyệt)</Option>
              <Option value="PENDING">PENDING (Chờ duyệt)</Option>
              <Option value="REJECTED">REJECTED (Bị từ chối)</Option>
              <Option value="DRAFT">DRAFT (Bản nháp)</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Input
              placeholder="Tìm theo giảng viên..."
              value={searchInstructor}
              onChange={(e) => setSearchInstructor(e.target.value)}
              onPressEnter={() => void fetchCourses()}
            />
          </Col>
          <Col xs={24} sm={12} md={6}>
            <Input
              placeholder="Tìm theo danh mục..."
              value={searchCategory}
              onChange={(e) => setSearchCategory(e.target.value)}
              onPressEnter={() => void fetchCourses()}
            />
          </Col>
          <Col xs={24} style={{ textAlign: 'right' }}>
            <Space>
              <Button icon={<ReloadOutlined />} onClick={handleResetFilters}>
                Làm mới
              </Button>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => void fetchCourses()}
                style={{ backgroundColor: '#1890ff', borderColor: '#1890ff' }}
              >
                Tìm kiếm
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Table
        dataSource={courses}
        columns={columns}
        rowKey="id"
        loading={loading}
        scroll={{ x: 'max-content' }}
        pagination={{
          current: page + 1,
          pageSize,
          total,
          onChange: (p, size) => {
            setPage(p - 1);
            setPageSize(size);
          },
        }}
        style={{
          overflow: 'hidden',
          background: '#FFFFFF',
          borderRadius: 8,
          border: '1px solid #E5E7EB',
          boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
        }}
      />

      <AdminCourseDetailModal
        open={detailOpen}
        loading={detailLoading}
        course={selectedCourse}
        onClose={() => setDetailOpen(false)}
        onOpenReviewNote={handleOpenReviewNote}
        onOpenBlockModal={handleOpenBlockModal}
        onUnblockCourse={handleUnblockCourse}
      />

      <AdminCourseActionModals
        blockOpen={blockOpen}
        blockReason={blockReason}
        blockReasonError={blockReasonError}
        submittingBlock={submittingBlock}
        onBlockReasonChange={setBlockReason}
        onBlockCancel={() => setBlockOpen(false)}
        onBlockSubmit={() => void handleBlockCourse()}
        noteOpen={noteOpen}
        actionType={actionType}
        reviewNote={reviewNote}
        submittingReview={submittingReview}
        onReviewNoteChange={setReviewNote}
        onNoteCancel={() => setNoteOpen(false)}
        onNoteSubmit={() => void submitReview()}
        reasonModalOpen={reasonModalOpen}
        reasonModalTitle={reasonModalTitle}
        reasonModalContent={reasonModalContent}
        onReasonCancel={() => setReasonModalOpen(false)}
      />
    </div>
  );
};

export default AdminCourses;
