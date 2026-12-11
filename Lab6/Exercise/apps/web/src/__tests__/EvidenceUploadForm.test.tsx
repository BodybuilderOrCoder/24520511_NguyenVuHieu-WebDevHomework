import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EvidenceUploadForm } from '../components/EvidenceUploadForm';
import type * as Api from '../lib/api';
import { makePost } from './fixtures';

const mocks = vi.hoisted(() => ({
  signUpload: vi.fn(),
  createPost: vi.fn(),
  uploadWithProgress: vi.fn(),
  requireIdToken: vi.fn(),
}));
vi.mock('../lib/api', async (importOriginal) => ({ ...(await importOriginal<typeof Api>()), signUpload: mocks.signUpload, createPost: mocks.createPost }));
vi.mock('../lib/uploadWithProgress', () => ({ uploadWithProgress: mocks.uploadWithProgress }));
vi.mock('../lib/firebase', () => ({ requireIdToken: mocks.requireIdToken }));

const png = (bytes = 2048) => new File([new Uint8Array(bytes)], 'round7.png', { type: 'image/png' });
const signed = { uploadUrl: 'http://storage.test/put?X-Amz-Signature=abc', publicUrl: 'http://cdn.test/evidence/u/1.png', key: 'evidence/u/1.png', expiresIn: 120 };

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.requireIdToken.mockResolvedValue('id-token');
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

async function fill(file: File, caption = 'Round 7 recoil trace') {
  const user = userEvent.setup({ applyAccept: false });
  await user.type(screen.getByLabelText('Caption'), caption);
  await user.upload(screen.getByLabelText('Evidence image'), file);
  await user.click(screen.getByRole('button', { name: 'Post evidence' }));
}

describe('EvidenceUploadForm (Sprint 2 pipeline)', () => {
  it('sign → direct PUT with progress → POST /posts, then hands the post to the feed', async () => {
    const onPosted = vi.fn();
    mocks.signUpload.mockResolvedValue(signed);
    mocks.uploadWithProgress.mockImplementation(async (_url: string, _file: File, onProgress: (f: number) => void) => onProgress(0.5));
    mocks.createPost.mockResolvedValue(makePost(1));
    render(<EvidenceUploadForm signedIn onPosted={onPosted} onRequestSignIn={vi.fn()} />);

    const file = png();
    await fill(file);
    expect(mocks.signUpload).toHaveBeenCalledWith({ mimeType: 'image/png', size: 2048 }, 'id-token');
    expect(mocks.uploadWithProgress).toHaveBeenCalledWith(signed.uploadUrl, file, expect.any(Function));
    expect(mocks.createPost).toHaveBeenCalledWith({ caption: 'Round 7 recoil trace', mediaUrl: signed.publicUrl }, 'id-token');
    expect(onPosted).toHaveBeenCalledWith(makePost(1));
    expect(await screen.findByText('Evidence posted.')).toBeInTheDocument();
    expect(screen.getByLabelText('Caption')).toHaveValue('');
  });

  it('rejects a > 5 MB file on the client: no signature is requested', async () => {
    render(<EvidenceUploadForm signedIn onPosted={vi.fn()} onRequestSignIn={vi.fn()} />);
    await fill(png(5 * 1024 * 1024 + 1));
    expect(screen.getByLabelText('Evidence image')).toHaveAccessibleDescription(expect.stringContaining('Image must be 5 MB or smaller'));
    expect(mocks.signUpload).not.toHaveBeenCalled();
  });

  it('rejects an SVG (script-capable) file on the client', async () => {
    render(<EvidenceUploadForm signedIn onPosted={vi.fn()} onRequestSignIn={vi.fn()} />);
    await fill(new File(['<svg onload=alert(1)/>'], 'x.svg', { type: 'image/svg+xml' }));
    expect(screen.getByText('Only JPEG, PNG or WebP images are allowed')).toBeInTheDocument();
    expect(mocks.signUpload).not.toHaveBeenCalled();
  });

  it('shows the server error (e.g. 401) and does not create a post when signing fails', async () => {
    const { ApiError } = await import('../lib/api');
    mocks.signUpload.mockRejectedValue(new ApiError(401, 'Unauthorized'));
    render(<EvidenceUploadForm signedIn onPosted={vi.fn()} onRequestSignIn={vi.fn()} />);
    await fill(png());
    expect(await screen.findByText('Unauthorized')).toBeInTheDocument();
    expect(mocks.uploadWithProgress).not.toHaveBeenCalled();
    expect(mocks.createPost).not.toHaveBeenCalled();
  });

  it('is disabled with a sign-in prompt when signed out', () => {
    render(<EvidenceUploadForm signedIn={false} onPosted={vi.fn()} onRequestSignIn={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Post evidence' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  });
});
