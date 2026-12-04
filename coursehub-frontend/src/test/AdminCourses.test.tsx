import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AdminCourses from '../pages/AdminCourses';
import { adminService } from '../services/adminService';
import { courseService } from '../services/courseService';

vi.mock('../services/adminService', () => ({
  adminService: {
    getCoursesForReview: vi.fn(),
    getCourseDetail: vi.fn(),
    blockCourse: vi.fn(),
    unblockCourse: vi.fn(),
    softDeleteCourse: vi.fn(),
  },
}));

vi.mock('../services/courseService', () => ({
  courseService: {
    approveCourse: vi.fn(),
    rejectCourse: vi.fn(),
  },
}));

describe('AdminCourses', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(adminService.getCoursesForReview).mockResolvedValue({
      success: true,
      data: {
        content: [
          {
            id: 'c-pending',
            title: 'Pending Course',
            instructor: 'Inst A',
            status: 'PENDING',
            createdAt: '2026-12-01T00:00:00Z',
            enrollmentCount: 0,
            rating: 0,
          },
          {
            id: 'c-active',
            title: 'Active Course',
            instructor: 'Inst B',
            status: 'ACTIVE',
            createdAt: '2026-12-02T00:00:00Z',
            enrollmentCount: 12,
            rating: 4.5,
          },
        ],
        page: 0,
        size: 10,
        totalElements: 2,
        totalPages: 1,
        first: true,
        last: true,
      },
      message: '',
      timestamp: '',
    });
  });

  it('loads courses, filters by keyword, and approves a pending course', async () => {
    vi.mocked(courseService.approveCourse).mockResolvedValue({
      success: true,
      data: undefined,
      message: '',
      timestamp: '',
    });

    render(<AdminCourses />);

    expect(await screen.findByText('Pending Course')).toBeInTheDocument();
    expect(screen.getByText('Active Course')).toBeInTheDocument();

    // Filter by keyword
    fireEvent.change(screen.getByPlaceholderText('Tìm theo tên/mô tả...'), {
      target: { value: 'Pending' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Tìm kiếm/i }));

    await waitFor(() => {
      expect(adminService.getCoursesForReview).toHaveBeenLastCalledWith(
        expect.objectContaining({ keyword: 'Pending' }),
      );
    });

    // Approve pending course
    fireEvent.click(screen.getByRole('button', { name: /Duyệt/i }));
    expect(await screen.findByText('Ghi chú Duyệt khóa học')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Gửi kết quả/i }));

    await waitFor(() => {
      expect(courseService.approveCourse).toHaveBeenCalledWith(
        'c-pending',
        'Nội dung đạt yêu cầu.',
      );
    });
  });

  it('validates block reason before calling blockCourse', async () => {
    vi.mocked(adminService.blockCourse).mockResolvedValue({
      success: true,
      data: undefined,
      message: '',
      timestamp: '',
    });

    render(<AdminCourses />);
    expect(await screen.findByText('Active Course')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Chặn/i }));
    expect(await screen.findByText('Lý do chặn khóa học')).toBeInTheDocument();

    // Submit empty reason -> shows validation error
    fireEvent.click(screen.getByRole('button', { name: /Chặn khóa học/i }));
    expect(await screen.findByText('Lý do chặn không được để trống')).toBeInTheDocument();
    expect(adminService.blockCourse).not.toHaveBeenCalled();

    // Enter reason -> calls blockCourse
    fireEvent.change(screen.getByPlaceholderText(/Khóa học chứa nội dung vi phạm/i), {
      target: { value: 'Copyright violation' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Chặn khóa học/i }));

    await waitFor(() => {
      expect(adminService.blockCourse).toHaveBeenCalledWith('c-active', 'Copyright violation');
    });
  });
});

