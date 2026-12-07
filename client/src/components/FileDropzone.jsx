import { useId, useRef, useState } from 'react';
import { IconUpload } from './Icons';

export default function FileDropzone({
  accept,
  multiple = false,
  onFiles,
  disabled = false,
  title = 'Click to upload or drag and drop',
  hint,
  compact = false,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length > 0) onFiles(files);
    if (inputRef.current) inputRef.current.value = '';
  }

  function onDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div
      className={`dropzone-wrap ${compact ? 'dropzone-compact' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        className="file-input"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(event) => handleFiles(event.target.files)}
      />
      <label
        htmlFor={inputId}
        className={`dropzone ${dragging ? 'is-dragging' : ''} ${disabled ? 'is-disabled' : ''}`}
      >
        <span className="dropzone-icon">
          <IconUpload size={compact ? 20 : 26} />
        </span>
        <span className="dropzone-text">
          <strong>{title}</strong>
          {hint ? <small>{hint}</small> : null}
        </span>
      </label>
    </div>
  );
}
