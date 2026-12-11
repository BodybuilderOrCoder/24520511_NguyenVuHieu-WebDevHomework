import { ThumbsUp } from 'lucide-react';
import { memo } from 'react';

/** Presentational card. `memo` keeps unchanged cards still when one clip's counter updates. */
export const EvidenceCard = memo(function EvidenceCard({ clip }) {
  return (
    <li className="evidence-card">
      <article>
        <h3>{clip.title}</h3>
        <p className="evidence-meta">
          <span className={`tag tag-${clip.tag}`}>{clip.tag === 'himass' ? 'Himass' : 'TanVuu'}</span>
          <span>{clip.stage}</span>
        </p>
        <dl className="evidence-stats">
          <div>
            <dt>FPS</dt>
            <dd>{clip.fps}</dd>
          </div>
          <div>
            <dt>Recoil</dt>
            <dd>{clip.verticalRecoilDeg}°</dd>
          </div>
          <div>
            <dt>Sync</dt>
            <dd>{clip.syncOffsetMs} ms</dd>
          </div>
        </dl>
        <p className="evidence-endorse">
          <ThumbsUp aria-hidden="true" size={16} /> {clip.endorsements} endorsements
        </p>
      </article>
    </li>
  );
});
