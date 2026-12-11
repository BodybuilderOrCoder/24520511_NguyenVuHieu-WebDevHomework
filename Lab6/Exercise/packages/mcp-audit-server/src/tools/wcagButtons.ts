import path from 'node:path';
import ts from 'typescript';
import { readText, resolveInsideRoot, toPosix, walkFiles } from '../lib/files.ts';

export interface WcagViolation {
  file: string;
  line: number;
  rule: 'clickable-non-interactive-element' | 'role-button-not-native' | 'button-without-accessible-name' | 'toggle-without-aria-pressed';
  element: string;
}

const NON_INTERACTIVE = new Set(['div', 'span', 'li', 'p', 'section', 'article', 'img', 'td', 'tr', 'header', 'footer', 'main', 'figure', 'label']);
const TOGGLE_HANDLER = /set\w+\(\s*(?:\(?\s*\w+\s*\)?\s*=>\s*!\s*\w+|!\s*\w+)\s*\)/;

type JsxOpening = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

function attributes(node: JsxOpening) {
  const map = new Map<string, ts.JsxAttribute>();
  for (const prop of node.attributes.properties) {
    if (ts.isJsxAttribute(prop)) map.set(prop.name.getText(), prop);
  }
  return map;
}

const stringValue = (attr: ts.JsxAttribute | undefined) =>
  attr?.initializer && ts.isStringLiteral(attr.initializer) ? attr.initializer.text : undefined;

/** A child gives the button a name if it is non-blank text or an expression (unknown text at runtime). */
function hasTextContent(element: ts.JsxElement): boolean {
  return element.children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0;
    if (ts.isJsxExpression(child)) return child.expression !== undefined;
    if (ts.isJsxElement(child)) {
      const tag = child.openingElement.tagName.getText();
      if (tag === 'svg' || /Icon$/.test(tag)) return false;
      return hasTextContent(child);
    }
    return false;
  });
}

function auditSource(fileName: string, source: string): Omit<WcagViolation, 'file'>[] {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: Omit<WcagViolation, 'file'>[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(sf);
      const attrs = attributes(node);
      const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
      // Report the WHOLE element (opening tag → closing tag) when it is short, so a fixer can rewrite both
      // tags in one edit; a lone opening tag would invite a patch that leaves a mismatched </div>.
      const whole = ts.isJsxOpeningElement(node) && ts.isJsxElement(node.parent) ? node.parent : node;
      const element = whole.getText(sf).replace(/\s+/g, ' ').slice(0, 200);

      if ((NON_INTERACTIVE.has(tag) || (tag === 'a' && !attrs.has('href'))) && attrs.has('onClick')) {
        out.push({ line, rule: 'clickable-non-interactive-element', element });
      }
      if (tag !== 'button' && /^[a-z]/.test(tag) && stringValue(attrs.get('role')) === 'button') {
        out.push({ line, rule: 'role-button-not-native', element });
      }
      if (tag === 'button') {
        const named = attrs.has('aria-label') || attrs.has('aria-labelledby') || attrs.has('title');
        const parent = node.parent;
        const textual = ts.isJsxOpeningElement(node) && ts.isJsxElement(parent) && hasTextContent(parent);
        if (!named && !textual) out.push({ line, rule: 'button-without-accessible-name', element });

        const onClick = attrs.get('onClick')?.initializer?.getText(sf) ?? '';
        const stateful = attrs.has('aria-pressed') || attrs.has('aria-expanded') || attrs.has('aria-checked');
        if (TOGGLE_HANDLER.test(onClick) && !stateful) out.push({ line, rule: 'toggle-without-aria-pressed', element });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

export async function auditWcagButtons(root: string, dir: string) {
  const target = await resolveInsideRoot(root, dir);
  const violations: WcagViolation[] = [];
  let scannedFiles = 0;
  for await (const file of walkFiles(target, (name) => /\.(?:jsx|tsx)$/.test(name) && !/\.test\.[jt]sx$/.test(name))) {
    const text = await readText(file);
    if (text === null) continue;
    scannedFiles += 1;
    const rel = toPosix(path.relative(root, file));
    for (const v of auditSource(file, text)) violations.push({ file: rel, ...v });
  }
  return { scannedFiles, violations, clean: violations.length === 0 };
}
