import { CATEGORIES } from '../data/photos.js';

const OPTIONS = [{ slug: null, label: 'All' }, ...CATEGORIES];

/** Toggle-button group; the pressed state comes from the URL, not from local state. */
export default function CategoryFilter({ active = null, onSelect }) {
  return (
    <nav aria-label="Photo categories">
      <ul className="filter-list">
        {OPTIONS.map(({ slug, label }) => (
          <li key={label}>
            <button
              type="button"
              className="filter-button"
              aria-pressed={active === slug}
              onClick={() => onSelect(slug)}
            >
              {label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
