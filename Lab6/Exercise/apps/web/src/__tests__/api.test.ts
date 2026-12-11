import { ApiError, createPost, fetchPosts, signUpload, uploadAvatar } from '../lib/api';
import { jsonResponse, makePost } from './fixtures';

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe('API client (Challenge D: response.ok + schema validation)', () => {
  it('throws ApiError with the server message and status on HTTP 401 instead of parsing the body as data', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Missing token' }, 401));
    await expect(signUpload({ mimeType: 'image/png', size: 1 }, 't')).rejects.toEqual(new ApiError(401, 'Missing token'));
  });

  it('throws on HTTP 500 with a non-JSON body', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => Promise.reject(new SyntaxError('x')) } as unknown as Response);
    await expect(fetchPosts()).rejects.toMatchObject({ status: 500, message: 'HTTP 500' });
  });

  it('drops malformed posts but keeps the valid ones', async () => {
    fetchMock.mockResolvedValue(jsonResponse([makePost(1), { _id: 'x', mediaUrl: 'javascript:alert(1)' }, makePost(2)]));
    expect((await fetchPosts()).map((p) => p._id)).toEqual(['post-1', 'post-2']);
  });

  it('rejects a 200 sign response that does not match the contract', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ uploadUrl: 'nope' }));
    await expect(signUpload({ mimeType: 'image/png', size: 1 }, 't')).rejects.toThrow();
  });

  it('sends JSON with Content-Type and the Bearer token', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePost(3), 201));
    await createPost({ caption: 'c', mediaUrl: 'http://cdn.test/x.png' }, 'id-token');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    expect(url).toBe('http://api.test/api/v2/posts');
    expect(headers.get('Authorization')).toBe('Bearer id-token');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('sends native FormData for the avatar with NO manual Content-Type (browser sets the boundary)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ avatarUrl: 'http://cdn.test/avatars/u.png?v=1' }, 201));
    const form = new FormData();
    form.append('avatar', new File([new Uint8Array(4)], 'a.png', { type: 'image/png' }));
    await uploadAvatar(form, 'id-token');
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe(form);
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
  });

  it('passes the AbortSignal through so an unmounted feed cancels its request', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    const controller = new AbortController();
    await fetchPosts(controller.signal);
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBe(controller.signal);
  });
});
