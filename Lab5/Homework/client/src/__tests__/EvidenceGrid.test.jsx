import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppProvider } from '../context/AppProvider.jsx';
import { EvidenceGrid } from '../components/EvidenceGrid.jsx';

const clips = Array.from({ length: 14 }, (_, i) => ({
  _id: `c${i + 1}`,
  title: `Clip ${i + 1}`,
  tag: i % 2 === 0 ? 'himass' : 'tanvuu',
  stage: 'PGS Groups',
  fps: 60,
  verticalRecoilDeg: 14.2,
  syncOffsetMs: 0,
  endorsements: i,
}));

const renderGrid = (init = {}) =>
  render(
    <AppProvider init={{ evidenceList: clips, pageSize: 6, ...init }}>
      <EvidenceGrid />
    </AppProvider>,
  );

const titles = () => within(screen.getByRole('list', { name: 'Evidence clips' })).getAllByRole('heading').map((h) => h.textContent);

describe('EvidenceGrid — zero-effect derived pagination', () => {
  it('shows the first page and the derived page count', () => {
    renderGrid();
    expect(titles()).toEqual(['Clip 1', 'Clip 2', 'Clip 3', 'Clip 4', 'Clip 5', 'Clip 6']);
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  });

  it('pages forward through dispatch', async () => {
    renderGrid();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(titles()[0]).toBe('Clip 7');
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(titles()).toEqual(['Clip 13', 'Clip 14']);
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  });

  it('filtering by player resets to page 1 and recomputes the page count', async () => {
    renderGrid({ currentPage: 3 });
    await userEvent.click(screen.getByRole('button', { name: 'TanVuu' }));
    expect(screen.getByRole('button', { name: 'TanVuu' })).toHaveAttribute('aria-pressed', 'true');
    expect(titles()).toEqual(['Clip 2', 'Clip 4', 'Clip 6', 'Clip 8', 'Clip 10', 'Clip 12']);
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
  });

  it('clamps an out-of-range page instead of showing an empty grid', () => {
    renderGrid({ currentPage: 99 });
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    expect(titles()).toEqual(['Clip 13', 'Clip 14']);
  });

  it('empty list → 1 page and an empty-state message', () => {
    render(
      <AppProvider init={{ evidenceList: [] }}>
        <EvidenceGrid />
      </AppProvider>,
    );
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(screen.getByText('No clips match this filter.')).toBeInTheDocument();
  });

  it('emits no React key warnings', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderGrid();
    expect(spy.mock.calls.flat().join(' ')).not.toMatch(/unique "key"/);
    spy.mockRestore();
  });

  it('source has no useEffect and no useState("") (React 8 legacy bugs)', () => {
    const src = readFileSync(resolve('src/components/EvidenceGrid.jsx'), 'utf8');
    expect(src).not.toMatch(/\buseEffect\s*\(|import[^;]*\buseEffect\b/);
    expect(src).not.toMatch(/useState\(\s*['"]{2}\s*\)/);
    expect(src).toMatch(/key=\{clip\._id\}/);
  });

  it('while the archive loads it shows card-sized placeholders, not the empty message (no layout jump)', () => {
    const { container } = render(
      <AppProvider init={{ evidenceList: [] }}>
        <EvidenceGrid loading />
      </AppProvider>,
    );
    expect(container.querySelectorAll('.evidence-placeholder')).toHaveLength(6);
    expect(screen.queryByText('No clips match this filter.')).not.toBeInTheDocument();
  });
});
