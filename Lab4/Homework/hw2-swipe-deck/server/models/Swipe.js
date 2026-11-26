import mongoose from 'mongoose';

export const DIRECTIONS = ['left', 'right', 'up'];

const swipeSchema = new mongoose.Schema(
  {
    profileId: { type: mongoose.Schema.Types.ObjectId, ref: 'Profile', required: true },
    direction: { type: String, enum: DIRECTIONS, required: true },
  },
  { versionKey: false, timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' }
);

export const Swipe = mongoose.models.Swipe ?? mongoose.model('Swipe', swipeSchema);

export const toSwipeJson = ({ _id, profileId, direction, createdAt }) => ({
  id: String(_id),
  profileId: String(profileId),
  direction,
  createdAt: createdAt.toISOString(),
});
