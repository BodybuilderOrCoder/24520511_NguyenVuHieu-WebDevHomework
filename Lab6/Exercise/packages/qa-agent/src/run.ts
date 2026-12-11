// `npm run agent` — Exercise 2.2 / Sprint 3 bounded self-healing QA loop with a human approval gate.
//   --approve | --deny   answer the approval prompt non-interactively (evidence runs)
//   --evidence <file>    write the transcript as JSON
// Real model: set QA_AGENT_MODEL (AI Gateway id, e.g. "anthropic/<current model id>") and AI_GATEWAY_API_KEY.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import type { LanguageModel, ModelMessage } from 'ai';
import { connectAuditServer, createQaTools } from './mcpTools.ts';
import { QA_STEP_LIMIT, createQaAgent } from './qaAgent.ts';
import { createScriptedQaModel } from './scriptedModel.ts';

export const exerciseRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const DEMO_DIR = '.tmp/qa-demo';

/** Planted legacy component (Slide 8: clickable div.post__option) the agent should find and fix. */
export async function prepareDemo(root = exerciseRoot) {
  const dir = path.join(root, DEMO_DIR);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, 'LegacyPostOption.tsx'),
    `export function LegacyPostOption({ onLike }: { onLike: () => void }) {\n  return <div className="post__option" onClick={onLike}>Like</div>;\n}\n`,
  );
  return { dir: DEMO_DIR, file: path.join(dir, 'LegacyPostOption.tsx') };
}

type Decide = (request: { toolName: string; input: unknown }) => Promise<boolean>;

export async function runQaAgent({ root = exerciseRoot, model, decide, log = console.log }: { root?: string; model?: LanguageModel; decide: Decide; log?: (line: string) => void }) {
  const demo = await prepareDemo(root);
  const client = await connectAuditServer(root);
  const transcript: object[] = [];
  try {
    const agent = createQaAgent({ model: model ?? createScriptedQaModel(demo.dir), tools: createQaTools({ client, root }) });
    let messages: ModelMessage[] = [{ role: 'user', content: `Audit ${demo.dir} and fix what you can.` }];

    for (let round = 1; round <= 3; round += 1) {
      const result = await agent.generate({ messages });
      for (const step of result.steps) {
        for (const part of step.content) {
          if (part.type === 'tool-call') log(`  → ${part.toolName}(${JSON.stringify(part.input)})`);
          if (part.type === 'tool-result') log(`  ← ${part.toolName}: ${JSON.stringify(part.output).slice(0, 160)}`);
          if (part.type === 'text' && part.text) log(`  ✎ ${part.text}`);
        }
      }
      transcript.push({ round, steps: result.steps.length, finishReason: result.finishReason, content: result.content });
      // AI SDK 7: `result.response.messages` holds only the LAST step; `responseMessages` holds the whole turn.
      // Resuming with the last step alone drops the earlier tool results and the agent re-does its audit.
      messages = [...messages, ...result.responseMessages];

      const requests = result.content.filter((p) => p.type === 'tool-approval-request');
      if (requests.length === 0) break;
      const responses = [];
      for (const request of requests) {
        const approved = await decide({ toolName: request.toolCall.toolName, input: request.toolCall.input });
        log(`  ⏸ approval for ${request.toolCall.toolName}: ${approved ? 'APPROVED' : 'DENIED'} by developer`);
        responses.push({ type: 'tool-approval-response' as const, approvalId: request.approvalId, approved });
      }
      messages.push({ role: 'tool', content: responses });
    }
    return { transcript, file: await readFile(demo.file, 'utf8'), stepLimit: QA_STEP_LIMIT };
  } finally {
    await client.close();
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const evidenceIndex = args.indexOf('--evidence');
  const evidencePath = evidenceIndex >= 0 ? args[evidenceIndex + 1] : undefined;
  const modelId = process.env.QA_AGENT_MODEL;
  if (modelId && !process.env.AI_GATEWAY_API_KEY) throw new Error('QA_AGENT_MODEL is set but AI_GATEWAY_API_KEY is missing');

  const decide: Decide = async ({ toolName, input }) => {
    if (args.includes('--approve')) return true;
    if (args.includes('--deny')) return false;
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await rl.question(`\nApply ${toolName}?\n${JSON.stringify(input, null, 2)}\n[y/N] `);
    rl.close();
    return answer.trim().toLowerCase() === 'y';
  };

  // `||`, not `??`: .env.example ships `QA_AGENT_MODEL=` (empty string) for the offline default.
  console.log(`QA agent · model: ${modelId || 'offline scripted model'} · stopWhen: isStepCount(${QA_STEP_LIMIT}) · applyPatch: user-approval`);
  const result = await runQaAgent(modelId ? { model: modelId, decide } : { decide });
  console.log(`\nFinal ${path.join('.tmp', 'qa-demo', 'LegacyPostOption.tsx')}:\n${result.file}`);
  if (evidencePath) {
    await mkdir(path.dirname(path.resolve(exerciseRoot, evidencePath)), { recursive: true });
    await writeFile(path.resolve(exerciseRoot, evidencePath), `${JSON.stringify(result, null, 2)}\n`);
    console.log(`Transcript written to ${evidencePath}`);
  }
}
