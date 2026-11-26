import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { photos } from '../data/photos.js';
import { renderRoute } from './renderRoute.jsx';

const thumbnails = () => screen.getAllByRole('button', { name: /^open photo/i });

describe('HW1 gallery deep links (useSearchParams)', () => {
  it('shows all 12 photos without a filter', () => {
    renderRoute('/gallery');
    expect(thumbnails()).toHaveLength(photos.length);
  });

  it('?category=evidence shows only evidence photos and marks the filter as pressed', () => {
    renderRoute('/gallery?category=evidence');
    const expected = photos.filter((p) => p.category === 'evidence');
    expect(thumbnails()).toHaveLength(expected.length);
    expect(screen.getByRole('button', { name: 'Evidence' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('choosing a category writes it to the URL and keeps other params', async () => {
    const user = userEvent.setup();
    const { search } = renderRoute('/gallery?sort=new');
    await user.click(screen.getByRole('button', { name: 'Landscape' }));
    expect(search().get('category')).toBe('landscape');
    expect(search().get('sort')).toBe('new');
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(search().has('category')).toBe(false);
  });

  it('an unknown category falls back to all photos with a notice', () => {
    renderRoute('/gallery?category=selfies');
    expect(thumbnails()).toHaveLength(photos.length);
    expect(screen.getByRole('status')).toHaveTextContent(/unknown category/i);
  });

  it('every thumbnail has explicit width/height and descriptive alt text', () => {
    renderRoute('/gallery');
    for (const img of screen.getAllByRole('img')) {
      expect(img).toHaveAttribute('width');
      expect(img).toHaveAttribute('height');
      expect(img.getAttribute('alt').length).toBeGreaterThan(15);
    }
  });
});

describe('HW1 native <dialog> lightbox', () => {
  it('clicking a thumbnail adds photoId and opens the dialog', async () => {
    const user = userEvent.setup();
    const { search } = renderRoute('/gallery?category=evidence');
    await user.click(thumbnails()[1]);
    expect(search().get('photoId')).toBe('p4');
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('open');
    expect(within(dialog).getByRole('img')).toHaveAttribute('alt', expect.stringMatching(/Exhibit A-2/));
  });

  it('opening ?photoId=p3 directly opens the lightbox on that photo', async () => {
    renderRoute('/gallery?photoId=p3');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Downtown towers after dark')).toBeInTheDocument();
  });

  it('closing removes only photoId and keeps category', async () => {
    const user = userEvent.setup();
    const { search } = renderRoute('/gallery?category=landscape&photoId=p5');
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(search().has('photoId')).toBe(false));
    expect(search().get('category')).toBe('landscape');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('focus returns to the thumbnail of the photo that was showing', async () => {
    const user = userEvent.setup();
    renderRoute('/gallery?category=architecture');
    await user.click(screen.getByRole('button', { name: /open photo: night skyline/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Next photo' }));
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByRole('button', { name: /open photo: grey office/i })).toHaveFocus());
  });

  it('ArrowRight/ArrowLeft move within the filtered set and replace history', async () => {
    const user = userEvent.setup();
    const { search, router } = renderRoute('/gallery?category=evidence&photoId=p1');
    await screen.findByRole('dialog');
    await user.keyboard('{ArrowRight}');
    expect(search().get('photoId')).toBe('p4');
    expect(router.state.historyAction).toBe('REPLACE');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(search().get('photoId')).toBe('p10'); // wraps around inside the evidence set
    expect(search().get('category')).toBe('evidence');
  });

  it('browser Back closes the lightbox', async () => {
    const user = userEvent.setup();
    const { router, search } = renderRoute('/gallery');
    await user.click(thumbnails()[0]);
    await screen.findByRole('dialog');
    await router.navigate(-1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(search().has('photoId')).toBe(false);
  });

  it('an unknown photoId does not crash and offers to clear it', async () => {
    const user = userEvent.setup();
    const { search } = renderRoute('/gallery?category=evidence&photoId=nope');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/photo "nope" was not found/i);
    await user.click(screen.getByRole('button', { name: /clear photo link/i }));
    expect(search().has('photoId')).toBe(false);
    expect(search().get('category')).toBe('evidence');
  });
});
