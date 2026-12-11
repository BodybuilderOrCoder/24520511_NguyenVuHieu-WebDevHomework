import { FirebaseError } from 'firebase/app';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { register, signIn } from '../lib/firebase';
import { RegisterSchema, SignInSchema } from '../types/auth';

type Mode = 'sign-in' | 'register';
type Field = 'email' | 'password' | 'displayName';

const FIREBASE_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/email-already-in-use': 'An account with this email already exists — sign in instead.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
};

/**
 * Ex 0.1 — native <dialog> + showModal() (focus trap, Esc, inert background for free), every input
 * associated with <label htmlFor={useId()}>, one form `onSubmit`, Zod validation with errors linked by
 * aria-describedby. Typing in this form never touches the auth listener (see useAuthUser).
 */
export function AuthDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const ids = { title: useId(), email: useId(), password: useId(), displayName: useId(), error: useId() };
  const [mode, setMode] = useState<Mode>('sign-in');
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState('');
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    // Each mode parses with its own schema so the submitted payload is fully typed (no casts).
    const action =
      mode === 'register'
        ? (() => {
            const parsed = RegisterSchema.safeParse(raw);
            return parsed.success ? () => register(parsed.data) : parsed.error;
          })()
        : (() => {
            const parsed = SignInSchema.safeParse(raw);
            return parsed.success ? () => signIn(parsed.data) : parsed.error;
          })();
    if (typeof action !== 'function') {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of action.issues) {
        const field = issue.path[0];
        if (field === 'email' || field === 'password' || field === 'displayName') next[field] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setFormError('');
    setPending(true);
    try {
      await action();
      onClose();
    } catch (err) {
      setFormError(err instanceof FirebaseError ? (FIREBASE_MESSAGES[err.code] ?? 'Sign-in failed. Try again.') : 'Sign-in failed. Try again.');
    } finally {
      setPending(false);
    }
  }

  const described = (field: Field) => (errors[field] ? `${ids[field]}-error` : undefined);
  const fieldError = (field: Field) =>
    errors[field] ? (
      <p id={`${ids[field]}-error`} className="field-error">
        {errors[field]}
      </p>
    ) : null;

  return (
    <dialog ref={dialogRef} className="auth-dialog" aria-labelledby={ids.title} onClose={onClose}>
      <form className="auth-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
        <h2 id={ids.title}>{mode === 'sign-in' ? 'Sign in' : 'Create an account'}</h2>

        {mode === 'register' && (
          <>
            <label htmlFor={ids.displayName}>Display name</label>
            <input id={ids.displayName} name="displayName" autoComplete="nickname" required aria-invalid={errors.displayName ? true : undefined} aria-describedby={described('displayName')} />
            {fieldError('displayName')}
          </>
        )}

        <label htmlFor={ids.email}>Email</label>
        <input id={ids.email} name="email" type="email" autoComplete="email" required aria-invalid={errors.email ? true : undefined} aria-describedby={described('email')} />
        {fieldError('email')}

        <label htmlFor={ids.password}>Password</label>
        <input
          id={ids.password}
          name="password"
          type="password"
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
          required
          minLength={8}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={described('password')}
        />
        {fieldError('password')}

        {formError && (
          <p id={ids.error} className="form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="auth-form__actions">
          <button type="submit" className="button button--primary" disabled={pending}>
            {mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </button>
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
        </div>
        <button
          type="button"
          className="link-button"
          onClick={() => {
            setMode((m) => (m === 'sign-in' ? 'register' : 'sign-in'));
            setErrors({});
            setFormError('');
          }}
        >
          {mode === 'sign-in' ? 'New here? Create an account' : 'Already registered? Sign in'}
        </button>
      </form>
    </dialog>
  );
}
