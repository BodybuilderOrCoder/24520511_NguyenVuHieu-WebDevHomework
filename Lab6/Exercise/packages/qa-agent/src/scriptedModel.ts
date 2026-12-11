import { MockLanguageModelV4 } from 'ai/test';

// Offline, deterministic stand-in for an LLM so `npm run agent` and CI need no API key (Q5). It reads the
// tool results already in the prompt and decides the next call exactly like a model would:
// scan secrets → audit WCAG → propose ONE patch for the first clickable non-interactive element → report.

const usage = { inputTokens: { total: 0, noCache: 0, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 0, text: 0, reasoning: 0 } };

interface ToolResultPart {
  type: 'tool-result';
  toolName: string;
  output: { type: string; value?: unknown };
}
const isToolResult = (part: unknown): part is ToolResultPart =>
  typeof part === 'object' && part !== null && (part as { type?: unknown }).type === 'tool-result';

interface Violation {
  file: string;
  line: number;
  rule: string;
  element: string;
}
function firstClickableDiv(output: ToolResultPart['output'] | undefined): Violation | undefined {
  const value = output?.value as { structured?: { violations?: Violation[] } } | undefined;
  return value?.structured?.violations?.find((v) => v.rule === 'clickable-non-interactive-element');
}

/**
 * Rewrites a complete `<div …>children</div>` (or span) into `<button type="button" …>children</button>`.
 * Both tags change in one edit; an element without its matching closing tag is not patched.
 */
export function buttonPatchFor(element: string) {
  const m = /^<(div|span)\b([^>]*)>([\s\S]*)<\/\1>$/.exec(element);
  if (!m) return null;
  return { search: m[0], replace: `<button type="button"${m[2] ?? ''}>${m[3] ?? ''}</button>` };
}

export function createScriptedQaModel(targetDir: string) {
  const call = (id: string, toolName: string, input: object) => ({
    content: [{ type: 'tool-call' as const, toolCallId: id, toolName, input: JSON.stringify(input) }],
    finishReason: { unified: 'tool-calls' as const, raw: 'tool_use' },
    usage,
    warnings: [],
  });
  const say = (text: string) => ({ content: [{ type: 'text' as const, text }], finishReason: { unified: 'stop' as const, raw: 'end_turn' }, usage, warnings: [] });

  return new MockLanguageModelV4({
    modelId: 'scripted-qa-model',
    provider: 'lab6-offline',
    doGenerate: async ({ prompt }) => {
      const results = prompt.flatMap((m): unknown[] => (Array.isArray(m.content) ? [...m.content] : [])).filter(isToolResult);
      const byTool = (name: string) => results.filter((r) => r.toolName === name).at(-1);

      if (!byTool('scanSecrets')) return call('call-scan', 'scanSecrets', { dir: targetDir });
      if (!byTool('auditWcag')) return call('call-audit', 'auditWcag', { dir: targetDir });

      const patchResult = byTool('applyPatch');
      if (patchResult) {
        return say(
          patchResult.output.type === 'execution-denied'
            ? 'Patch denied by the developer — no file was changed. The clickable <div> remains and is reported for manual review.'
            : 'Patch applied after approval: the clickable <div> is now a native <button type="button">. Re-run auditWcag to confirm.',
        );
      }

      const violation = firstClickableDiv(byTool('auditWcag')?.output);
      const patch = violation && buttonPatchFor(violation.element);
      if (!violation || !patch) return say('No clickable non-interactive elements found; nothing to patch.');
      return call('call-patch', 'applyPatch', { file: violation.file, search: patch.search, replace: patch.replace });
    },
  });
}
