import { useCallback, useEffect, useRef, useState } from 'react';
import { message } from 'antd';
import { courseService } from '../services/courseService';
import { quizService } from '../services/quizService';
import type { QuizAttempt, QuizConfig, QuizQuestion } from '../types/learning.types';

interface UseLessonQuizParams {
  courseId?: string;
  lessonId?: string;
  isQuizLesson: boolean;
  onQuizSubmitted?: () => Promise<void> | void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

export const useLessonQuiz = ({
  courseId,
  lessonId,
  isQuizLesson,
  onQuizSubmitted,
}: UseLessonQuizParams) => {
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizConfig, setQuizConfig] = useState<QuizConfig | null>(null);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizAttempt, setQuizAttempt] = useState<QuizAttempt | null>(null);
  const [quizSelectedAnswers, setQuizSelectedAnswers] = useState<Record<string, string[]>>({});
  const [quizResult, setQuizResult] = useState<QuizAttempt | null>(null);
  const [quizTimeLeft, setQuizTimeLeft] = useState<number | null>(null);
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>([]);

  const selectedAnswersRef = useRef<Record<string, string[]>>({});
  const autoSubmittedAttemptIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedAnswersRef.current = quizSelectedAnswers;
  }, [quizSelectedAnswers]);

  const fetchQuizAttempts = useCallback(async (targetLessonId: string) => {
    try {
      const res = await courseService.getQuizAttempts(targetLessonId);
      setQuizAttempts(res.data || []);
    } catch {
      setQuizAttempts([]);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    setQuizAttempt(null);
    setQuizResult(null);
    setQuizTimeLeft(null);
    setQuizSelectedAnswers({});
    setQuizQuestions([]);
    setQuizConfig(null);
    autoSubmittedAttemptIdRef.current = null;

    if (!lessonId || !isQuizLesson) {
      setQuizAttempts([]);
      return;
    }

    const loadAttempts = async () => {
      try {
        const res = await courseService.getQuizAttempts(lessonId);
        if (!cancelled) {
          setQuizAttempts(res.data || []);
        }
      } catch {
        if (!cancelled) {
          setQuizAttempts([]);
        }
      }
    };

    loadAttempts();

    return () => {
      cancelled = true;
    };
  }, [lessonId, isQuizLesson]);

  const handleStartQuiz = useCallback(async () => {
    if (!lessonId) return;
    try {
      setQuizLoading(true);
      setQuizResult(null);
      setQuizSelectedAnswers({});
      autoSubmittedAttemptIdRef.current = null;

      const configRes = await quizService.getConfig(lessonId);
      if (configRes?.success && configRes.data) setQuizConfig(configRes.data);

      const attemptRes = await quizService.startAttempt(lessonId);
      if (attemptRes?.success && attemptRes.data) {
        const attemptData = attemptRes.data;
        setQuizAttempt(attemptData);

        const questionsRes = await quizService.getQuestions(lessonId);
        if (questionsRes?.success) setQuizQuestions(questionsRes.data || []);

        if (configRes?.data?.timeLimitMinutes) {
          const startTime = new Date(attemptData.startedAt).getTime();
          const limitMs = configRes.data.timeLimitMinutes * 60 * 1000;
          const elapsed = Date.now() - startTime;
          setQuizTimeLeft(Math.max(0, Math.floor((limitMs - elapsed) / 1000)));
        } else {
          setQuizTimeLeft(null);
        }

        if (attemptData.status === 'PASSED' || attemptData.status === 'FAILED') {
          setQuizResult(attemptData);
        }
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể bắt đầu bài trắc nghiệm.'));
    } finally {
      setQuizLoading(false);
    }
  }, [lessonId]);

  const handleSelectQuizAnswer = useCallback(
    (questionId: string, answerId: string, isMultiple: boolean) => {
      setQuizSelectedAnswers((prev) => {
        const selections = prev[questionId] || [];
        if (isMultiple) {
          return {
            ...prev,
            [questionId]: selections.includes(answerId)
              ? selections.filter((id) => id !== answerId)
              : [...selections, answerId],
          };
        }
        return { ...prev, [questionId]: [answerId] };
      });
    },
    [],
  );

  const handleSubmitQuiz = useCallback(async () => {
    if (!quizAttempt || !courseId || !lessonId) return;
    try {
      setQuizLoading(true);
      const res = await quizService.submitAttempt(
        lessonId,
        quizAttempt.id,
        selectedAnswersRef.current,
      );
      if (res?.success && res.data) {
        setQuizResult(res.data);
        fetchQuizAttempts(lessonId);
        message.success('Đã nộp bài trắc nghiệm thành công!');
        await onQuizSubmitted?.();
        const questionsRes = await quizService.getQuestions(lessonId);
        if (questionsRes?.success) setQuizQuestions(questionsRes.data || []);
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể nộp bài trắc nghiệm.'));
    } finally {
      setQuizLoading(false);
    }
  }, [quizAttempt, courseId, lessonId, fetchQuizAttempts, onQuizSubmitted]);

  useEffect(() => {
    if (quizTimeLeft === null || quizResult || !quizAttempt) return;
    if (quizTimeLeft <= 0) {
      if (autoSubmittedAttemptIdRef.current !== quizAttempt.id) {
        autoSubmittedAttemptIdRef.current = quizAttempt.id;
        message.warning('Hết thời gian làm bài! Tự động nộp bài...');
        void handleSubmitQuiz();
      }
      return;
    }
    const timer = setTimeout(() => setQuizTimeLeft((prev) => (prev !== null ? prev - 1 : null)), 1000);
    return () => clearTimeout(timer);
  }, [quizTimeLeft, quizResult, quizAttempt, handleSubmitQuiz]);

  return {
    quizLoading,
    quizConfig,
    quizQuestions,
    quizAttempt,
    quizSelectedAnswers,
    quizResult,
    quizTimeLeft,
    quizAttempts,
    handleStartQuiz,
    handleSelectQuizAnswer,
    handleSubmitQuiz,
  };
};

