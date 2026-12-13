export const ROLES = ['customer', 'cleaner', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const BOOKING_STATUSES = ['pending', 'accepted', 'in_progress', 'completed', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_METHODS = ['cash', 'test_card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'cancelled';

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';
export type ComplaintStatus = 'open' | 'in_review' | 'resolved' | 'rejected';
export type PhotoKind = 'before' | 'after';
export const DOCUMENT_KINDS = ['identity', 'certificate', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export type DocumentStatus = 'pending' | 'approved' | 'rejected';
export type Locale = 'uz' | 'ru';

export interface BookingRulesConfig {
  minLeadHours: number;
  maxDaysAhead: number;
  workStartHour: number;
  workEndHour: number;
  freeCancelHours: number;
}

export interface ContactConfig {
  phone: string;
  email: string;
  telegram: string;
}

export interface Area {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  surcharge: number;
  isActive: boolean;
  sort: number;
}

export interface Service {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  descriptionUz: string;
  descriptionRu: string;
  basePrice: number;
  pricePerRoom: number;
  pricePerBathroom: number;
  baseMinutes: number;
  minutesPerRoom: number;
  minutesPerBathroom: number;
  isActive: boolean;
  sort: number;
  /** Key of a bundled photo; null picks one by slug. */
  imageKey: string | null;
  /** Tasks the cleaner ticks off; copied onto each order. */
  checklist: ChecklistTask[];
}

export interface ChecklistTask {
  uz: string;
  ru: string;
}

export interface ChecklistItem extends ChecklistTask {
  done: boolean;
}

export interface Extra {
  id: string;
  slug: string;
  nameUz: string;
  nameRu: string;
  price: number;
  minutes: number;
  isActive: boolean;
  sort: number;
}

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  locale: Locale;
  isBlocked: boolean;
}

export interface Address {
  id: string;
  label: string;
  areaId: string;
  street: string;
  apartment: string | null;
  notes: string | null;
}

export interface QuoteLine {
  code: 'base' | 'rooms' | 'bathrooms' | 'extra' | 'area';
  ref?: string;
  amount: number;
}

export interface Booking {
  id: string;
  number: number;
  status: BookingStatus;
  customerId: string;
  cleanerId: string | null;
  serviceId: string;
  serviceNameUz: string;
  serviceNameRu: string;
  areaId: string;
  areaNameUz: string;
  areaNameRu: string;
  rooms: number;
  bathrooms: number;
  extras: { slug: string; nameUz: string; nameRu: string; price: number }[];
  scheduledAt: string;
  endsAt: string;
  durationMinutes: number;
  priceTotal: number;
  priceBreakdown: QuoteLine[];
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus | null;
  note: string | null;
  createdAt: string;
  /** When the customer accepted the finished work; the order is closed from then on. */
  confirmedAt: string | null;
}

/** Contact and street details are only sent to the customer, the assigned cleaner and admins. */
export interface BookingDetail extends Booking {
  address: { label: string; street: string; apartment: string | null; notes: string | null } | null;
  customer: { fullName: string; phone: string | null } | null;
  cleaner: { id: string; fullName: string; phone: string | null; ratingAvg: number; ratingCount: number } | null;
  cleanerEarning: number | null;
  events: { type: string; note: string | null; createdAt: string }[];
  photos: { id: string; kind: PhotoKind; url: string; createdAt: string }[];
  review: { rating: number; comment: string | null } | null;
  cancelReason: string | null;
  completionReport: string | null;
  checklist: ChecklistItem[];
}

/** A cleaner who agreed to appear on the public site. */
export interface PublicCleaner {
  name: string;
  experienceYears: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobs: number;
}

/** A review its author allowed to be shown and an admin chose. */
export interface Testimonial {
  name: string;
  rating: number;
  comment: string;
}

export interface CustomerDashboard {
  counts: { total: number; active: number; completed: number; toConfirm: number };
  /** Sum of completed orders. */
  spent: number;
  active: Booking[];
  next: Booking | null;
  favorites: string[];
}

export interface CleanerDashboard {
  counts: { offers: number; accepted: number; completed: number };
  earnings: { total: number; thisMonth: number };
  rating: { avg: number; count: number };
  isAvailable: boolean;
  today: Booking[];
  upcoming: Booking[];
}

export interface SeriesPoint {
  key: string;
  count: number;
  total: number;
}

export interface AdminDashboard {
  totals: {
    customers: number; activeCleaners: number; pendingApplications: number; pendingDocuments: number;
    today: number; pending: number; accepted: number; inProgress: number; completed: number; cancelled: number;
    overdue: number; openComplaints: number; revenue: number; commission: number;
  };
  rating: { avg: number; count: number };
  daily: SeriesPoint[];
  weekly: SeriesPoint[];
  monthly: SeriesPoint[];
  byService: { nameUz: string; nameRu: string; count: number; total: number }[];
  byArea: { nameUz: string; nameRu: string; count: number; total: number }[];
}

export interface Conversation {
  bookingId: string;
  number: number;
  status: BookingStatus;
  /** The other side for a participant; both names for an admin. */
  peer: string;
  lastBody: string;
  lastAt: string;
  lastId: number;
  unread: number;
}

export interface PaymentRecord {
  id: string;
  bookingId: string;
  number: number;
  provider: string;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
  customerName: string | null;
}

export interface ReviewRecord {
  id: string;
  bookingId: string;
  number: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  isHidden: boolean;
  isFeatured: boolean;
  publishConsent: boolean;
  customerName: string;
  cleanerName: string;
}

export interface CleanerDocument {
  id: string;
  userId: string;
  userName: string;
  kind: DocumentKind;
  status: DocumentStatus;
  note: string | null;
  createdAt: string;
  url: string;
}

export interface AdminCleaner {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  isBlocked: boolean;
  isAvailable: boolean;
  showPublicly: boolean;
  experienceYears: number;
  ratingAvg: number;
  ratingCount: number;
  activeJobs: number;
  completedJobs: number;
  earned: number;
  areas: { nameUz: string; nameRu: string }[];
}
