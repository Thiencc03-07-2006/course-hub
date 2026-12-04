import React, { useCallback, useEffect, useState } from 'react';
import { Avatar, Form, message, Popconfirm, Space, Typography } from 'antd';
import {
  DeleteOutlined,
  EditOutlined,
  FlagOutlined,
  MessageOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Button } from '../common/UI/Button';
import { Input } from '../common/UI/Input';
import { commentService, type CommentResponse } from '../../services/commentService';
import type { User } from '../../types/auth.types';

const { Text, Paragraph } = Typography;

interface LessonCommentsSectionProps {
  lessonId: string;
  user: User | null;
  onReportComment: (comment: CommentResponse) => void;
}

const getErrorMessage = (err: unknown, fallback: string) => {
  if (typeof err === 'object' && err !== null && 'response' in err) {
    const response = (err as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return fallback;
};

export const LessonCommentsSection: React.FC<LessonCommentsSectionProps> = ({
  lessonId,
  user,
  onReportComment,
}) => {
  const [comments, setComments] = useState<CommentResponse[]>([]);
  const [commentContent, setCommentContent] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');

  const fetchComments = useCallback(async () => {
    setCommentsLoading(true);
    try {
      const res = await commentService.getComments(lessonId);
      if (res?.success && res.data) {
        setComments(res.data);
      }
    } catch {
      console.warn('Failed to load comments');
    } finally {
      setCommentsLoading(false);
    }
  }, [lessonId]);

  useEffect(() => {
    let cancelled = false;
    setReplyingToId(null);
    setReplyContent('');
    setEditingCommentId(null);
    setEditingContent('');

    const loadComments = async () => {
      setCommentsLoading(true);
      try {
        const res = await commentService.getComments(lessonId);
        if (!cancelled && res?.success && res.data) {
          setComments(res.data);
        }
      } catch {
        console.warn('Failed to load comments');
      } finally {
        if (!cancelled) {
          setCommentsLoading(false);
        }
      }
    };

    loadComments();

    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  const handleAddComment = async () => {
    if (!commentContent.trim()) return;
    try {
      const res = await commentService.addComment(lessonId, commentContent.trim());
      if (res?.success) {
        message.success('Đăng câu hỏi/thảo luận thành công!');
        setCommentContent('');
        await fetchComments();
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Đăng bình luận thất bại.'));
    }
  };

  const handleReplyComment = async (parentId: string) => {
    if (!replyContent.trim()) return;
    try {
      const res = await commentService.addComment(lessonId, replyContent.trim(), parentId);
      if (res?.success) {
        message.success('Phản hồi câu hỏi thành công!');
        setReplyContent('');
        setReplyingToId(null);
        await fetchComments();
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Phản hồi thất bại.'));
    }
  };

  const handleUpdateComment = async (commentId: string) => {
    if (!editingContent.trim()) return;
    try {
      const res = await commentService.updateComment(commentId, editingContent.trim());
      if (res?.success) {
        message.success('Cập nhật bình luận thành công!');
        setEditingContent('');
        setEditingCommentId(null);
        await fetchComments();
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Cập nhật thất bại.'));
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const res = await commentService.deleteComment(commentId);
      if (res?.success) {
        message.success('Xóa bình luận thành công!');
        await fetchComments();
      }
    } catch (err) {
      message.error(getErrorMessage(err, 'Xóa bình luận thất bại.'));
    }
  };

  const renderCommentNode = (item: CommentResponse, depth = 0) => {
    const isOwner = Boolean(user && item.userId === user.id);
    const isReplying = replyingToId === item.id;
    const isEditing = editingCommentId === item.id;

    return (
      <div
        key={item.id}
        style={{
          padding: '12px 0',
          borderBottom: depth === 0 ? '1px solid #f0f0f0' : 'none',
          marginLeft: depth > 0 ? 24 : 0,
          borderLeft: depth > 0 ? '2px solid #e8e8e8' : 'none',
          paddingLeft: depth > 0 ? 16 : 0,
        }}
      >
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <Avatar
            src={item.userAvatar}
            icon={<UserOutlined />}
            size={depth > 0 ? 'small' : 'default'}
          />
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text strong style={{ fontSize: 13 }}>
                {item.userName}
              </Text>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {new Date(item.createdAt).toLocaleString('vi-VN')}
              </Text>
            </div>

            {isEditing ? (
              <div style={{ marginTop: 8 }}>
                <Input.TextArea
                  rows={2}
                  value={editingContent}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setEditingContent(e.target.value)
                  }
                  style={{ marginBottom: 8 }}
                />
                <Space>
                  <Button
                    type="primary"
                    size="small"
                    onClick={() => handleUpdateComment(item.id)}
                    disabled={!editingContent.trim()}
                  >
                    Lưu
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setEditingCommentId(null);
                      setEditingContent('');
                    }}
                  >
                    Hủy
                  </Button>
                </Space>
              </div>
            ) : (
              <Paragraph style={{ margin: '4px 0', color: 'var(--text-body)', fontSize: 14 }}>
                {item.content}
              </Paragraph>
            )}

            {!isEditing && (
              <Space size="middle" style={{ marginTop: 4, display: 'flex' }}>
                {depth < 3 && (
                  <Button
                    type="link"
                    size="small"
                    icon={<MessageOutlined />}
                    onClick={() => {
                      setReplyingToId(item.id);
                      setReplyContent('');
                    }}
                    style={{ padding: 0, fontSize: 12, color: 'var(--primary)' }}
                  >
                    Trả lời
                  </Button>
                )}
                {isOwner && (
                  <>
                    <Button
                      type="link"
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => {
                        setEditingCommentId(item.id);
                        setEditingContent(item.content);
                      }}
                      style={{ padding: 0, fontSize: 12, color: '#fa8c16' }}
                    >
                      Sửa
                    </Button>
                    <Popconfirm
                      title="Bạn có chắc chắn muốn xóa bình luận này?"
                      onConfirm={() => handleDeleteComment(item.id)}
                      okText="Xóa"
                      cancelText="Hủy"
                    >
                      <Button
                        type="link"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        style={{ padding: 0, fontSize: 12 }}
                      >
                        Xóa
                      </Button>
                    </Popconfirm>
                  </>
                )}
                {user && !isOwner && (
                  <Button
                    type="link"
                    danger
                    size="small"
                    icon={<FlagOutlined />}
                    onClick={() => onReportComment(item)}
                    style={{ padding: 0, fontSize: 12 }}
                  >
                    Báo cáo
                  </Button>
                )}
              </Space>
            )}

            {isReplying && (
              <div style={{ marginTop: 12, marginBottom: 12 }}>
                <Input.TextArea
                  rows={2}
                  placeholder={`Phản hồi bình luận của ${item.userName}...`}
                  value={replyContent}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setReplyContent(e.target.value)
                  }
                  style={{ marginBottom: 8 }}
                />
                <Space>
                  <Button
                    type="primary"
                    size="small"
                    onClick={() => handleReplyComment(item.id)}
                    disabled={!replyContent.trim()}
                  >
                    Gửi phản hồi
                  </Button>
                  <Button
                    size="small"
                    onClick={() => {
                      setReplyingToId(null);
                      setReplyContent('');
                    }}
                  >
                    Hủy
                  </Button>
                </Space>
              </div>
            )}

            {item.replies && item.replies.length > 0 && (
              <div style={{ marginTop: 12 }}>
                {item.replies.map((reply) => renderCommentNode(reply, depth + 1))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <Form.Item
          label={
            <Text strong style={{ fontSize: 13 }}>
              Đặt câu hỏi hoặc chia sẻ thảo luận
            </Text>
          }
          style={{ marginBottom: 12 }}
        >
          <Input.TextArea
            rows={3}
            value={commentContent}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setCommentContent(e.target.value)
            }
            placeholder="Nhập nội dung câu hỏi hoặc thảo luận về bài học này..."
            style={{ borderRadius: 10 }}
          />
        </Form.Item>
        <Button
          type="primary"
          onClick={handleAddComment}
          disabled={!commentContent.trim()}
          style={{ background: 'var(--primary)', borderColor: 'var(--primary)', color: '#fff' }}
        >
          Gửi câu hỏi
        </Button>
      </div>

      {commentsLoading ? (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>Đang tải bình luận...</div>
      ) : comments.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
          Chưa có câu hỏi hay thảo luận nào.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {comments.map((item) => renderCommentNode(item))}
        </div>
      )}
    </>
  );
};

