import { useEffect, useId, useRef, useState } from 'react';
import { ALLOWED_IMAGE_TYPES } from '../types/upload';

interface ImageUploadProps {
  name: string;
  disabled: boolean;
  /** 0–1 while uploading, null otherwise. */
  progress: number | null;
  error?: string | undefined;
}

/**
 * Sprint 2 — file picker + local preview + upload progress. The parent owns the network flow; this
 * component only renders. The preview object URL is created in the change handler (not in an effect)
 * and revoked when the file changes or the component unmounts.
 */
export function ImageUpload({ name, disabled, progress, error }: ImageUploadProps) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const [preview, setPreview] = useState<{ url: string; name: string } | null>(null);
  const previewUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );

  const percent = progress === null ? null : Math.round(progress * 100);
  return (
    <div className="image-upload">
      <label htmlFor={inputId}>Evidence image</label>
      <input
        id={inputId}
        name={name}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        required
        disabled={disabled}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        aria-invalid={error ? true : undefined}
        onChange={(e) => {
          const next = e.currentTarget.files?.[0] ?? null;
          if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
          previewUrl.current = next ? URL.createObjectURL(next) : null;
          setPreview(next && previewUrl.current ? { url: previewUrl.current, name: next.name } : null);
        }}
      />
      <p id={hintId} className="hint">
        JPEG, PNG or WebP, up to 5 MB. Uploaded directly to object storage with a 2-minute signed link.
      </p>
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
      {preview && <img className="image-upload__preview" src={preview.url} alt={`Preview of ${preview.name}`} width={160} height={100} />}
      {percent !== null && (
        <div className="image-upload__progress">
          <label htmlFor={`${inputId}-progress`}>Upload progress</label>
          <progress id={`${inputId}-progress`} max={100} value={percent}>
            {percent}%
          </progress>
          <span aria-hidden="true">{percent}%</span>
        </div>
      )}
    </div>
  );
}
