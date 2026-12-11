import { describe, expect, it } from 'vitest';
import { auditAriaSnapshot } from '../src/snapshotAudit.ts';

describe('auditAriaSnapshot', () => {
  it('counts named / unnamed buttons and images and pressed toggles', () => {
    const report = auditAriaSnapshot(
      [
        '- heading "Evidence feed" [level=2] [ref=e10]',
        '- button "Like evidence from A" [pressed] [ref=e11]',
        '- button "Verify evidence from A" [ref=e12]',
        '- button [ref=e13]',
        '- img "Evidence posted by A" [ref=e14]',
        '- img [ref=e15]',
      ].join('\n'),
    );
    expect(report).toMatchObject({ buttons: 3, images: 2, pressedToggles: 1, headings: ['Evidence feed'] });
    expect(report.unnamedButtons).toEqual(['- button [ref=e13]']);
    expect(report.unnamedImages).toEqual(['- img [ref=e15]']);
  });
});
