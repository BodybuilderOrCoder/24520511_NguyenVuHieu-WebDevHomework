import { type FormEvent, useId, useState } from 'react';
import { uploadAvatar } from '../lib/api';
import { requireIdToken } from '../lib/firebase';

/**
 * Ex 0.2 / Ex 1.2 — the one upload that goes through the API (small avatar, Multer memory storage).
 * The request body is `new FormData(form)` exactly as the browser built it: no Node `form-data`
 * package and no hand-written multipart boundary header.
 */
export function AvatarForm() {
  const inputId = useId();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setStatus('Uploading avatar…');
    try {
      setAvatarUrl(await uploadAvatar(new FormData(form), await requireIdToken()));
      setStatus('Avatar updated.');
      form.reset();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Avatar upload failed');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="avatar-form" onSubmit={(e) => void handleSubmit(e)}>
      {avatarUrl && <img className="avatar-form__image" src={avatarUrl} alt="Your avatar" width={48} height={48} />}
      <label htmlFor={inputId}>Profile avatar</label>
      <input id={inputId} name="avatar" type="file" accept="image/jpeg,image/png,image/webp" required disabled={pending} />
      <button type="submit" className="button" disabled={pending}>
        Upload avatar
      </button>
      <p role="status" className="avatar-form__status">
        {status}
      </p>
    </form>
  );
}
