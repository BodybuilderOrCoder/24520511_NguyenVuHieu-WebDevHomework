import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EvidencePostCard } from '../components/EvidencePostCard';
import { makePost } from './fixtures';

describe('EvidencePostCard (WCAG 2.2 AA actions)', () => {
  it('Like / Verify are <button>s with aria-pressed that toggles; names start with the visible text', async () => {
    const user = userEvent.setup();
    render(<EvidencePostCard post={makePost(1)} />);
    const like = screen.getByRole('button', { name: 'Like evidence from Reviewer 1' });
    const verify = screen.getByRole('button', { name: 'Verify evidence from Reviewer 1' });
    expect(like.tagName).toBe('BUTTON');
    expect(like).toHaveAttribute('aria-pressed', 'false');
    await user.click(like);
    expect(like).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Tab}{Enter}');
    expect(verify).toHaveAttribute('aria-pressed', 'true');
    expect(verify).toHaveTextContent('Verify');
  });

  it('renders the post as an article labelled by the author, image with alt and fixed size, ISO time', () => {
    render(<EvidencePostCard post={makePost(2)} />);
    expect(screen.getByRole('article', { name: 'Reviewer 2' })).toBeInTheDocument();
    const img = screen.getByRole('img', { name: 'Evidence posted by Reviewer 2' });
    expect(img).toHaveAttribute('width', '640');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(screen.getByText(/UTC$/).closest('time')).toHaveAttribute('dateTime', makePost(2).createdAt);
  });

  it('renders captions as text, never as HTML', () => {
    render(<EvidencePostCard post={makePost(3, { caption: '<img src=x onerror=alert(1)>' })} />);
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelectorAll('img')).toHaveLength(1);
  });

  it('Share falls back to the clipboard and announces it', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<EvidencePostCard post={makePost(4)} />);
    await user.click(screen.getByRole('button', { name: 'Share evidence from Reviewer 4' }));
    expect(writeText).toHaveBeenCalledWith(makePost(4).mediaUrl);
    expect(screen.getByRole('status')).toHaveTextContent('Link copied to clipboard');
  });
});
