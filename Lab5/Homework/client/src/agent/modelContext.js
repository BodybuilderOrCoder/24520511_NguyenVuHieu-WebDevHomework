/**
 * WebMCP adapter. The API is still moving (Q3/Q4 in TASK_DECOMPOSITION.md):
 *  - current Chrome docs: `document.modelContext.registerTool(tool, { signal })`, removal by aborting the signal;
 *  - Lab 5 slides / earlier W3C draft: `navigator.modelContext.registerTool(tool)` + `unregisterTool(name)`.
 * Both are supported so the same hooks work in either browser build; nothing happens when neither exists.
 */
export function getModelContext() {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext;
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator) return navigator.modelContext;
  return null;
}

const warn = (tool, err) => console.warn(`[webmcp] ${tool.name} not registered: ${err.message}`);

/**
 * Registers tools and returns the teardown for useEffect.
 * @param {Array<{ name: string }>} tools
 */
export function registerTools(tools) {
  const modelContext = getModelContext();
  if (!modelContext) return () => {};
  const controller = new AbortController();
  for (const tool of tools) {
    try {
      // May return a promise in Chrome; a registration error must never break the human UI.
      Promise.resolve(modelContext.registerTool(tool, { signal: controller.signal })).catch((err) => warn(tool, err));
    } catch (err) {
      warn(tool, err);
    }
  }
  return () => {
    controller.abort();
    for (const tool of tools) {
      try {
        modelContext.unregisterTool?.(tool.name);
      } catch {
        // already removed through the abort signal
      }
    }
  };
}
