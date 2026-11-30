import { useAppState } from '../context/appContexts.js';
import { ReelCard } from './ReelCard.jsx';

/** Ex 1.1 — vertical 100dvh snap feed. role="feed" lets screen readers page through the articles. */
export function ReelsFeed() {
  const { evidenceList } = useAppState();
  return (
    <section className="reels-feed" role="feed" aria-labelledby="reels-heading" aria-busy="false">
      <h2 id="reels-heading" className="visually-hidden">
        Handcam reels
      </h2>
      {evidenceList.map((clip) => (
        <ReelCard key={clip._id} clip={clip} />
      ))}
    </section>
  );
}
