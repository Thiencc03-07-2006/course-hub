import React, { useEffect, useRef } from 'react';
import { Button } from '../../common/UI/Button';

interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({ value, onChange }) => {
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== value) {
      editorRef.current.innerHTML = value || '<p><br></p>';
    }
  }, [value]);

  const executeCommand = (command: string, arg = '') => {
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  return (
    <div
      style={{
        border: '1px solid var(--border-color)',
        borderRadius: '6px',
        overflow: 'hidden',
        background: '#fff',
        color: '#000',
      }}
    >
      <div
        style={{
          borderBottom: '1px solid var(--border-color)',
          background: '#f5f5f5',
          padding: '6px 12px',
          display: 'flex',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <Button size="small" type="text" style={{ fontWeight: 'bold' }} onClick={() => executeCommand('formatBlock', '<h1>')}>
          H1
        </Button>
        <Button size="small" type="text" style={{ fontWeight: 'bold' }} onClick={() => executeCommand('formatBlock', '<h2>')}>
          H2
        </Button>
        <Button size="small" type="text" style={{ fontWeight: 'bold' }} onClick={() => executeCommand('formatBlock', '<h3>')}>
          H3
        </Button>
        <Button size="small" type="text" style={{ fontWeight: 'bold' }} onClick={() => executeCommand('formatBlock', '<p>')}>
          P
        </Button>
        <Button size="small" type="text" style={{ fontWeight: 'bold' }} onClick={() => executeCommand('bold')}>
          B
        </Button>
        <Button size="small" type="text" style={{ fontStyle: 'italic' }} onClick={() => executeCommand('italic')}>
          I
        </Button>
        <Button size="small" type="text" style={{ textDecoration: 'underline' }} onClick={() => executeCommand('underline')}>
          U
        </Button>
        <Button size="small" type="text" onClick={() => executeCommand('insertUnorderedList')}>
          • Danh sách
        </Button>
        <Button size="small" type="text" onClick={() => executeCommand('insertOrderedList')}>
          1. Danh sách
        </Button>
        <Button
          size="small"
          type="text"
          onClick={() => {
            const url = prompt('Nhập liên kết URL:');
            if (url) executeCommand('createLink', url);
          }}
        >
          Liên kết
        </Button>
        <Button
          size="small"
          type="text"
          onClick={() => {
            const url = prompt('Nhập URL hình ảnh:');
            if (url) executeCommand('insertImage', url);
          }}
        >
          Ảnh
        </Button>
        <Button
          size="small"
          type="text"
          onClick={() => {
            const code = prompt('Nhập mã nguồn / nội dung block code:');
            if (code) {
              executeCommand(
                'insertHTML',
                `<pre style="background:#f4f4f4;padding:8px;border-radius:4px;font-family:monospace;border:1px solid #ddd;margin:8px 0;"><code>${code}</code></pre>`,
              );
            }
          }}
        >
          Code Block
        </Button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        onBlur={(e) => onChange(e.currentTarget.innerHTML)}
        style={{ minHeight: '250px', padding: '12px', outline: 'none', background: '#fff', overflowY: 'auto' }}
      />
    </div>
  );
};

