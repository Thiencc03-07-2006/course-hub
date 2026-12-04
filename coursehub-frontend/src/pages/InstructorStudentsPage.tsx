import React, { useEffect, useState } from 'react';
import { Card, Input, Progress, Select, Space, Table, Tag, Typography, message } from 'antd';
import { TeamOutlined, SearchOutlined } from '@ant-design/icons';
import { courseService } from '../services/courseService';
import { Avatar } from '../components/common/UI/Avatar';
import { formatDate } from '../utils/formatters';

const { Title, Text } = Typography;

interface InstructorStudentItem {
  enrollmentId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentAvatarUrl?: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  enrollmentDate: string;
  progressPercent: number;
  status: string;
}

export const InstructorStudentsPage: React.FC = () => {
  const [students, setStudents] = useState<InstructorStudentItem[]>([]);
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | undefined>(undefined);
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  const loadCourses = async () => {
    try {
      const res = await courseService.getInstructorCourses(0, 100);
      setCourses(res.data?.content || []);
    } catch {
      // Optional course filter list
    }
  };

  const loadStudents = async (p = 0, cId = selectedCourseId, kw = keyword) => {
    setLoading(true);
    try {
      const res = await courseService.getInstructorStudents({
        courseId: cId || undefined,
        keyword: kw.trim() || undefined,
        page: p,
        size: 15,
      });
      setStudents(res.data?.content || []);
      setTotal(res.data?.totalElements || 0);
      setPage(p);
    } catch {
      message.error('Không thể tải danh sách học viên');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCourses();
    loadStudents(0);
  }, []);

  const columns = [
    {
      title: 'Học viên',
      key: 'student',
      render: (_: unknown, row: InstructorStudentItem) => (
        <Space>
          <Avatar src={row.studentAvatarUrl} size="small" />
          <div>
            <div style={{ fontWeight: 600 }}>{row.studentName}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>{row.studentEmail}</Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Khóa học',
      dataIndex: 'courseTitle',
      key: 'courseTitle',
      render: (title: string) => <Text strong>{title}</Text>,
    },
    {
      title: 'Tiến độ học tập',
      dataIndex: 'progressPercent',
      key: 'progressPercent',
      width: 200,
      render: (val: number) => (
        <Progress
          percent={Math.round(Number(val || 0))}
          size="small"
          status={Number(val) >= 100 ? 'success' : 'active'}
        />
      ),
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (st: string) => (
        <Tag color={st === 'COMPLETED' ? 'success' : 'processing'}>
          {st === 'COMPLETED' ? 'Hoàn thành' : 'Đang học'}
        </Tag>
      ),
    },
    {
      title: 'Ngày tham gia',
      dataIndex: 'enrollmentDate',
      key: 'enrollmentDate',
      render: (date: string) => formatDate(date),
    },
  ];

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <TeamOutlined style={{ color: '#2563EB' }} /> Học viên của tôi
        </Title>
        <Text type="secondary">Theo dõi số lượng học viên và tiến độ hoàn thành từng khóa học</Text>
      </div>

      <Card style={{ marginBottom: 16, borderRadius: 12 }}>
        <Space wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Space wrap>
            <Input
              placeholder="Tìm tên, email học viên hoặc khóa học..."
              prefix={<SearchOutlined />}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onPressEnter={() => loadStudents(0, selectedCourseId, keyword)}
              style={{ width: 280 }}
              allowClear
            />
            <Select
              placeholder="Lọc theo khóa học"
              allowClear
              value={selectedCourseId}
              onChange={(val) => {
                setSelectedCourseId(val);
                loadStudents(0, val, keyword);
              }}
              style={{ width: 260 }}
              options={courses.map((c) => ({ label: c.title, value: c.id }))}
            />
          </Space>
          <Text type="secondary">Tổng: <strong>{total}</strong> lượt ghi danh</Text>
        </Space>
      </Card>

      <Card styles={{ body: { padding: 0 } }} style={{ borderRadius: 12, overflow: 'hidden' }}>
        <Table
          rowKey="enrollmentId"
          columns={columns}
          dataSource={students}
          loading={loading}
          scroll={{ x: 'max-content' }}
          pagination={{
            current: page + 1,
            pageSize: 15,
            total,
            onChange: (nextPage) => loadStudents(nextPage - 1),
          }}
        />
      </Card>
    </div>
  );
};

export default InstructorStudentsPage;

