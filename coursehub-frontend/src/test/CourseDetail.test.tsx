import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CourseDetail from '../pages/CourseDetail';
import { useAuth } from '../context/AuthContext';
import { courseService } from '../services/courseService';
import { enrollmentService } from '../services/enrollmentService';
import { favoriteService } from '../services/favoriteService';
import { orderService } from '../services/orderService';
import { reviewService } from '../services/reviewService';
import { wishlistService } from '../services/wishlistService';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../components/common/Layout/Header', () => ({
  Header: () => <div data-testid="mock-header" />,
}));

vi.mock('../components/common/Layout/Footer', () => ({
  Footer: () => <div data-testid="mock-footer" />,
}));

vi.mock('../services/courseService', () => ({
  courseService: {
    getCourseBySlug: vi.fn(),
  },
}));

vi.mock('../services/enrollmentService', () => ({
  enrollmentService: {
    checkEnrollment: vi.fn(),
    getEnrollmentDetails: vi.fn(),
    enrollCourse: vi.fn(),
  },
}));

vi.mock('../services/wishlistService', () => ({
  wishlistService: {
    checkWishlist: vi.fn(),
    addToWishlist: vi.fn(),
    removeFromWishlist: vi.fn(),
  },
}));

vi.mock('../services/favoriteService', () => ({
  favoriteService: {
    checkFavorite: vi.fn(),
    addFavorite: vi.fn(),
    removeFavorite: vi.fn(),
  },
}));

vi.mock('../services/orderService', () => ({
  orderService: {
    checkout: vi.fn(),
    completeOrder: vi.fn(),
  },
}));

vi.mock('../services/reviewService', () => ({
  reviewService: {
    getRatingSummary: vi.fn(),
    getCourseReviews: vi.fn(),
  },
}));

describe('CourseDetail', () => {
  const sampleCourse = {
    id: 'course-1',
    title: 'Java Spring Boot Mastery',
    slug: 'java-spring-boot',
    shortDescription: 'Build REST APIs',
    description: 'Detailed description',
    price: 500000,
    level: 'INTERMEDIATE',
    averageRating: 4.8,
    totalReviews: 2,
    totalStudents: 15,
    totalLessons: 1,
    instructor: { id: 'inst-1', fullName: 'Teacher One', headline: 'Senior Dev' },
    category: { id: 1, name: 'Backend', slug: 'backend' },
    chapters: [
      {
        id: 'chap-1',
        title: 'Chapter 1',
        orderIndex: 1,
        lessons: [
          {
            id: 'les-1',
            title: 'Free Preview Lesson',
            orderIndex: 1,
            lessonType: 'TEXT',
            isPreview: true,
            textContent: '<p>Preview content here</p>',
          },
        ],
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'stu-1',
        email: 'stu@test.com',
        fullName: 'Student',
        roles: ['ROLE_STUDENT'],
      },
      loading: false,
      login: vi.fn(),
      register: vi.fn(),
      verifyOtp: vi.fn(),
      loginWithGoogle: vi.fn(),
      loginWithMockOAuth: vi.fn(),
      logout: vi.fn(),
      updateProfile: vi.fn(),
      refreshProfile: vi.fn(),
    });
    vi.mocked(courseService.getCourseBySlug).mockResolvedValue({
      success: true,
      data: sampleCourse,
      message: '',
      timestamp: '',
    });
    vi.mocked(enrollmentService.checkEnrollment).mockResolvedValue({
      success: true,
      data: false,
      message: '',
      timestamp: '',
    });
    vi.mocked(wishlistService.checkWishlist).mockResolvedValue({
      success: true,
      data: false,
      message: '',
      timestamp: '',
    });
    vi.mocked(favoriteService.checkFavorite).mockResolvedValue({
      success: true,
      data: false,
      message: '',
      timestamp: '',
    });
    vi.mocked(reviewService.getRatingSummary).mockResolvedValue({
      success: true,
      data: { averageRating: 4.8, totalReviews: 2, distribution: { '5': 2 } },
      message: '',
      timestamp: '',
    });
    vi.mocked(reviewService.getCourseReviews).mockResolvedValue({
      success: true,
      data: {
        content: [],
        page: 0,
        size: 5,
        totalElements: 0,
        totalPages: 0,
        first: true,
        last: true,
      },
      message: '',
      timestamp: '',
    });
  });

  it('loads course details, triggers checkout and enforces mock payment guard when disabled', async () => {
    vi.mocked(orderService.checkout).mockResolvedValue({
      success: true,
      data: {
        id: 'order-123',
        totalAmount: 500000,
        discountAmount: 0,
        finalAmount: 500000,
        paymentStatus: 'PENDING',
        createdAt: '2026-12-04T00:00:00Z',
      },
      message: '',
      timestamp: '',
    });

    render(
      <MemoryRouter initialEntries={['/courses/java-spring-boot']}>
        <Routes>
          <Route path="/courses/:slug" element={<CourseDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Java Spring Boot Mastery')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Đăng ký học ngay/i }));

    await waitFor(() => {
      expect(orderService.checkout).toHaveBeenCalledWith('course-1');
    });

    expect(await screen.findByText(/order-123/i)).toBeInTheDocument();
    expect(orderService.completeOrder).not.toHaveBeenCalled();
  });

  it('opens preview modal when clicking a free preview lesson', async () => {
    render(
      <MemoryRouter initialEntries={['/courses/java-spring-boot']}>
        <Routes>
          <Route path="/courses/:slug" element={<CourseDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Java Spring Boot Mastery')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Đề cương chi tiết/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Học thử/i }));

    expect(await screen.findByText('Preview content here')).toBeInTheDocument();
  });
});

