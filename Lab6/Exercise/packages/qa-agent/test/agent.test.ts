import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { createQaTools } from '../src/mcpTools.ts';
import { QA_STEP_LIMIT, createQaAgent } from '../src/qaAgent.ts';

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const toolCall = (id: string, toolName: string, input: object) => ({
  content: [{ type: 'tool-call' as const, toolCallId: id, toolName, input: JSON.stringify(input) }],
  finishReason: { unified: 'tool-calls' as const, raw: 'tool_use' },
  usage,
  warnings: [],
});

async function tempFile(content: string) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'qa-agent-'));
  await writeFile(path.join(root, 'Card.tsx'), content);
  return root;
}
const fakeMcp = { callTool: async () => ({ content: [], isError: false, structuredContent: { clean: true } }) };

describe('Bounded loop (Manifesto 3 / Slide 27)', () => {
  it(`a model that never stops is cut off after exactly ${QA_STEP_LIMIT} steps`, async () => {
    let n = 0;
    const model = new MockLanguageModelV4({ doGenerate: async () => toolCall(`c${n++}`, 'scanSecrets', { dir: 'src' }) });
    const agent = createQaAgent({ model, tools: createQaTools({ client: fakeMcp, root: os.tmpdir() }) });
    const result = await agent.generate({ prompt: 'loop forever' });
    expect(result.steps).toHaveLength(15);
    expect(model.doGenerateCalls).toHaveLength(15);
  });
});

describe('Human-in-the-loop gate on the mutating tool', () => {
  const patch = { file: 'Card.tsx', search: '<div onClick={f}>Like</div>', replace: '<button type="button" onClick={f}>Like</button>' };

  it('applyPatch pauses with a tool-approval-request and writes nothing', async () => {
    const root = await tempFile('<div onClick={f}>Like</div>\n');
    const model = new MockLanguageModelV4({ doGenerate: [toolCall('p1', 'applyPatch', patch)] });
    const agent = createQaAgent({ model, tools: createQaTools({ client: fakeMcp, root }) });
    const result = await agent.generate({ prompt: 'fix it' });
    expect(result.content.map((c) => c.type)).toEqual(['tool-call', 'tool-approval-request']);
    expect(await readFile(path.join(root, 'Card.tsx'), 'utf8')).toBe('<div onClick={f}>Like</div>\n');
  });

  it.each([
    [false, '<div onClick={f}>Like</div>\n'],
    [true, '<button type="button" onClick={f}>Like</button>\n'],
  ])('approved=%s → file is %j', async (approved, expected) => {
    const root = await tempFile('<div onClick={f}>Like</div>\n');
    const done = { content: [{ type: 'text' as const, text: 'done' }], finishReason: { unified: 'stop' as const, raw: 'end_turn' }, usage, warnings: [] };
    const model = new MockLanguageModelV4({ doGenerate: [toolCall('p1', 'applyPatch', patch), done] });
    const agent = createQaAgent({ model, tools: createQaTools({ client: fakeMcp, root }) });
    const first = await agent.generate({ prompt: 'fix it' });
    const request = first.content.find((c) => c.type === 'tool-approval-request');
    if (!request) throw new Error('expected an approval request');
    await agent.generate({
      messages: [
        { role: 'user', content: 'fix it' },
        ...first.responseMessages,
        { role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, approved }] },
      ],
    });
    expect(await readFile(path.join(root, 'Card.tsx'), 'utf8')).toBe(expected);
  });

  it('read-only tools run without approval', async () => {
    const calls: string[] = [];
    const client = { callTool: async ({ name }: { name: string }) => (calls.push(name), { content: [], structuredContent: { clean: true } }) };
    const done = { content: [{ type: 'text' as const, text: 'clean' }], finishReason: { unified: 'stop' as const, raw: 'end_turn' }, usage, warnings: [] };
    const model = new MockLanguageModelV4({ doGenerate: [toolCall('s', 'scanSecrets', { dir: 'x' }), toolCall('a', 'auditWcag', { dir: 'x' }), done] });
    const agent = createQaAgent({ model, tools: createQaTools({ client, root: os.tmpdir() }) });
    const result = await agent.generate({ prompt: 'audit' });
    expect(calls).toEqual(['check_env_leaks', 'audit_wcag_buttons']);
    expect(result.content.some((c) => c.type === 'tool-approval-request')).toBe(false);
  });
});

describe('applyPatch confinement', () => {
  it('refuses paths outside the root, .env files, and ambiguous matches', async () => {
    const root = await tempFile('a a');
    const { applyPatch } = createQaTools({ client: fakeMcp, root });
    const run = (input: { file: string; search: string; replace: string }) =>
      applyPatch.execute?.(input, { toolCallId: 't', messages: [], context: {} } as unknown as Parameters<NonNullable<typeof applyPatch.execute>>[1]);
    await expect(run({ file: '../outside.txt', search: 'a', replace: 'b' })).rejects.toThrow('outside the repository root');
    await expect(run({ file: '.env', search: 'a', replace: 'b' })).rejects.toThrow('may not be modified');
    await expect(run({ file: 'Card.tsx', search: 'a', replace: 'b' })).rejects.toThrow('exactly once');
  });
});
