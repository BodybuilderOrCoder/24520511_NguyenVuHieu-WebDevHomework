import { z } from 'zod';

// Slide 23 contract, written with the Zod v4 top-level formats (`z.url()`, `z.iso.datetime()`) — the
// slide's `z.string().url()` / `.datetime()` method forms are deprecated in v4 (Q4).
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url({ protocol: /^https?$/ }),
  createdAt: z.iso.datetime(),
});
export type Post = z.infer<typeof PostSchema>;

export const StorySchema = z.object({
  _id: z.string().min(1),
  player: z.string().min(1),
  headline: z.string().min(1),
  severity: z.enum(['info', 'warning', 'critical']),
  loggedAt: z.iso.datetime(),
});
export type Story = z.infer<typeof StorySchema>;

export interface PostProps {
  post: Post;
}
export interface StoryProps {
  story: Story;
}
