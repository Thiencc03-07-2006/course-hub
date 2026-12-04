import React, { useCallback, useEffect, useState } from 'react';
import { Checkbox, Form, List, message, Modal as AntdModal, Radio, Space, Tabs, Tag, Typography } from 'antd';
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  QuestionCircleOutlined,
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import { Card } from '../../common/UI/Card';
import { Button } from '../../common/UI/Button';
import { Input } from '../../common/UI/Input';
import { Select } from '../../common/UI/Select';
import { courseService } from '../../../services/courseService';
import { quizService } from '../../../services/quizService';
import type { LessonItem } from '../../../types/course.types';
import type { QuizConfig, QuizQuestion } from '../../../types/learning.types';

const { Title, Text } = Typography;
const { Option } = Select;

interface AnswerDraft {
  content: string;
  isCorrect: boolean;
}

interface QuestionFormValues {
  content: string;
  questionType: string;
  points?: number;
  explanation?: string;
}

interface QuizConfigErrors {
  timeLimitMinutes?: string;
  passingScore?: string;
  maxAttempts?: string;
}

interface QuizBuilderModalProps {
  open: boolean;
  courseId?: string;
  lesson: LessonItem | null;
  onClose: () => void;
}

const DEFAULT_QUIZ_CONFIG: QuizConfig = {
  timeLimitMinutes: 30,
  passingScore: 70,
  maxAttempts: 3,
  shuffleQuestions: false,
  shuffleAnswers: false,
};

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

