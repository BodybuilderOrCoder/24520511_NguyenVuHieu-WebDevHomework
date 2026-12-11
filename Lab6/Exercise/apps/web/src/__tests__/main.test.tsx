import { readFileSync } from 'node:fs';
import path from 'node:path';

describe('main.tsx (Ex 0.1 React 19 root)', () => {
  it('throws a clear error when #root is missing instead of mounting into null', async () => {
    document.body.innerHTML = '';
    vi.resetModules();
    vi.doMock('../App', () => ({ default: () => null }));
    await expect(import('../main')).rejects.toThrow('Root container missing');
  });

  it('mounts with createRoot inside StrictMode and never uses ReactDOM.render', async () => {
    document.body.innerHTML = '<div id="root"></div>';
    vi.resetModules();
    const render = vi.fn();
    const createRoot = vi.fn(() => ({ render }));
    vi.doMock('react-dom/client', () => ({ createRoot }));
    vi.doMock('../App', () => ({ default: () => null }));
    await import('../main');
    expect(createRoot).toHaveBeenCalledWith(document.getElementById('root'));
    expect(render).toHaveBeenCalledTimes(1);
    const source = readFileSync(path.join(process.cwd(), 'src/main.tsx'), 'utf8');
    expect(source).not.toMatch(/ReactDOM\.render\s*\(/);
  });
});
