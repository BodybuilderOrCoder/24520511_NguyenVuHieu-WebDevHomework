import { type InferSchemaType, Schema, model } from 'mongoose';

// Ex 1.2 — only the CDN pointer and metadata live in MongoDB; the binary is in object storage.
const PostSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true, maxlength: 40 },
    caption: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 },
    mediaUrl: { type: String, required: true, maxlength: 2048 },
  },
  { timestamps: true },
);
// Backs `.sort({ createdAt: -1 })` on the feed (Q3: descending, matching the query).
PostSchema.index({ createdAt: -1 });

export type PostDoc = InferSchemaType<typeof PostSchema> & { _id: unknown; createdAt: Date; updatedAt: Date };
export const Post = model('Post', PostSchema);

/** Wire format shared with the web client's Zod `PostSchema` (string `_id`, ISO `createdAt`). */
export function serializePost(doc: Pick<PostDoc, '_id' | 'authorUid' | 'username' | 'caption' | 'mediaUrl' | 'createdAt'>) {
  return {
    _id: String(doc._id),
    authorUid: doc.authorUid,
    username: doc.username,
    caption: doc.caption,
    mediaUrl: doc.mediaUrl,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}
export type PostDto = ReturnType<typeof serializePost>;
