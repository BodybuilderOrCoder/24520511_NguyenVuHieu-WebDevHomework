import { z } from 'zod';

// Ex 0.1 — credential and registration payloads are validated at runtime before reaching Firebase.
export const SignInSchema = z.object({
  email: z.email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});
export type SignInInput = z.infer<typeof SignInSchema>;

export const RegisterSchema = SignInSchema.extend({
  displayName: z.string().trim().min(2, 'Display name must be 2–40 characters').max(40, 'Display name must be 2–40 characters'),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;
