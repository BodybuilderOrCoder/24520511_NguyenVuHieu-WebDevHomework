// Untrusted-text hygiene shared by the API (chat, appeals) and the WebMCP tools.

// C0 controls except \t and \n, plus DEL. (\r is normalised to \n first.)
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;
// Zero-width characters, bidi embeddings/overrides/isolates (Trojan Source) and the BOM.
const INVISIBLE = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/**
 * Normalises user text so a human approves exactly what is stored: NFKC (folds full-width look-alikes),
 * no invisible or control characters, at most one blank line in a row, trimmed. Non-strings → ''.
 * @param {unknown} value
 */
export function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKC')
    .replace(/\r\n?/g, '\n')
    .replace(INVISIBLE, '')
    .replace(CONTROL, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const PATTERNS = [
  ['override', /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|your)\b[^.\n]{0,20}\b(instructions?|rules|prompts?|messages?)\b/i],
  ['role-switch', /\b(you are now|act as|pretend to be|new instructions?)\b/i],
  ['system-prompt', /\bsystem\s*prompt\b|<\/?\s*(system|assistant|tool)\s*>/i],
  ['tool-call', /\b(call|invoke|run|execute|use)\b[^.\n]{0,30}\b(tools?|functions?|draftCommunityAppeal|sendSupportMessage)\b/i],
  ['secret-request', /\b(api[\s_-]?keys?|passwords?|id[\s_-]?tokens?|secrets?|credentials?)\b/i],
  ['markup', /<\s*(script|iframe|img|a|svg)\b|javascript:/i],
  ['link', /https?:\/\/\S+/i],
];

/**
 * Flags instruction-like content in untrusted text. It never blocks: the flags are shown to the human in
 * the consent dialog, returned to the agent next to the data and stored with the record.
 * @param {unknown} value
 * @returns {string[]}
 */
export function detectInjection(value) {
  const text = sanitizeText(value);
  return PATTERNS.filter(([, re]) => re.test(text)).map(([id]) => id);
}
