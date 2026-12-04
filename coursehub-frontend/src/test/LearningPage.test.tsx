import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LearningPage from '../pages/LearningPage';
import { useAuth } from '../context/AuthContext';
import { commentService } from '../services/commentService';
import { enrollmentService } from '../services/enrollmentService';
import { noteService } from '../services/noteService';

vi.mock('../context/AuthContext', () => ({
  useAuth: vi.fn(),
}));

vi.mock('../services/enrollmentService', () => ({
  enrollmentService: {
    getLearningCourseContent: vi.fn(),
    updateProgress: vi.fn(),
  },
}));

vi.mock('../services/noteService', () => ({
  noteService: {
    getNotesByCourse: vi.fn(),
    createNote: vi.fn(),
    updateNote: vi.fn(),
    deleteNote: vi.fn(),
  },
}));

vi.mock('../services/commentService', () => ({
  commentService: {
    getComments: vi.fn(),
    addComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
  },
}));

describe('LearningPage', () => {
  const baseCourse = {
    id: 'course-1',
    title: 'React Production Course',
    slug: 'react-production',
    shortDescription: 'Learn React',
    price: 0,
    level: 'BEGINNER',
    averageRating: 5,
    totalReviews: 1,
    totalStudents: 10,
    instructor: { id: 'inst-1', fullName: 'Instructor A' },
    category: { id: 1, name: 'Web', slug: 'web' },
  };

  const initialChapters = [
    {
      id: 'chap-1',
      title: 'Getting Started',
      orderIndex: 1,
      lessons: [
        {
          id: 'les-1',
          title: 'Intro Text Lesson',
          orderIndex: 1,
          lessonType: 'TEXT',
          isPreview: true,
          textContent: '<p>Hello Lesson 1</p>',
          isCompleted: false,
        },
        {
          id: 'les-2',
          title: 'Second Text Lesson',
          orderIndex: 2,
          lessonType: 'TEXT',
          isPreview: false,
          textContent: '<p>Hello Lesson 2</p>',
          isCompleted: false,
        },
      ],
    },
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: {
        id: 'stu-1',
        email: 'stu@test.com',
        fullName: 'Student One',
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
    vi.mocked(noteService.getNotesByCourse).mockResolvedValue({
      success: true,
      data: [],
      message: '',
      timestamp: '',
    });
    vi.mocked(commentService.getComments).mockResolvedValue({
      success: true,
      data: [],
      message: '',
      timestamp: '',
    });
  });

  it('loads course, switches lessons, and updates progress on mark complete', async () => {
    vi.mocked(enrollmentService.getLearningCourseContent)
      .mockResolvedValueOnce({
        success: true,
        data: { course: baseCourse, chapters: initialChapters },
        message: '',
        timestamp: '',
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          course: baseCourse,
          chapters: [
            {
              ...initialChapters[0],
              lessons: [
                { ...initialChapters[0].lessons[0], isCompleted: true },
                initialChapters[0].lessons[1],
              ],
            },
          ],
        },
        message: '',
        timestamp: '',
      });

    vi.mocked(enrollmentService.updateProgress).mockResolvedValue({
      success: true,
      data: undefined,
      message: '',
      timestamp: '',
    });

    render(
      <MemoryRouter initialEntries={['/learning/course/course-1']}>
        <Routes>
          <Route path="/learning/course/:courseId" element={<LearningPage />} />
          <Route path="/courses" element={<div>Catalog Fallback</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Hello Lesson 1')).toBeInTheDocument();

    // Mark first lesson complete
    fireEvent.click(screen.getByRole('button', { name: /Hoàn thành bài học/i }));
    await waitFor(() => {
      expect(enrollmentService.updateProgress).toHaveBeenCalledWith('course-1', 'les-1');
    });

    // Switch to second lesson via Next button
    fireEvent.click(screen.getByRole('button', { name: /Bài tiếp theo/i }));
    expect(await screen.findByText('Hello Lesson 2')).toBeInTheDocument();
  });

  it('navigates back to /courses when loading learning content fails', async () => {
    vi.mocked(enrollmentService.getLearningCourseContent).mockRejectedValue({
      response: { data: { message: 'Access denied' } },
    });

    render(
      <MemoryRouter initialEntries={['/learning/course/course-999']}>
        <Routes>
          <Route path="/learning/course/:courseId" element={<LearningPage />} />
          <Route path="/courses" element={<div>Catalog Fallback</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Catalog Fallback')).toBeInTheDocument();
  });
});

