import { z } from 'zod';
import { PAYMENT_METHODS } from './domain.js';
import { LIMITS } from './pricing.js';

export const uuidSchema = z.uuid();
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v ? v : null));
const slug = z.string().regex(/^[a-z0-9-]{2,60}$/);
const money = z.number().int().min(0).max(1_000_000_000);
const unique = <T>(values: T[]) => new Set(values).size === values.length;

export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{9,15}$/));

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const passwordSchema = z.string().min(8).max(72).regex(/[A-Za-z]/).regex(/[0-9]/);
export const otpSchema = z.string().trim().regex(/^[0-9]{6,10}$/);

export const registerSchema = z.strictObject({ fullName: text(2, 100), email: emailSchema, password: passwordSchema });
export const loginSchema = z.strictObject({ email: emailSchema, password: z.string().min(1).max(72) });

export const updateProfileSchema = z.strictObject({
  fullName: text(2, 100),
  phone: z.union([phoneSchema, z.literal('').transform(() => null), z.null()]).optional(),
  locale: z.enum(['uz', 'ru']).optional(),
});

export const addressSchema = z.strictObject({
  label: text(1, 60),
  areaId: uuidSchema,
  street: text(3, 200),
  apartment: optionalText(40),
  notes: optionalText(500),
});

export const createBookingSchema = z.strictObject({
  serviceSlug: slug,
  rooms: z.number().int().min(LIMITS.minRooms).max(LIMITS.maxRooms),
  bathrooms: z.number().int().min(LIMITS.minBathrooms).max(LIMITS.maxBathrooms),
  extraSlugs: z.array(slug).max(20).refine(unique, 'duplicate'),
  addressId: uuidSchema,
  scheduledAt: z.iso.datetime({ offset: true }),
  paymentMethod: z.enum(PAYMENT_METHODS),
  note: optionalText(500),
  /** Total the customer saw. The API rejects the order if the price changed meanwhile. */
  expectedTotal: money,
  idempotencyKey: uuidSchema,
});

export const cancelBookingSchema = z.strictObject({ reason: optionalText(500) });
export const assignSchema = z.strictObject({ cleanerId: uuidSchema });

export const cleanerApplicationSchema = z.strictObject({
  fullName: text(2, 100),
  phone: phoneSchema,
  experienceYears: z.number().int().min(0).max(60),
  about: text(10, 1000),
  areaIds: z.array(uuidSchema).min(1).max(20).refine(unique, 'duplicate'),
});

export const reviewApplicationSchema = z.strictObject({
  decision: z.enum(['approve', 'reject']),
  reason: optionalText(500),
});

export const cleanerSettingsSchema = z.strictObject({
  bio: z.string().trim().max(1000),
  experienceYears: z.number().int().min(0).max(60),
  isAvailable: z.boolean(),
  areaIds: z.array(uuidSchema).min(1).max(20).refine(unique, 'duplicate'),
  /** Empty means every service. Omitted keeps the current choice. */
  serviceIds: z.array(uuidSchema).max(50).refine(unique, 'duplicate').optional(),
  /** Consent to appear on the public site. */
  showPublicly: z.boolean().optional(),
});

const hhmm = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);
export const scheduleSchema = z.strictObject({
  days: z
    .array(
      z
        .strictObject({ weekday: z.number().int().min(0).max(6), startTime: hhmm, endTime: hhmm })
        .refine((d) => d.endTime > d.startTime, 'end_before_start'),
    )
    .max(7)
    .refine((days) => unique(days.map((d) => d.weekday)), 'duplicate_day'),
});

export const messageSchema = z.strictObject({ body: text(1, 2000), clientMessageId: uuidSchema });
export const reviewSchema = z.strictObject({
  rating: z.number().int().min(1).max(5),
  comment: optionalText(1000),
  publishConsent: z.boolean().default(false),
});
export const moderateReviewSchema = z.strictObject({ isHidden: z.boolean().optional(), isFeatured: z.boolean().optional() });
export const checklistSchema = z.strictObject({ index: z.number().int().min(0).max(99), done: z.boolean() });
export const completeJobSchema = z.strictObject({ report: optionalText(1000).optional() });
export const markReadSchema = z.strictObject({ lastId: z.number().int().min(0) });
export const reviewDocumentSchema = z.strictObject({ decision: z.enum(['approve', 'reject']), note: optionalText(500) });
export const complaintSchema = z.strictObject({ subject: text(3, 120), body: text(10, 2000) });
export const resolveComplaintSchema = z.strictObject({
  status: z.enum(['in_review', 'resolved', 'rejected']),
  response: text(2, 2000),
});

