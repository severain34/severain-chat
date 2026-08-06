import { z } from "zod";

export const identifierSchema = z.object({
  identifier: z.string().trim().min(3).max(255),
  password: z.string().min(6).max(200),
});

export const availabilitySchema = z.object({
  username: z.string().trim().max(24).optional(),
  phone: z.string().trim().max(20).optional(),
});

export function normalizePhone(value: string) {
  const cleaned = value.replace(/[^\d+]/g, "");
  return cleaned.startsWith("+") ? `+${cleaned.slice(1).replace(/\D/g, "")}` : cleaned;
}

export function looksLikePhone(value: string) {
  return /^\+?[\d\s()-]{6,20}$/.test(value);
}
