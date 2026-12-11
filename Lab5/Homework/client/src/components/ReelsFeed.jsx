import { PLAYERS, STAGES, ZONE_IDS, ZONES } from '@lab5hw/shared/telemetry';
import { useId, useMemo } from 'react';
import { useAppDispatch, useAppState } from '../context/appContexts.js';
import { useAuthUser } from '../hooks/useAuthUser.js';
import { ReelCard } from './ReelCard.jsx';

const PLAYER_LABEL = { himass: 'Himass', tanvuu: 'TanVuu' };

/** HW1 filter bar. Every control writes to the reducer; nothing here stores a filtered copy. */
function ReelsToolbar({ filter, shown, total }) {
  const dispatch = useAppDispatch();
  const id = useId();
  const set = (key) => (value) => dispatch({ type: 'SET_REEL_FILTER', key, value });
  return (
    <search className="reels-toolbar" aria-label="Filter reels">
      <fieldset className="toolbar-group">
        <legend className="visually-hidden">Player</legend>
        {['', ...PLAYERS].map((player) => (
          <button key={player || 'all'} type="button" aria-pressed={filter.player === player} onClick={() => set('player')(player)}>
            {player ? PLAYER_LABEL[player] : 'All'}
          </button>
        ))}
      </fieldset>
      <label htmlFor={`${id}-stage`}>Stage</label>
      <select id={`${id}-stage`} value={filter.stage} onChange={(e) => set('stage')(e.target.value)}>
        <option value="">All stages</option>
        {STAGES.map((stage) => (
          <option key={stage}>{stage}</option>
        ))}
      </select>
      <label htmlFor={`${id}-zone`}>Server zone</label>
      <select id={`${id}-zone`} value={filter.zone} onChange={(e) => set('zone')(e.target.value)}>
        <option value="">All zones</option>
        {ZONE_IDS.map((zone) => (
          <option key={zone} value={zone}>
            {zone} — {ZONES[zone].label}
          </option>
        ))}
      </select>
      <output className="toolbar-count">
        {shown} of {total} reels
      </output>
    </search>
  );
}

/**
 * Ex 1.1 vertical 100dvh snap feed + HW1 zero-effect filtering. role="feed" lets screen readers page
 * through the articles; a feed may only contain articles, so its heading sits just outside it.
 */
export function ReelsFeed() {
  const { evidenceList, reelFilter, signatures } = useAppState();
  const { user } = useAuthUser();
  const uid = user?.uid ?? null;
  const { player, stage, zone } = reelFilter;

  // Derived during render: no effect, no second copy of the list in state.
  const visible = useMemo(
    () => evidenceList.filter((c) => (!player || c.tag === player) && (!stage || c.stage === stage) && (!zone || c.zone === zone)),
    [evidenceList, player, stage, zone],
  );
  const signedIds = signatures.uid === uid ? signatures.reelIds : [];

  return (
    <>
      <h2 id="reels-heading" className="visually-hidden">
        Handcam reels
      </h2>
      <ReelsToolbar filter={reelFilter} shown={visible.length} total={evidenceList.length} />
      {visible.length === 0 ? (
        <p className="empty-state reels-empty">No reels match these filters.</p>
      ) : (
        <section className="reels-feed" role="feed" aria-labelledby="reels-heading" aria-busy="false">
          {visible.map((clip) => (
            <ReelCard key={clip._id} clip={clip} uid={uid} signed={signedIds.includes(clip._id)} />
          ))}
        </section>
      )}
    </>
  );
}
