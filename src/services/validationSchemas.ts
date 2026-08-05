import { z } from "zod";

/** Strip characters that could manipulate PostgREST filter syntax */
export const sanitizeFilter = (value: string) =>
  value.replace(/[%_.,()\\]/g, "");

export const sanitizeFileName = (name: string) =>
  name.replace(/[^a-zA-Z0-9._-]/g, "_");

// ── Contact form ──────────────────────────────────────────────
export const contactFormSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  email: z.string().email("Invalid email address"),
  message: z.string().min(10, "Message must be at least 10 characters").max(2000),
});
export type ContactFormInput = z.infer<typeof contactFormSchema>;

// ── Blood donation submission ─────────────────────────────────
export const BLOOD_DONATION_CASE_VALUES = [
  "platelets",
  "rbc",
  "double blood cells",
  "whole blood",
] as const;

export const bloodDonationSchema = z.object({
  hospitalName: z.string().min(1, "Hospital name is required").max(200),
  donationDate: z.string().min(1, "Donation date is required"),
  typeDonated: z.string().nullable().optional(),
  donationCase: z.enum(BLOOD_DONATION_CASE_VALUES, {
    errorMap: () => ({
      message: `Donation case must be one of: ${BLOOD_DONATION_CASE_VALUES.join(", ")}`,
    }),
  }),
});
export type BloodDonationInput = z.infer<typeof bloodDonationSchema>;

// ── Tree tagging submission ───────────────────────────────────
export const treeTaggingSchema = z.object({
  treesPlanted: z.number().int().min(1, "At least 1 tree required"),
});
export type TreeTaggingInput = z.infer<typeof treeTaggingSchema>;

// ── Course (unit) ─────────────────────────────────────────────
export const courseSchema = z.object({
  name: z.string().min(1, "Course name is required").max(200),
  code: z.string().min(1, "Course code is required").max(20),
});
export type CourseInput = z.infer<typeof courseSchema>;
