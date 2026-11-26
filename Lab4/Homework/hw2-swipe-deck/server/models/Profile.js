import mongoose from 'mongoose';

const profileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    age: { type: Number, required: true, min: 18, max: 99 },
    bio: { type: String, required: true, trim: true, maxlength: 280 },
    photoUrl: { type: String, required: true },
    tags: { type: [String], default: [] },
  },
  { versionKey: false }
);

export const Profile = mongoose.models.Profile ?? mongoose.model('Profile', profileSchema);

/** Lean document → API shape (`_id` becomes a string `id`). */
export const toProfileJson = ({ _id, name, age, bio, photoUrl, tags }) => ({
  id: String(_id),
  name,
  age,
  bio,
  photoUrl,
  tags,
});