export const QuizBuilderModal: React.FC<QuizBuilderModalProps> = ({
  open,
  courseId,
  lesson,
  onClose,
}) => {
  const [quizConfig, setQuizConfig] = useState<QuizConfig>(DEFAULT_QUIZ_CONFIG);
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [questionForm] = Form.useForm<QuestionFormValues>();
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
  const [answers, setAnswers] = useState<AnswerDraft[]>([]);
  const [configErrors, setConfigErrors] = useState<QuizConfigErrors>({});

  const fetchQuizData = useCallback(
    async (lessonId: string) => {
      if (!courseId) return;
      try {
        const configRes = await quizService.getInstructorConfig(courseId, lessonId);
        if (configRes?.success && configRes.data) {
          setQuizConfig(configRes.data);
        } else {
          setQuizConfig(DEFAULT_QUIZ_CONFIG);
        }
        const questionsRes = await quizService.getInstructorQuestions(courseId, lessonId);
        if (questionsRes?.success) {
          setQuizQuestions(questionsRes.data || []);
        }
      } catch (err) {
        console.error(err);
        message.error('Không thể tải cấu hình và câu hỏi Quiz.');
      }
    },
    [courseId],
  );

  useEffect(() => {
    if (!open || !lesson || !courseId) return;
    let cancelled = false;

    setEditingQuestion(null);
    setAnswers([]);
    setConfigErrors({});
    questionForm.resetFields();

    const loadQuiz = async () => {
      try {
        const configRes = await quizService.getInstructorConfig(courseId, lesson.id);
        if (!cancelled) {
          if (configRes?.success && configRes.data) {
            setQuizConfig(configRes.data);
          } else {
            setQuizConfig(DEFAULT_QUIZ_CONFIG);
          }
        }
        const questionsRes = await quizService.getInstructorQuestions(courseId, lesson.id);
        if (!cancelled && questionsRes?.success) {
          setQuizQuestions(questionsRes.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          message.error('Không thể tải cấu hình và câu hỏi Quiz.');
        }
      }
    };

    loadQuiz();

    return () => {
      cancelled = true;
    };
  }, [open, lesson, courseId, questionForm]);

  const handleSaveQuizConfig = async () => {
    if (!lesson || !courseId) return;
    const errors: QuizConfigErrors = {};
    if (!quizConfig.timeLimitMinutes || quizConfig.timeLimitMinutes < 1) {
      errors.timeLimitMinutes = 'Thời gian giới hạn phải lớn hơn hoặc bằng 1';
    }
    if (!quizConfig.passingScore || quizConfig.passingScore < 1 || quizConfig.passingScore > 100) {
      errors.passingScore = 'Điểm số đạt yêu cầu phải từ 1 đến 100%';
    }
    if (!quizConfig.maxAttempts || quizConfig.maxAttempts < 1) {
      errors.maxAttempts = 'Số lần thi tối đa phải lớn hơn hoặc bằng 1';
    }
    if (Object.keys(errors).length > 0) {
      setConfigErrors(errors);
      return;
    }
    setConfigErrors({});
    try {
      await quizService.saveInstructorConfig(courseId, lesson.id, quizConfig);
      message.success('Đã lưu cấu hình Quiz thành công!');
      await fetchQuizData(lesson.id);
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể lưu cấu hình Quiz.'));
    }
  };

  const handleAddAnswer = () => {
    setAnswers((prev) => [...prev, { content: '', isCorrect: false }]);
  };

  const handleRemoveAnswer = (index: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next.splice(index, 1);
      return next;
    });
  };

  const handleAnswerChange = (index: number, field: keyof AnswerDraft, val: string | boolean) => {
    setAnswers((prev) => {
      const next = prev.map((a) => ({ ...a }));
      if (field === 'isCorrect') {
        const qType = questionForm.getFieldValue('questionType');
        if (qType === 'SINGLE_CHOICE' || qType === 'TRUE_FALSE') {
          next.forEach((a, i) => {
            a.isCorrect = i === index ? Boolean(val) : false;
          });
        } else {
          next[index].isCorrect = Boolean(val);
        }
      } else {
        next[index].content = String(val);
      }
      return next;
    });
  };

  const handleQuestionTypeChange = (type: string) => {
    if (type === 'TRUE_FALSE') {
      setAnswers([
        { content: 'Đúng', isCorrect: true },
        { content: 'Sai', isCorrect: false },
      ]);
    } else {
      setAnswers([
        { content: '', isCorrect: false },
        { content: '', isCorrect: false },
      ]);
    }
  };

  const handleSaveQuestion = async (values: QuestionFormValues) => {
    if (!lesson || !courseId) return;

    const qType = values.questionType;
    const correctCount = answers.filter((a) => a.isCorrect).length;

    if (answers.length === 0) {
      message.error('Vui lòng thêm ít nhất một đáp án.');
      return;
    }

    if (qType === 'SINGLE_CHOICE' && correctCount !== 1) {
      message.error('Câu hỏi lựa chọn duy nhất phải có chính xác 1 đáp án đúng.');
      return;
    }
    if (qType === 'TRUE_FALSE') {
      if (answers.length !== 2) {
        message.error('Câu hỏi Đúng/Sai phải có chính xác 2 đáp án.');
        return;
      }
      if (correctCount !== 1) {
        message.error('Câu hỏi Đúng/Sai phải có chính xác 1 đáp án đúng.');
        return;
      }
    }
    if (qType === 'MULTIPLE_CHOICE' && correctCount < 1) {
      message.error('Câu hỏi nhiều lựa chọn phải có ít nhất 1 đáp án đúng.');
      return;
    }

    const payload = {
      content: values.content,
      questionType: values.questionType,
      points: Number(values.points || 1),
      explanation: values.explanation,
      orderIndex: editingQuestion ? editingQuestion.orderIndex : quizQuestions.length + 1,
      answers: answers.map((a, index) => ({
        content: a.content,
        isCorrect: a.isCorrect,
        orderIndex: index + 1,
      })),
    };

    try {
      if (editingQuestion) {
        await quizService.updateQuestion(courseId, lesson.id, editingQuestion.id, payload);
        message.success('Cập nhật câu hỏi thành công!');
      } else {
        await quizService.addQuestion(courseId, lesson.id, payload);
        message.success('Thêm câu hỏi thành công!');
      }
      questionForm.resetFields();
      setEditingQuestion(null);
      setAnswers([]);
      await fetchQuizData(lesson.id);
    } catch (err) {
      message.error(getErrorMessage(err, 'Không thể lưu câu hỏi.'));
    }
  };

  const handleEditQuestionClick = (q: QuizQuestion) => {
    setEditingQuestion(q);
    questionForm.setFieldsValue({
      content: q.content,
      questionType: q.questionType,
      points: q.points,
      explanation: q.explanation,
    });
    setAnswers(
      q.answers.map((a) => ({
        content: a.content,
        isCorrect: Boolean(a.isCorrect),
      })),
    );
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!lesson || !courseId) return;
    try {
      await quizService.deleteQuestion(courseId, lesson.id, questionId);
      message.success('Đã xóa câu hỏi.');
      await fetchQuizData(lesson.id);
    } catch {
      message.error('Không thể xóa câu hỏi.');
    }
  };

  const handleMoveQuestion = async (index: number, direction: 'up' | 'down') => {
    if (!lesson || !courseId) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= quizQuestions.length) return;

    const list = [...quizQuestions];
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    try {
      await courseService.reorderQuizQuestions(
        courseId,
        lesson.id,
        list.map((q) => q.id),
      );
      message.success('Đổi vị trí câu hỏi thành công!');
      await fetchQuizData(lesson.id);
    } catch {
      message.error('Không thể lưu thứ tự sắp xếp câu hỏi.');
    }
  };

  return (
    <AntdModal
      title={`Quiz Builder: ${lesson?.title}`}
      open={open}
      onCancel={onClose}
      footer={null}
      width={900}
      style={{ top: 20 }}
    >
      <Tabs defaultActiveKey="questions">
        <Tabs.TabPane tab="Quản lý Câu hỏi" key="questions" icon={<QuestionCircleOutlined />}>
          <div style={{ display: 'flex', gap: '20px', marginTop: 16 }}>
            {/* Left Column: Question List */}
            <div style={{ width: '45%', borderRight: '1px solid var(--border-color)', paddingRight: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text strong>Danh sách Câu hỏi ({quizQuestions.length})</Text>
                <Button
                  type="primary"
                  size="small"
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setEditingQuestion(null);
                    questionForm.resetFields();
                    setAnswers([
                      { content: '', isCorrect: false },
                      { content: '', isCorrect: false },
                    ]);
                  }}
                >
                  Thêm câu hỏi
                </Button>
              </div>

              <div style={{ maxHeight: '450px', overflowY: 'auto' }}>
                {quizQuestions.length === 0 ? (
                  <Text type="secondary" style={{ display: 'block', textAlign: 'center', margin: '24px 0' }}>
                    Chưa có câu hỏi nào được tạo.
                  </Text>
                ) : (
                  <List
                    dataSource={quizQuestions}
                    renderItem={(q, index) => (
                      <div
                        style={{
                          padding: '10px',
                          background: editingQuestion?.id === q.id ? '#e6f7ff' : '#fafafa',
                          border: '1px solid #d9d9d9',
                          borderRadius: '4px',
                          marginBottom: '8px',
                          color: '#333',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <span style={{ fontWeight: 'bold' }}>
                            Câu {index + 1} ({q.points}đ):
                          </span>
                          <Space size="small">
                            <Button
                              size="small"
                              type="text"
                              icon={<ArrowUpOutlined />}
                              disabled={index === 0}
                              onClick={() => handleMoveQuestion(index, 'up')}
                            />
                            <Button
                              size="small"
                              type="text"
                              icon={<ArrowDownOutlined />}
                              disabled={index === quizQuestions.length - 1}
                              onClick={() => handleMoveQuestion(index, 'down')}
                            />
                          </Space>
                        </div>
                        <div style={{ margin: '6px 0', fontSize: '14px', wordBreak: 'break-word' }}>
                          {q.content}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                          <Tag color="purple">{q.questionType}</Tag>
                          <Space>
                            <Button size="small" icon={<EditOutlined />} onClick={() => handleEditQuestionClick(q)}>
                              Sửa
                            </Button>
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => handleDeleteQuestion(q.id)}
                            />
                          </Space>
                        </div>
                      </div>
                    )}
                  />
                )}
              </div>
            </div>

            {/* Right Column: Question Details Form */}
            <div style={{ width: '55%' }}>
              <Text strong>{editingQuestion ? 'Cập nhật câu hỏi' : 'Tạo câu hỏi mới'}</Text>
              <Form
                form={questionForm}
                layout="vertical"
                onFinish={handleSaveQuestion}
                style={{ marginTop: '12px' }}
                noValidate
              >
                <Form.Item
                  label="Nội dung câu hỏi"
                  name="content"
                  rules={[{ required: true, message: 'Trường này là bắt buộc' }]}
                >
                  <Input.TextArea rows={3} placeholder="Ví dụ: Đâu là ngôn ngữ lập trình hướng đối tượng?" />
                </Form.Item>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <Form.Item
                    label="Loại câu hỏi"
                    name="questionType"
                    style={{ flex: 1 }}
                    initialValue="SINGLE_CHOICE"
                  >
                    <Select onChange={handleQuestionTypeChange}>
                      <Option value="SINGLE_CHOICE">Single Choice (1 đáp án đúng)</Option>
                      <Option value="MULTIPLE_CHOICE">Multiple Choice (nhiều đáp án đúng)</Option>
                      <Option value="TRUE_FALSE">True / False (Đúng / Sai)</Option>
                    </Select>
                  </Form.Item>

                  <Form.Item
                    label="Điểm số"
                    name="points"
                    style={{ width: '100px' }}
                    initialValue={1}
                    rules={[
                      {
                        validator: (_, value) => {
                          if (value !== undefined && value !== null && value !== '') {
                            if (Number(value) < 0.5) {
                              return Promise.reject(new Error('Điểm tối thiểu là 0.5'));
                            }
                          }
                          return Promise.resolve();
                        },
                      },
                    ]}
                  >
                    <Input type="number" min={0.5} step={0.5} />
                  </Form.Item>
                </div>

                <Form.Item label="Giải thích đáp án" name="explanation">
                  <Input.TextArea
                    rows={2}
                    placeholder="Giải thích vì sao đáp án đó đúng khi học viên nộp bài..."
                  />
                </Form.Item>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text strong>Các phương án trả lời ({answers.length})</Text>
                    {questionForm.getFieldValue('questionType') !== 'TRUE_FALSE' && (
                      <Button type="dashed" size="small" icon={<PlusOutlined />} onClick={handleAddAnswer}>
                        Thêm đáp án
                      </Button>
                    )}
                  </div>

                  <Form.Item shouldUpdate noStyle>
                    {() => {
                      const qType = questionForm.getFieldValue('questionType');
                      return (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {answers.map((ans, idx) => (
                            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {qType === 'MULTIPLE_CHOICE' ? (
                                <Checkbox
                                  checked={ans.isCorrect}
                                  onChange={(e) => handleAnswerChange(idx, 'isCorrect', e.target.checked)}
                                />
                              ) : (
                                <Radio
                                  checked={ans.isCorrect}
                                  onChange={(e) => handleAnswerChange(idx, 'isCorrect', e.target.checked)}
                                />
                              )}
                              <Input
                                placeholder={`Đáp án ${idx + 1}`}
                                value={ans.content}
                                onChange={(e) => handleAnswerChange(idx, 'content', e.target.value)}
                                style={{ flex: 1 }}
                                disabled={qType === 'TRUE_FALSE'}
                              />
                              {qType !== 'TRUE_FALSE' && (
                                <Button
                                  type="text"
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() => handleRemoveAnswer(idx)}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    }}
                  </Form.Item>
                </div>

                <Form.Item style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 0 }}>
                  <Space>
                    {editingQuestion && (
                      <Button
                        onClick={() => {
                          setEditingQuestion(null);
                          setAnswers([]);
                          questionForm.resetFields();
                        }}
                      >
                        Hủy sửa
                      </Button>
                    )}
                    <Button type="primary" htmlType="submit" icon={<SaveOutlined />}>
                      {editingQuestion ? 'Lưu câu hỏi' : 'Tạo câu hỏi'}
                    </Button>
                  </Space>
                </Form.Item>
              </Form>
            </div>
          </div>
        </Tabs.TabPane>

        <Tabs.TabPane tab="Cấu hình bài Quiz" key="config" icon={<SettingOutlined />}>
          <div style={{ padding: '24px', maxWidth: '500px' }}>
            <div style={{ marginBottom: 16 }}>
              <Text>Thời gian giới hạn (phút):</Text>
              <Input
                type="number"
                min={1}
                value={quizConfig.timeLimitMinutes}
                onChange={(e) =>
                  setQuizConfig({ ...quizConfig, timeLimitMinutes: Number(e.target.value) })
                }
                style={{ marginTop: 8 }}
              />
              {configErrors.timeLimitMinutes && (
                <div className="input-error">{configErrors.timeLimitMinutes}</div>
              )}
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text>Điểm số đạt yêu cầu (%):</Text>
              <Input
                type="number"
                min={1}
                max={100}
                value={quizConfig.passingScore}
                onChange={(e) =>
                  setQuizConfig({ ...quizConfig, passingScore: Number(e.target.value) })
                }
                style={{ marginTop: 8 }}
              />
              {configErrors.passingScore && (
                <div className="input-error">{configErrors.passingScore}</div>
              )}
            </div>

            <div style={{ marginBottom: 16 }}>
              <Text>Số lần thi tối đa:</Text>
              <Input
                type="number"
                min={1}
                value={quizConfig.maxAttempts}
                onChange={(e) =>
                  setQuizConfig({ ...quizConfig, maxAttempts: Number(e.target.value) })
                }
                style={{ marginTop: 8 }}
              />
              {configErrors.maxAttempts && (
                <div className="input-error">{configErrors.maxAttempts}</div>
              )}
            </div>

            <div style={{ marginBottom: 16 }}>
              <Checkbox
                checked={quizConfig.shuffleQuestions}
                onChange={(e) =>
                  setQuizConfig({ ...quizConfig, shuffleQuestions: e.target.checked })
                }
                style={{ color: 'var(--text-color)' }}
              >
                Xáo trộn danh sách câu hỏi khi học viên làm bài
              </Checkbox>
            </div>

            <div style={{ marginBottom: 24 }}>
              <Checkbox
                checked={quizConfig.shuffleAnswers}
                onChange={(e) =>
                  setQuizConfig({ ...quizConfig, shuffleAnswers: e.target.checked })
                }
                style={{ color: 'var(--text-color)' }}
              >
                Xáo trộn các phương án trả lời trong từng câu hỏi
              </Checkbox>
            </div>

            <Button type="primary" icon={<SaveOutlined />} onClick={handleSaveQuizConfig}>
              Lưu cấu hình Quiz
            </Button>
          </div>
        </Tabs.TabPane>

        <Tabs.TabPane tab="Xem trước Quiz (Preview)" key="preview" icon={<EyeOutlined />}>
          <div style={{ padding: '16px', maxHeight: '500px', overflowY: 'auto' }}>
            <div style={{ marginBottom: 16, borderBottom: '1px solid #eee', paddingBottom: 12 }}>
              <Title level={4}>{lesson?.title}</Title>
              <Space>
                <Tag color="blue">Giới hạn thời gian: {quizConfig.timeLimitMinutes} phút</Tag>
                <Tag color="green">Điểm đạt: {quizConfig.passingScore}%</Tag>
                <Tag color="orange">Lượt thi tối đa: {quizConfig.maxAttempts}</Tag>
              </Space>
            </div>

            {quizQuestions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px' }}>
                Chưa có câu hỏi nào để xem trước.
              </div>
            ) : (
              <Space orientation="vertical" size="large" style={{ width: '100%' }}>
                {quizQuestions.map((q, idx) => (
                  <Card key={q.id} title={`Câu hỏi ${idx + 1} (${q.points}đ): ${q.content}`}>
                    <Tag color="purple" style={{ marginBottom: 12 }}>
                      {q.questionType}
                    </Tag>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: 8 }}>
                      {q.answers?.map((ans) => (
                        <div
                          key={ans.id || ans.content}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '4px',
                            background: ans.isCorrect ? '#f6ffed' : '#f5f5f5',
                            border: ans.isCorrect ? '1px solid #b7eb8f' : '1px solid #d9d9d9',
                            color: '#333',
                          }}
                        >
                          <Space>
                            {ans.isCorrect ? (
                              <Tag color="green">ĐÚNG</Tag>
                            ) : (
                              <Tag color="default">SAI</Tag>
                            )}
                            <span>{ans.content}</span>
                          </Space>
                        </div>
                      ))}
                    </div>

                    {q.explanation && (
                      <div
                        style={{
                          marginTop: '12px',
                          background: '#fffbe6',
                          padding: '8px',
                          borderRadius: '4px',
                          border: '1px solid #ffe58f',
                          color: '#666',
                        }}
                      >
                        <strong>Giải thích:</strong> {q.explanation}
                      </div>
                    )}
                  </Card>
                ))}
              </Space>
            )}
          </div>
        </Tabs.TabPane>
      </Tabs>
    </AntdModal>
  );
};

