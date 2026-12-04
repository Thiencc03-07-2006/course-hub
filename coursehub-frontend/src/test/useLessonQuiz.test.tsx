import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLessonQuiz } from '../hooks/useLessonQuiz';
import { courseService } from '../services/courseService';
import { quizService } from '../services/quizService';

vi.mock('../services/courseService', () => ({
  courseService: {
    getQuizAttempts: vi.fn(),
  },
}));

vi.mock('../services/quizService', () => ({
  quizService: {
    getConfig: vi.fn(),
    startAttempt: vi.fn(),
    getQuestions: vi.fn(),
    submitAttempt: vi.fn(),
  },
}));

describe('useLessonQuiz', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-04T10:00:00.000Z'));
    vi.clearAllMocks();
    vi.mocked(courseService.getQuizAttempts).mockResolvedValue({
      success: true,
      data: [],
      message: '',
      timestamp: '',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts down and auto-submits once with the latest selected answers when time expires', async () => {
    vi.mocked(quizService.getConfig).mockResolvedValue({
      success: true,
      data: {
        timeLimitMinutes: 1,
        passingScore: 70,
        maxAttempts: 3,
        shuffleQuestions: false,
        shuffleAnswers: false,
      },
      message: '',
      timestamp: '',
    });

    // Started 58 seconds ago -> 2 seconds left
    vi.mocked(quizService.startAttempt).mockResolvedValue({
      success: true,
      data: {
        id: 'attempt-1',
        enrollmentId: 'enroll-1',
        lessonId: 'lesson-1',
        passed: false,
        status: 'IN_PROGRESS',
        startedAt: new Date('2026-12-04T09:59:02.000Z').toISOString(),
      },
      message: '',
      timestamp: '',
    });

    vi.mocked(quizService.getQuestions).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'q-1',
          content: '2 + 2 = ?',
          questionType: 'SINGLE_CHOICE',
          points: 1,
          orderIndex: 1,
          answers: [{ id: 'a-1', content: '4', isCorrect: true }],
        },
      ],
      message: '',
      timestamp: '',
    });

    vi.mocked(quizService.submitAttempt).mockResolvedValue({
      success: true,
      data: {
        id: 'attempt-1',
        enrollmentId: 'enroll-1',
        lessonId: 'lesson-1',
        score: 100,
        passed: true,
        status: 'PASSED',
        startedAt: new Date('2026-12-04T09:59:02.000Z').toISOString(),
      },
      message: '',
      timestamp: '',
    });

    const onQuizSubmitted = vi.fn();

    const { result } = renderHook(
      ({ lessonId }: { lessonId: string }) =>
        useLessonQuiz({
          courseId: 'course-1',
          lessonId,
          isQuizLesson: true,
          onQuizSubmitted,
        }),
      { initialProps: { lessonId: 'lesson-1' } },
    );

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.handleStartQuiz();
    });

    expect(result.current.quizTimeLeft).toBe(2);

    // Select answer after quiz starts (verifies latestAnswersRef avoids stale closure)
    act(() => {
      result.current.handleSelectQuizAnswer('q-1', 'a-1', false);
    });

    // Tick 2 seconds -> triggers auto-submit at 0
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(result.current.quizTimeLeft).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(quizService.submitAttempt).toHaveBeenCalledTimes(1);
    expect(quizService.submitAttempt).toHaveBeenCalledWith('lesson-1', 'attempt-1', {
      'q-1': ['a-1'],
    });
    expect(onQuizSubmitted).toHaveBeenCalledTimes(1);
    expect(result.current.quizResult?.status).toBe('PASSED');
  });

  it('resets quiz state when lessonId changes', async () => {
    vi.mocked(quizService.getConfig).mockResolvedValue({
      success: true,
      data: {
        timeLimitMinutes: 5,
        passingScore: 80,
        maxAttempts: 2,
        shuffleQuestions: false,
        shuffleAnswers: false,
      },
      message: '',
      timestamp: '',
    });
    vi.mocked(quizService.startAttempt).mockResolvedValue({
      success: true,
      data: {
        id: 'attempt-2',
        enrollmentId: 'enroll-1',
        lessonId: 'lesson-1',
        passed: false,
        status: 'IN_PROGRESS',
        startedAt: new Date('2026-12-04T10:00:00.000Z').toISOString(),
      },
      message: '',
      timestamp: '',
    });
    vi.mocked(quizService.getQuestions).mockResolvedValue({
      success: true,
      data: [],
      message: '',
      timestamp: '',
    });

    const { result, rerender } = renderHook(
      ({ lessonId }: { lessonId: string }) =>
        useLessonQuiz({
          courseId: 'course-1',
          lessonId,
          isQuizLesson: true,
        }),
      { initialProps: { lessonId: 'lesson-1' } },
    );

    await act(async () => {
      await result.current.handleStartQuiz();
    });

    expect(result.current.quizAttempt?.id).toBe('attempt-2');

    await act(async () => {
      rerender({ lessonId: 'lesson-2' });
      await Promise.resolve();
    });

    expect(result.current.quizAttempt).toBeNull();
    expect(result.current.quizResult).toBeNull();
    expect(result.current.quizSelectedAnswers).toEqual({});
    expect(courseService.getQuizAttempts).toHaveBeenCalledWith('lesson-2');
  });
});

