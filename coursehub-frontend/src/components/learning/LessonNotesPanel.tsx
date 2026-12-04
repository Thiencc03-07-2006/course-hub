import React, { useState } from 'react';
import { Form, List, message, Space, Tag, Typography } from 'antd';
import { DeleteOutlined, EditOutlined } from '@ant-design/icons';
import { Button } from '../common/UI/Button';
import { Input } from '../common/UI/Input';
import { noteService } from '../../services/noteService';
import type { LessonItem } from '../../types/course.types';
import type { NoteItem } from '../../types/learning.types';
import { formatDuration } from '../../utils/formatters';

const { Text, Paragraph } = Typography;

interface LessonNotesPanelProps {
  courseId?: string;
  activeLesson: LessonItem;
  notes: NoteItem[];
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onNotesChanged: () => Promise<void> | void;
}

export const LessonNotesPanel: React.FC<LessonNotesPanelProps> = ({
  courseId,
  activeLesson,
  notes,
  videoRef,
  onNotesChanged,
}) => {
  const [noteContent, setNoteContent] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteContent, setEditingNoteContent] = useState('');

  const handleAddNote = async () => {
    if (!noteContent.trim() || !activeLesson?.id || !courseId) return;
    const timestampSeconds =
      activeLesson.lessonType === 'VIDEO' && videoRef.current
        ? Math.floor(videoRef.current.currentTime || 0)
        : undefined;
    try {
      const res = await noteService.createNote({
        courseId,
        lessonId: activeLesson.id,
        content: noteContent,
        timestampSeconds,
      });
      if (res?.success) {
        message.success('Đã thêm ghi chú thành công!');
        setNoteContent('');
        await onNotesChanged();
      }
    } catch {
      message.error('Không thể thêm ghi chú.');
    }
  };

  const handleUpdateNote = async (id: string) => {
    if (!editingNoteContent.trim()) return;
    try {
      const res = await noteService.updateNote(id, {
        content: editingNoteContent.trim(),
      });
      if (res?.success) {
        message.success('Đã cập nhật ghi chú!');
        setEditingNoteId(null);
        setEditingNoteContent('');
        await onNotesChanged();
      }
    } catch {
      message.error('Không thể cập nhật ghi chú.');
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      const res = await noteService.deleteNote(id);
      if (res?.success) {
        message.success('Đã xóa ghi chú.');
        await onNotesChanged();
      }
    } catch {
      message.error('Không thể xóa ghi chú.');
    }
  };

  return (
    <>
      <div style={{ marginBottom: 20 }}>
        <Form.Item label={<Text strong>Ghi chú bài học này</Text>} style={{ marginBottom: 12 }}>
          <Input.TextArea
            rows={3}
            value={noteContent}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNoteContent(e.target.value)}
            placeholder="Viết ghi chú nhanh về nội dung đang học..."
            style={{ borderRadius: 10 }}
          />
        </Form.Item>
        <Button
          type="primary"
          onClick={handleAddNote}
          disabled={!noteContent.trim()}
          style={{ background: 'var(--primary)', borderColor: 'var(--primary)', color: '#fff' }}
        >
          Lưu ghi chú
        </Button>
      </div>

      <List
        dataSource={notes}
        locale={{ emptyText: 'Chưa có ghi chú nào.' }}
        renderItem={(note) => (
          <List.Item
            actions={[
              <Button
                key="edit"
                type="text"
                icon={<EditOutlined />}
                onClick={() => {
                  setEditingNoteId(note.id);
                  setEditingNoteContent(note.content);
                }}
                size="small"
              >
                Sửa
              </Button>,
              <Button
                key="del"
                type="text"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleDeleteNote(note.id)}
                size="small"
              >
                Xóa
              </Button>,
            ]}
            style={{ alignItems: 'flex-start' }}
          >
            <List.Item.Meta
              title={
                <Space>
                  <Text strong style={{ fontSize: 13 }}>
                    {note.lessonTitle || 'Ghi chú khóa học'}
                  </Text>
                  {note.timestampSeconds != null && (
                    <Tag
                      color="blue"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        if (videoRef.current && note.timestampSeconds != null) {
                          videoRef.current.currentTime = note.timestampSeconds;
                          videoRef.current.play().catch(() => {});
                        }
                      }}
                    >
                      @ {formatDuration(note.timestampSeconds)}
                    </Tag>
                  )}
                </Space>
              }
              description={
                editingNoteId === note.id ? (
                  <div style={{ marginTop: 6 }}>
                    <Input.TextArea
                      rows={2}
                      value={editingNoteContent}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                        setEditingNoteContent(e.target.value)
                      }
                      style={{ marginBottom: 8 }}
                    />
                    <Space>
                      <Button size="small" type="primary" onClick={() => handleUpdateNote(note.id)}>
                        Lưu
                      </Button>
                      <Button size="small" onClick={() => setEditingNoteId(null)}>
                        Hủy
                      </Button>
                    </Space>
                  </div>
                ) : (
                  <div>
                    <Paragraph style={{ margin: '4px 0', color: 'var(--text-body)', fontSize: 14 }}>
                      {note.content}
                    </Paragraph>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {new Date(note.createdAt).toLocaleString('vi-VN')}
                    </Text>
                  </div>
                )
              }
            />
          </List.Item>
        )}
      />
    </>
  );
};
