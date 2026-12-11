/**
 * Parses a Playwright MCP `browser_snapshot` (ARIA snapshot YAML) and reports interactive roles without an
 * accessible name — the same check a screen reader user would hit, without screenshots or vision tokens.
 */
export interface SnapshotReport {
  buttons: number;
  unnamedButtons: string[];
  images: number;
  unnamedImages: string[];
  pressedToggles: number;
  headings: string[];
}

const NAMED = /^- (\w+) "([^"]+)"/;

export function auditAriaSnapshot(snapshot: string): SnapshotReport {
  const report: SnapshotReport = { buttons: 0, unnamedButtons: [], images: 0, unnamedImages: [], pressedToggles: 0, headings: [] };
  for (const raw of snapshot.split('\n')) {
    const line = raw.trim();
    const role = /^- (\w+)/.exec(line)?.[1];
    if (!role) continue;
    const named = NAMED.exec(line);
    if (role === 'button') {
      report.buttons += 1;
      if (!named) report.unnamedButtons.push(line);
      if (/\[pressed(=\w+)?\]/.test(line)) report.pressedToggles += 1;
    } else if (role === 'img') {
      report.images += 1;
      if (!named) report.unnamedImages.push(line);
    } else if (role === 'heading' && named?.[2]) {
      report.headings.push(named[2]);
    }
  }
  return report;
}
