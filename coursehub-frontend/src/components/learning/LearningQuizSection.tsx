import React from 'react';
import { Alert, Checkbox, Radio, Space, Table, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { Button } from '../common/UI/Button';
import { useLessonQuiz } from '../../hooks/useLessonQuiz';
import { formatDate } from '../../utils/formatters';

const { Title, Text, Paragraph } = Typography;

interface LearningQuizSectionProps {
  courseId?: string;
  lessonId: string;
  onQuizSubmitted: () => Promise<void>;
}

const formatTimer = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
};

export const LearningQuizSection: React.FC<LearningQuizSectionProps> = ({
  courseId,
  lessonId,
  onQuizSubmitted,
}) => {
  const {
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
  } = useLessonQuiz({
    courseId,
    lessonId,
    isQuizLesson: true,
    onQuizSubmitted,
  });

  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        padding: '24px',
      }}
    >
      {quizAttempt ? (
        <div>
          {/* Countdown Header */}
          {quizTimeLeft !== null && !quizResult && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: quizTimeLeft < 60 ? '#FEF2F2' : '#EFF6FF',
                padding: '12px 20px',
                border: `1px solid ${quizTimeLeft < 60 ? '#FECACA' : 'var(--primary-lighter)'}`,
                borderRadius: '10px',
                marginBottom: '20px',
              }}
            >
              <Text strong style={{ color: 'var(--text-h)' }}>
                Thời gian làm bài còn lại:
              </Text>
              <Tag
                color={quizTimeLeft < 60 ? 'red' : 'blue'}
                style={{ fontSize: '15px', padding: '4px 12px', borderRadius: 20 }}
              >
                <ClockCircleOutlined /> {formatTimer(quizTimeLeft)}
              </Tag>
            </div>
          )}

          {/* Quiz Results */}
          {quizResult ? (
            <div style={{ textAlign: 'center', padding: '16px 0' }}>
              {quizResult.status === 'PASSED' ? (
                <div style={{ marginBottom: 16 }}>
                  <CheckCircleOutlined style={{ fontSize: 64, color: '#22C55E' }} />
                </div>
              ) : (
                <div style={{ marginBottom: 16 }}>
                  <CloseCircleOutlined style={{ fontSize: 64, color: '#EF4444' }} />
                </div>
              )}
              <Title level={3} style={{ color: 'var(--text-h)', marginBottom: 8 }}>
                {quizResult.status === 'PASSED'
                  ? 'Chúc mừng! Bạn đã đạt yêu cầu'
                  : 'Rất tiếc! Bạn chưa đạt'}
              </Title>
              <Paragraph style={{ fontSize: 18, color: 'var(--text-muted)' }}>
                Điểm số của bạn:{' '}
                <Text
                  strong
                  style={{
                    fontSize: 28,
                    color: quizResult.status === 'PASSED' ? '#22C55E' : '#EF4444',
                  }}
                >
                  {quizResult.score}%
                </Text>
              </Paragraph>
              <Paragraph type="secondary" style={{ marginBottom: 24 }}>
                Điểm tối thiểu để đạt: {quizConfig?.passingScore}%
              </Paragraph>

              <Alert
                message={
                  quizResult.status === 'PASSED'
                    ? 'Xuất sắc! Bạn có thể tiếp tục sang các chương tiếp theo.'
                    : 'Hãy ôn luyện thêm và thử lại bài quiz này.'
                }
                type={quizResult.status === 'PASSED' ? 'success' : 'warning'}
                style={{ textAlign: 'left', marginBottom: 24, borderRadius: 10 }}
              />

              <Button
                type="primary"
                onClick={handleStartQuiz}
                style={{ background: 'var(--primary)', borderColor: 'var(--primary)' }}
              >
                Làm lại Quiz
              </Button>

              {/* Detailed answer explanation */}
              <div
                style={{
                  marginTop: 32,
                  textAlign: 'left',
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: 24,
                }}
              >
                <Title level={4} style={{ marginBottom: 16 }}>
                  Chi tiết bài thi của bạn:
                </Title>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {quizQuestions.map((q, idx) => {
                    let snapshotAnswers: string[] = [];
                    try {
                      const parsed = JSON.parse(quizResult.answersSnapshot || '{}') as Record<
                        string,
                        string[]
                      >;
                      snapshotAnswers = parsed[q.id] || [];
                    } catch {
                      snapshotAnswers = [];
                    }

                    return (
                      <div
                        key={q.id}
                        style={{
                          background: '#F8FAFC',
                          border: '1px solid var(--border-color)',
                          borderRadius: 12,
                          padding: '16px',
                        }}
                      >
                        <Text
                          strong
                          style={{ display: 'block', marginBottom: 12, color: 'var(--text-h)' }}
                        >
                          Câu {idx + 1}: {q.content}
                        </Text>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          {q.answers?.map((ans) => {
                            const ansId = ans.id || '';
                            const userSelected = snapshotAnswers.includes(ansId);
                            const isCorrect = Boolean(ans.isCorrect);
                            let bg = 'transparent';
                            let border = '1px solid var(--border-color)';
                            let color = 'var(--text-body)';

                            if (isCorrect) {
                              bg = '#F0FDF4';
                              border = '1px solid #BBF7D0';
                              color = '#166534';
                            } else if (userSelected && !isCorrect) {
                              bg = '#FEF2F2';
                              border = '1px solid #FECACA';
                              color = '#991B1B';
                            }

                            return (
                              <div
                                key={ans.id || ans.content}
                                style={{
                                  padding: '10px 14px',
                                  borderRadius: '8px',
                                  background: bg,
                                  border,
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                }}
                              >
                                <span style={{ color }}>
                                  {ans.content}
                                  {userSelected ? ' (Bạn chọn)' : ''}
                                </span>
                                {isCorrect && (
                                  <Tag color="green" style={{ borderRadius: 6 }}>
                                    Đúng
                                  </Tag>
                                )}
                                {userSelected && !isCorrect && (
                                  <Tag color="red" style={{ borderRadius: 6 }}>
                                    Sai
                                  </Tag>
                                )}
                              </div>
                            );
                          })}
                        </div>
                        {q.explanation && (
                          <div
                            style={{
                              marginTop: 12,
                              padding: '10px 14px',
                              background: '#EFF6FF',
                              borderLeft: '4px solid var(--primary)',
                              borderRadius: '0 8px 8px 0',
                              fontSize: '13px',
                            }}
                          >
                            <Text strong>Giải thích: </Text>
                            <span style={{ color: 'var(--text-body)' }}>{q.explanation}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <Space orientation="vertical" size="large" style={{ width: '100%' }}>
              <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
                <Text strong style={{ fontSize: 16, color: 'var(--text-h)' }}>
                  Danh sách câu hỏi:
                </Text>
              </div>

              {quizQuestions.map((q, idx) => {
                const isMultiple = q.questionType === 'MULTIPLE_CHOICE';
                const selections = quizSelectedAnswers[q.id] || [];

                return (
                  <div key={q.id} style={{ marginBottom: 8 }}>
                    <Paragraph
                      strong
                      style={{ fontSize: 15, color: 'var(--text-h)', marginBottom: 12 }}
                    >
                      {`Câu hỏi ${idx + 1}: ${q.content}`}
                      <Tag style={{ marginLeft: 8, borderRadius: 20 }} color="purple">
                        {isMultiple ? 'Nhiều lựa chọn' : 'Một lựa chọn'}
                      </Tag>
                    </Paragraph>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingLeft: 8 }}>
                      {q.answers?.map((ans) => {
                        const ansId = ans.id || '';
                        const isSelected = selections.includes(ansId);
                        return (
                          <div
                            key={ans.id || ans.content}
                            onClick={() => handleSelectQuizAnswer(q.id, ansId, isMultiple)}
                            style={{
                              padding: '12px 16px',
                              borderRadius: '10px',
                              border: isSelected
                                ? '2px solid var(--primary)'
                                : '1px solid var(--border-color)',
                              background: isSelected ? 'var(--primary-light)' : '#FFFFFF',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {isMultiple ? (
                              <Checkbox checked={isSelected} onChange={() => {}} />
                            ) : (
                              <Radio checked={isSelected} onChange={() => {}} />
                            )}
                            <span
                              style={{
                                color: isSelected ? 'var(--primary-dark)' : 'var(--text-body)',
                              }}
                            >
                              {ans.content}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
                <Button
                  type="primary"
                  icon={<SafetyCertificateOutlined />}
                  onClick={handleSubmitQuiz}
                  loading={quizLoading}
                  style={{
                    background: 'var(--primary)',
                    borderColor: 'var(--primary)',
                    height: 40,
                  }}
                >
                  Nộp bài kiểm tra
                </Button>
              </div>
            </Space>
          )}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '40px 24px' }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, var(--primary-light), var(--primary-lighter))',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px',
            }}
          >
            <SafetyCertificateOutlined style={{ fontSize: 36, color: 'var(--primary)' }} />
          </div>
          <Title level={4} style={{ marginBottom: 8 }}>
            Bài trắc nghiệm đánh giá
          </Title>
          <Paragraph style={{ color: 'var(--text-muted)', marginBottom: 24 }}>
            Bài kiểm tra bao gồm các câu hỏi bao quát chương học. Bạn cần đạt từ{' '}
            <Text strong>{quizConfig?.passingScore || 80}%</Text> điểm trở lên.
          </Paragraph>
          {quizConfig && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginBottom: 24 }}>
              <div style={{ textAlign: 'center' }}>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                  Số câu hỏi
                </Text>
                <Text strong style={{ fontSize: 20 }}>
                  {quizConfig.questionCount || '?'}
                </Text>
              </div>
              {quizConfig.timeLimitMinutes && (
                <div style={{ textAlign: 'center' }}>
                  <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                    Thời gian
                  </Text>
                  <Text strong style={{ fontSize: 20 }}>
                    {quizConfig.timeLimitMinutes} phút
                  </Text>
                </div>
              )}
              <div style={{ textAlign: 'center' }}>
                <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                  Điểm đạt
                </Text>
                <Text strong style={{ fontSize: 20 }}>
                  {quizConfig.passingScore || 80}%
                </Text>
              </div>
            </div>
          )}
          <Button
            type="primary"
            size="large"
            onClick={handleStartQuiz}
            loading={quizLoading}
            style={{
              background: 'var(--primary)',
              borderColor: 'var(--primary)',
              height: 48,
              paddingLeft: 32,
              paddingRight: 32,
            }}
          >
            Bắt đầu thi ngay
          </Button>
          {quizAttempts.length > 0 && (
            <div style={{ marginTop: 32, textAlign: 'left' }}>
              <Title level={5}>Lịch sử làm bài</Title>
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={quizAttempts}
                scroll={{ x: 'max-content' }}
                columns={[
                  {
                    title: 'Thời điểm',
                    dataIndex: 'startedAt',
                    render: (d: string) => formatDate(d),
                  },
                  {
                    title: 'Điểm số',
                    dataIndex: 'score',
                    render: (s: number) => <Text strong>{s ?? 0}%</Text>,
                  },
                  {
                    title: 'Kết quả',
                    dataIndex: 'status',
                    render: (st: string) => (
                      <Tag
                        color={
                          st === 'PASSED'
                            ? 'success'
                            : st === 'TIMED_OUT'
                              ? 'warning'
                              : 'error'
                        }
                      >
                        {st}
                      </Tag>
                    ),
                  },
                ]}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

