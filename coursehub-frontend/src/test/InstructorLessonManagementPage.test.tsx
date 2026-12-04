import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InstructorLessonManagementPage from '../pages/InstructorLessonManagementPage';
import { curriculumService } from '../services/curriculumService';
import { quizService } from '../services/quizService';

vi.mock('../services/curriculumService', () => ({
  curriculumService: {
    getChapters: vi.fn(),
    getLessons: vi.fn(),
    createLesson: vi.fn(),
    updateLesson: vi.fn(),
    deleteLesson: vi.fn(),
    updateLessonResource: vi.fn(),
  },
}));

vi.mock('../services/quizService', () => ({
  quizService: {
    getInstructorConfig: vi.fn(),
    getInstructorQuestions: vi.fn(),
    saveInstructorConfig: vi.fn(),
    addQuestion: vi.fn(),
    updateQuestion: vi.fn(),
    deleteQuestion: vi.fn(),
  },
}));

describe('InstructorLessonManagementPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(curriculumService.getChapters).mockResolvedValue({
      success: true,
      data: [{ id: 'chap-1', title: 'Chapter One', orderIndex: 1 }],
      message: '',
      timestamp: '',
    });
    vi.mocked(curriculumService.getLessons).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'les-text',
          title: 'Reading Lesson',
          orderIndex: 1,
          lessonType: 'TEXT',
          isPreview: false,
          textContent: '',
        },
        {
          id: 'les-quiz',
          title: 'Final Quiz',
          orderIndex: 2,
          lessonType: 'QUIZ',
          isPreview: false,
        },
      ],
      message: '',
      timestamp: '',
    });
  });

  it('loads lessons, opens resource editor and validates required reading content', async () => {
    render(
      <MemoryRouter initialEntries={['/instructor/courses/c-1/chapters/chap-1/lessons']}>
        <Routes>
          <Route
            path="/instructor/courses/:courseId/chapters/:chapterId/lessons"
            element={<InstructorLessonManagementPage />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Bài 1: Reading Lesson')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Thiết lập Nội dung/i }));
    expect(await screen.findByText(/Thiết lập tài nguyên bài học: Reading Lesson/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Lưu nội dung/i }));
    expect(await screen.findByText('Trường này là bắt buộc')).toBeInTheDocument();
    expect(curriculumService.updateLessonResource).not.toHaveBeenCalled();
  });

  it('opens Quiz Builder and loads instructor quiz config and questions', async () => {
    vi.mocked(quizService.getInstructorConfig).mockResolvedValue({
      success: true,
      data: {
        timeLimitMinutes: 20,
        passingScore: 75,
        maxAttempts: 2,
        shuffleQuestions: false,
        shuffleAnswers: false,
      },
      message: '',
      timestamp: '',
    });
    vi.mocked(quizService.getInstructorQuestions).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'q-1',
          content: 'Sample question',
          questionType: 'SINGLE_CHOICE',
          points: 1,
          orderIndex: 1,
          answers: [],
        },
      ],
      message: '',
      timestamp: '',
    });

    render(
      <MemoryRouter initialEntries={['/instructor/courses/c-1/chapters/chap-1/lessons']}>
        <Routes>
          <Route
            path="/instructor/courses/:courseId/chapters/:chapterId/lessons"
            element={<InstructorLessonManagementPage />}
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Bài 2: Final Quiz')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Quiz Builder/i }));

    await waitFor(() => {
      expect(quizService.getInstructorConfig).toHaveBeenCalledWith('c-1', 'les-quiz');
      expect(quizService.getInstructorQuestions).toHaveBeenCalledWith('c-1', 'les-quiz');
    });

    expect(await screen.findByText('Sample question')).toBeInTheDocument();
  });
});

