import { RegisterSchema, SignInSchema } from '../types/auth';
import { PostSchema } from '../types/post';
import { EvidenceFileSchema } from '../types/upload';
import { makePost } from './fixtures';

describe('PostSchema runtime boundary', () => {
  it('accepts the API wire format', () => {
    expect(PostSchema.safeParse(makePost(1)).success).toBe(true);
  });
  it.each([
    ['non-URL media', { mediaUrl: 'not a url' }],
    ['javascript: URL', { mediaUrl: 'javascript:alert(1)' }],
    ['non-ISO date', { createdAt: 'yesterday' }],
    ['empty id', { _id: '' }],
  ])('rejects %s', (_label, patch) => {
    expect(PostSchema.safeParse({ ...makePost(1), ...patch }).success).toBe(false);
  });
});

describe('auth payload schemas (Ex 0.1)', () => {
  it('validates sign-in credentials', () => {
    expect(SignInSchema.safeParse({ email: 'a@b.co', password: 'longenough' }).success).toBe(true);
    expect(SignInSchema.safeParse({ email: 'nope', password: 'short' }).error?.issues.map((i) => i.path[0])).toEqual(['email', 'password']);
  });
  it('requires a 2–40 character display name to register', () => {
    expect(RegisterSchema.safeParse({ email: 'a@b.co', password: 'longenough', displayName: ' A ' }).success).toBe(false);
    expect(RegisterSchema.safeParse({ email: 'a@b.co', password: 'longenough', displayName: 'Alice' }).success).toBe(true);
  });
});

describe('EvidenceFileSchema (client tier of the two-tier guard)', () => {
  const file = (bytes: number, type: string) => new File([new Uint8Array(bytes)], 'f', { type });
  it('accepts jpeg/png/webp up to 5 MB', () => {
    expect(EvidenceFileSchema.safeParse(file(5 * 1024 * 1024, 'image/webp')).success).toBe(true);
  });
  it('rejects > 5 MB, svg, gif and empty files', () => {
    expect(EvidenceFileSchema.safeParse(file(5 * 1024 * 1024 + 1, 'image/png')).success).toBe(false);
    expect(EvidenceFileSchema.safeParse(file(10, 'image/svg+xml')).success).toBe(false);
    expect(EvidenceFileSchema.safeParse(file(10, 'image/gif')).success).toBe(false);
    expect(EvidenceFileSchema.safeParse(file(0, 'image/png')).success).toBe(false);
  });
});
