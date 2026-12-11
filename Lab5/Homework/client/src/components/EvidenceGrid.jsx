import { useMemo } from 'react';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { EvidenceCard } from './EvidenceCard.jsx';

export const PLAYER_FILTERS = [
  { tag: '', label: 'All players' },
  { tag: 'himass', label: 'Himass' },
  { tag: 'tanvuu', label: 'TanVuu' },
];

/**
 * Ex 0.2 — every view value below is derived during render. No useEffect copies a slice into state,
 * so there is never an intermediate render showing a stale page.
 */
/** @param {{ loading?: boolean }} props — App's archive request is still in flight. */
export function EvidenceGrid({ loading = false }) {
  const { evidenceList, filterTag, currentPage, pageSize } = useAppState();
  const dispatch = useAppDispatch();

  // useMemo: filtering walks the whole archive; slicing below is O(pageSize) and needs no memo.
  const filtered = useMemo(
    () => (filterTag ? evidenceList.filter((clip) => clip.tag === filterTag) : evidenceList),
    [evidenceList, filterTag],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(currentPage, totalPages); // clamp when a filter shrinks the list
  const start = (page - 1) * pageSize;
  const visibleItems = filtered.slice(start, start + pageSize);

  return (
    <section className="evidence-container" aria-labelledby="evidence-heading">
      <h2 id="evidence-heading">Evidence archive</h2>

      <nav className="filter-bar" aria-label="Filter by player">
        {PLAYER_FILTERS.map(({ tag, label }) => (
          <button
            key={tag || 'all'}
            type="button"
            aria-pressed={filterTag === tag}
            onClick={() => dispatch({ type: 'SET_FILTER', tag })}
          >
            {label}
          </button>
        ))}
      </nav>

      {loading && evidenceList.length === 0 ? (
        // Placeholders with the card's size while the archive loads, so the pager below never jumps (CLS).
        <ul className="grid-layout" aria-hidden="true">
          {Array.from({ length: pageSize }, (_, i) => (
            // eslint-disable-next-line react/no-array-index-key -- static placeholders
            <li key={i} className="evidence-card evidence-placeholder" />
          ))}
        </ul>
      ) : visibleItems.length === 0 ? (
        <p className="empty-state">No clips match this filter.</p>
      ) : (
        <ul className="grid-layout" aria-label="Evidence clips">
          {visibleItems.map((clip) => (
            <EvidenceCard key={clip._id} clip={clip} />
          ))}
        </ul>
      )}

      <nav className="pager" aria-label="Pagination">
        <button
          type="button"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => dispatch({ type: 'SET_PAGE', page: page - 1 })}
        >
          ‹
        </button>
        <output aria-live="polite">
          Page {page} of {totalPages}
        </output>
        <button
          type="button"
          aria-label="Next page"
          disabled={page >= totalPages}
          onClick={() => dispatch({ type: 'SET_PAGE', page: page + 1 })}
        >
          ›
        </button>
      </nav>
    </section>
  );
}
