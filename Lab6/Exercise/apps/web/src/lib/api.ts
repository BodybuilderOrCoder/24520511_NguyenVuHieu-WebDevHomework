import { z } from 'zod';
import { type Post, PostSchema, type Story, StorySchema } from '../types/post';
import { AvatarResponseSchema, type SignResponse, SignResponseSchema } from '../types/upload';
import { env } from './env';

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const ErrorBodySchema = z.object({ error: z.string() });

interface RequestOptions {
  method?: 'GET' | 'POST';
  token?: string;
  json?: unknown;
  body?: FormData;
  signal?: AbortSignal;
}

/** Every response is checked for `ok` before parsing (Challenge D) and parsed with Zod (no `as` casts). */
async function request(path: string, { method = 'GET', token, json, body, signal }: RequestOptions = {}): Promise<unknown> {
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  // JSON bodies get a Content-Type; FormData bodies must NOT — the browser adds the multipart boundary.
  if (json !== undefined) headers.set('Content-Type', 'application/json');
  const init: RequestInit = { method, headers };
  if (json !== undefined) init.body = JSON.stringify(json);
  else if (body) init.body = body;
  if (signal) init.signal = signal;

  const res = await fetch(`${env.VITE_API_URL}${path}`, init);
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = ErrorBodySchema.safeParse(data);
    throw new ApiError(res.status, parsed.success ? parsed.data.error : `HTTP ${res.status}`);
  }
  return data;
}

/** Keeps every valid item and drops malformed ones instead of failing the whole list. */
function parseList<T>(data: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(data)) throw new ApiError(502, 'Expected a list from the API');
  return data.flatMap((item: unknown) => {
    const parsed = schema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export const fetchPosts = async (signal?: AbortSignal): Promise<Post[]> =>
  parseList(await request('/api/v2/posts', signal ? { signal } : {}), PostSchema);

export const fetchStories = async (signal?: AbortSignal): Promise<Story[]> =>
  parseList(await request('/api/v2/stories', signal ? { signal } : {}), StorySchema);

export const signUpload = async (input: { mimeType: string; size: number }, token: string): Promise<SignResponse> =>
  SignResponseSchema.parse(await request('/api/v2/media/sign', { method: 'POST', token, json: input }));

export const createPost = async (input: { caption: string; mediaUrl: string }, token: string): Promise<Post> =>
  PostSchema.parse(await request('/api/v2/posts', { method: 'POST', token, json: input }));

/** Native FormData straight from the <form> (Ex 0.2) — no Node `form-data`, no manual boundary header. */
export const uploadAvatar = async (form: FormData, token: string) =>
  AvatarResponseSchema.parse(await request('/api/v2/users/me/avatar', { method: 'POST', token, body: form })).avatarUrl;
