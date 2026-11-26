import { screen } from '@testing-library/react';
import axe from 'axe-core';
import { renderRoute } from './renderRoute.jsx';

describe('HW1 routing (React Router v7)', () => {
  it('/ redirects to /gallery', () => {
    const { router } = renderRoute('/');
    expect(router.state.location.pathname).toBe('/gallery');
    expect(screen.getByRole('heading', { level: 1, name: /evidence gallery/i })).toBeInTheDocument();
  });

  it('marks the active NavLink with aria-current', () => {
    renderRoute('/about');
    expect(screen.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Gallery' })).not.toHaveAttribute('aria-current');
  });

  it('unknown routes render a 404 alert', () => {
    renderRoute('/does-not-exist');
    expect(screen.getByRole('alert')).toHaveTextContent(/404/);
    expect(screen.getByRole('link', { name: /back to the gallery/i })).toHaveAttribute('href', '/gallery');
  });

  it('has exactly one h1 per page', () => {
    renderRoute('/gallery');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('HW1 accessibility (axe-core)', () => {
  // Colour contrast needs real layout, which jsdom does not have — Lighthouse covers it.
  const options = { rules: { 'color-contrast': { enabled: false } } };

  it.each(['/gallery', '/gallery?category=evidence', '/about', '/missing'])('%s has no axe violations', async (url) => {
    const { container } = renderRoute(url);
    const { violations } = await axe.run(container, options);
    expect(violations.map((v) => v.id)).toEqual([]);
  });

  it('the open lightbox has no axe violations', async () => {
    const { container } = renderRoute('/gallery?photoId=p2');
    await screen.findByRole('dialog');
    const { violations } = await axe.run(container, options);
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});