export const contactMessageSchema = z.strictObject({ name: text(2, 100), contact: text(5, 120), message: text(10, 2000) });

/** The API posts to this URL, so only real browser push services are accepted (prevents SSRF). */
const PUSH_HOSTS = /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\//;

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000).regex(PUSH_HOSTS),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});

export const serviceInputSchema = z.strictObject({
  slug,
  nameUz: text(2, 100),
  nameRu: text(2, 100),
  descriptionUz: z.string().trim().max(1000),
  descriptionRu: z.string().trim().max(1000),
  basePrice: money,
  pricePerRoom: money,
  pricePerBathroom: money,
  baseMinutes: z.number().int().min(30).max(720),
  minutesPerRoom: z.number().int().min(0).max(240),
  minutesPerBathroom: z.number().int().min(0).max(240),
  isActive: z.boolean(),
  sort: z.number().int().min(0).max(10_000),
  imageKey: z.string().regex(/^[A-Za-z]{2,40}$/).nullable().optional(),
  checklist: z.array(z.strictObject({ uz: text(2, 120), ru: text(2, 120) })).max(30).optional(),
});

export const extraInputSchema = z.strictObject({
  slug,
  nameUz: text(2, 100),
  nameRu: text(2, 100),
  price: money,
  minutes: z.number().int().min(0).max(480),
  isActive: z.boolean(),
  sort: z.number().int().min(0).max(10_000),
});

export const areaInputSchema = z.strictObject({
  slug,
  nameUz: text(2, 100),
  nameRu: text(2, 100),
  surcharge: money,
  isActive: z.boolean(),
  sort: z.number().int().min(0).max(10_000),
});

export const settingsSchema = z.strictObject({
  booking: z
    .strictObject({
      minLeadHours: z.number().int().min(0).max(168),
      maxDaysAhead: z.number().int().min(1).max(365),
      workStartHour: z.number().int().min(0).max(22),
      workEndHour: z.number().int().min(1).max(24),
      freeCancelHours: z.number().int().min(0).max(168),
    })
    .refine((b) => b.workEndHour > b.workStartHour, 'end_before_start')
    .optional(),
  contact: z.strictObject({ phone: text(5, 30), email: emailSchema, telegram: z.string().trim().max(60) }).optional(),
  commission: z.strictObject({ percent: z.number().int().min(0).max(90) }).optional(),
});

export const updateUserSchema = z.strictObject({
  role: z.enum(['customer', 'cleaner', 'admin']).optional(),
  isBlocked: z.boolean().optional(),
});

export const announcementSchema = z.strictObject({
  audience: z.enum(['all', 'customers', 'cleaners']),
  title: text(2, 100),
  body: text(2, 500),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type CleanerApplicationInput = z.infer<typeof cleanerApplicationSchema>;
export type ReviewApplicationInput = z.infer<typeof reviewApplicationSchema>;
export type CleanerSettingsInput = z.infer<typeof cleanerSettingsSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type ComplaintInput = z.infer<typeof complaintSchema>;
export type ResolveComplaintInput = z.infer<typeof resolveComplaintSchema>;
export type ContactMessageInput = z.infer<typeof contactMessageSchema>;
export type ServiceInput = z.infer<typeof serviceInputSchema>;
export type ExtraInput = z.infer<typeof extraInputSchema>;
export type AreaInput = z.infer<typeof areaInputSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
export type ChecklistInput = z.infer<typeof checklistSchema>;
export type CompleteJobInput = z.infer<typeof completeJobSchema>;
export type ReviewDocumentInput = z.infer<typeof reviewDocumentSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type AnnouncementInput = z.infer<typeof announcementSchema>;
