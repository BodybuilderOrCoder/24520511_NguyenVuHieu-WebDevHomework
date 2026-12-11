import { type FormEvent, useId, useRef, useState } from 'react';
import { ApiError, createPost, signUpload } from '../lib/api';
import { requireIdToken } from '../lib/firebase';
import { uploadWithProgress } from '../lib/uploadWithProgress';
import type { Post } from '../types/post';
import { EvidenceFormSchema } from '../types/upload';
import { ImageUpload } from './ImageUpload';

type Phase = 'idle' | 'signing' | 'uploading' | 'saving' | 'done' | 'error';
const BUSY: readonly Phase[] = ['signing', 'uploading', 'saving'];

interface EvidenceUploadFormProps {
  signedIn: boolean;
  onPosted: (post: Post) => void;
  onRequestSignIn: () => void;
}

/**
 * Sprint 1 shell + Sprint 2 pipeline: (1) POST /media/sign with the Bearer token, (2) PUT the File
 * straight to object storage with progress, (3) POST /posts with the CDN URL. Native form + FormData,
 * client-side Zod as the first of two validation tiers, double-submit blocked while busy.
 */
export function EvidenceUploadForm({ signedIn, onPosted, onRequestSignIn }: EvidenceUploadFormProps) {
  const captionId = useId();
  const captionErrorId = useId();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ caption?: string; evidence?: string }>({});
  // Remounting ImageUpload after a successful post clears its preview together with form.reset().
  const [uploadKey, setUploadKey] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const busy = BUSY.includes(phase);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = EvidenceFormSchema.safeParse({ caption: data.get('caption'), evidence: data.get('evidence') });
    if (!parsed.success) {
      const fieldErrors: { caption?: string; evidence?: string } = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if ((field === 'caption' || field === 'evidence') && !fieldErrors[field]) fieldErrors[field] = issue.message;
      }
      setErrors(fieldErrors);
      setPhase('idle');
      setMessage('Fix the highlighted fields.');
      return;
    }
    setErrors({});
    const { caption, evidence } = parsed.data;
    try {
      setPhase('signing');
      setMessage('Requesting a signed upload link…');
      const token = await requireIdToken();
      const signed = await signUpload({ mimeType: evidence.type, size: evidence.size }, token);

      setPhase('uploading');
      setMessage('Uploading directly to storage…');
      setProgress(0);
      await uploadWithProgress(signed.uploadUrl, evidence, setProgress);

      setPhase('saving');
      setMessage('Saving the post…');
      const post = await createPost({ caption, mediaUrl: signed.publicUrl }, await requireIdToken());
      onPosted(post);
      formRef.current?.reset();
      setUploadKey((k) => k + 1);
      setPhase('done');
      setProgress(null);
      setMessage('Evidence posted.');
    } catch (err) {
      setPhase('error');
      setProgress(null);
      setMessage(err instanceof ApiError || err instanceof Error ? err.message : 'Upload failed');
    }
  }

  return (
    <section className="upload-panel" aria-labelledby="upload-heading">
      <h2 id="upload-heading">Submit evidence</h2>
      {!signedIn && (
        <p className="upload-panel__gate">
          Sign in to submit evidence.{' '}
          <button type="button" className="link-button" onClick={onRequestSignIn}>
            Sign in
          </button>
        </p>
      )}
      <form ref={formRef} className="upload-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <fieldset disabled={!signedIn || busy}>
          <legend className="visually-hidden">Evidence details</legend>
          <label htmlFor={captionId}>Caption</label>
          <textarea
            id={captionId}
            name="caption"
            rows={3}
            maxLength={500}
            required
            aria-invalid={errors.caption ? true : undefined}
            aria-describedby={errors.caption ? captionErrorId : undefined}
          />
          {errors.caption && (
            <p id={captionErrorId} className="field-error">
              {errors.caption}
            </p>
          )}
          <ImageUpload key={uploadKey} name="evidence" disabled={!signedIn || busy} progress={progress} error={errors.evidence} />
          <button type="submit" className="button button--primary" aria-busy={busy}>
            {busy ? 'Posting…' : 'Post evidence'}
          </button>
        </fieldset>
      </form>
      <p className={`upload-panel__message upload-panel__message--${phase}`} role="status">
        {message}
      </p>
    </section>
  );
}
