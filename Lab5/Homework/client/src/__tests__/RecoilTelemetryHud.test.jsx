import { render, screen } from '@testing-library/react';
import { calcZoneDelta, ZONES } from '@lab5hw/shared/telemetry';
import { RecoilTelemetryHud } from '../components/RecoilTelemetryHud.jsx';

const hud = (telemetry, zone = 'SEA') => render(<RecoilTelemetryHud telemetry={telemetry} zone={zone} />);

describe('RecoilTelemetryHud (Slide 30)', () => {
  it.each([
    [60, 'NOMINAL'],
    [59.4, 'NOMINAL'],
    [57.9, 'MARGINAL'],
    [54, 'DESYNC'],
  ])('fps %s → %s badge', (fps, badge) => {
    hud({ fps, verticalRecoilDeg: 14.2, syncOffsetMs: 0 });
    expect(screen.getByText(badge)).toHaveClass(`hud-${badge.toLowerCase()}`);
  });

  it('shows fps, recoil, sync and the regional variance against the zone baseline', () => {
    hud({ fps: 60, verticalRecoilDeg: 14.6, syncOffsetMs: 12 }, 'KR');
    const region = screen.getByRole('region', { name: 'Recoil telemetry' });
    expect(region).toHaveTextContent('60 fps');
    expect(region).toHaveTextContent('recoil 14.6°');
    expect(region).toHaveTextContent('sync 12 ms');
    const delta = calcZoneDelta(14.6, 'KR');
    expect(region).toHaveTextContent(`+${delta.toFixed(1)}° vs KR baseline ${ZONES.KR.baselineRecoilDeg.toFixed(1)}°`);
  });

  it('a negative variance keeps its sign and an unknown zone shows no variance', () => {
    const { unmount } = hud({ fps: 60, verticalRecoilDeg: 13.8, syncOffsetMs: 0 }, 'SEA');
    expect(screen.getByText(/−0\.2° vs SEA baseline/)).toBeInTheDocument();
    unmount();
    hud({ fps: 60, verticalRecoilDeg: 13.8, syncOffsetMs: 0 }, 'MARS');
    expect(screen.queryByText(/baseline/)).not.toBeInTheDocument();
  });
});
