import mongoose from 'mongoose';
import { ROOM_IDS } from '../rooms.js';

// Ex 2.2 — normalised chat schema replacing the legacy unvalidated { name, message, timestamp, received }.
const messageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, enum: ROOM_IDS, index: true },
    senderUid: { type: String, required: true },
    senderName: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: ['member', 'agent-assisted'], default: 'member' },
    text: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { timestamps: true, versionKey: false },
);

messageSchema.index({ roomId: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);
