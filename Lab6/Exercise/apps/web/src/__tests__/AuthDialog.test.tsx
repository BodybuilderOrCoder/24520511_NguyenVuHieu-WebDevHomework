import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { AuthDialog } from '../components/AuthDialog';
import { useAuthUser } from '../hooks/useAuthUser';

const authMocks = vi.hoisted(() => ({ subscribe: vi.fn(), unsubscribe: vi.fn() }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, cb: (u: null) => void) => {
    authMocks.subscribe();
    cb(null);
    return authMocks.unsubscribe;
  },
}));
const firebase = vi.hoisted(() => ({ signIn: vi.fn(), register: vi.fn() }));
vi.mock('../lib/firebase', () => ({ auth: {}, signIn: firebase.signIn, register: firebase.register }));

function Harness() {
  const { ready } = useAuthUser();
  const [open, setOpen] = useState(true);
  return (
    <>
      <p>{ready ? 'ready' : 'checking'}</p>
      <AuthDialog open={open} onClose={() => setOpen(false)} />
    </>
  );
}

beforeEach(() => {
  authMocks.subscribe.mockReset();
  authMocks.unsubscribe.mockReset();
  firebase.signIn.mockReset();
  firebase.register.mockReset();
});

describe('Ex 0.1 auth hygiene', () => {
  it('subscribes onAuthStateChanged ONCE no matter how many keystrokes, and unsubscribes on unmount', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness />);
    await user.type(screen.getByLabelText('Email'), 'keystroke-storm@uit.edu.vn');
    await user.type(screen.getByLabelText('Password'), 'twenty-characters!!!');
    expect(authMocks.subscribe).toHaveBeenCalledTimes(1);
    unmount();
    expect(authMocks.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('renders a native modal <dialog> whose inputs are associated with visible labels', () => {
    render(<Harness />);
    const dialog = screen.getByRole('dialog', { name: 'Sign in' });
    expect(dialog.tagName).toBe('DIALOG');
    expect(dialog).toHaveAttribute('open');
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText('Password').id).toMatch(/^_r/); // React useId()
  });

  it('shows Zod errors linked through aria-describedby and does not call Firebase', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    const email = screen.getByLabelText('Email');
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Enter a valid email address');
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password must be at least 8 characters');
    expect(firebase.signIn).not.toHaveBeenCalled();
  });

  it('submits parsed credentials through the form onSubmit and closes', async () => {
    firebase.signIn.mockResolvedValue({});
    const user = userEvent.setup();
    render(<Harness />);
    await user.type(screen.getByLabelText('Email'), 'mod@uit.edu.vn');
    await user.type(screen.getByLabelText('Password'), 'correct-horse{Enter}');
    expect(firebase.signIn).toHaveBeenCalledWith({ email: 'mod@uit.edu.vn', password: 'correct-horse' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('register mode validates the display name with the RegisterSchema', async () => {
    firebase.register.mockResolvedValue({});
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: /create an account/i }));
    await user.type(screen.getByLabelText('Display name'), 'Alice');
    await user.type(screen.getByLabelText('Email'), 'alice@uit.edu.vn');
    await user.type(screen.getByLabelText('Password'), 'long-password');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(firebase.register).toHaveBeenCalledWith({ displayName: 'Alice', email: 'alice@uit.edu.vn', password: 'long-password' });
  });
});
