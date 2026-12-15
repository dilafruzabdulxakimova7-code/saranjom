import type { Locale } from '@saranjom/shared';

export const NOTIFICATION_TYPES = [
  'booking_new', 'job_available', 'job_offered', 'booking_accepted', 'booking_released', 'booking_started',
  'booking_completed', 'booking_cancelled', 'message', 'review_new', 'application_new', 'application_approved',
  'application_rejected', 'complaint_new', 'complaint_updated', 'announcement', 'payment_paid',
  'booking_confirmed', 'document_new', 'document_reviewed',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Short lock-screen texts for web push. No names, addresses or message contents. */
export const PUSH_TEXTS: Record<Locale, Record<NotificationType, string>> = {
  uz: {
    booking_new: 'Yangi buyurtma tushdi', job_available: 'Hududingizda yangi ish bor', job_offered: 'Sizga ish taklif qilindi',
    booking_accepted: 'Buyurtmangiz qabul qilindi', booking_released: 'Buyurtmaga yangi tozalovchi qidirilmoqda',
    booking_started: 'Tozalash boshlandi', booking_completed: 'Tozalash yakunlandi', booking_cancelled: 'Buyurtma bekor qilindi',
    message: 'Sizga yangi xabar bor', review_new: 'Sizga yangi baho qo‘yildi', application_new: 'Yangi tozalovchi arizasi',
    application_approved: 'Arizangiz tasdiqlandi', application_rejected: 'Arizangiz rad etildi', complaint_new: 'Yangi shikoyat',
    complaint_updated: 'Shikoyatingizga javob berildi', announcement: 'SARANJOM e’loni', payment_paid: 'To‘lov qabul qilindi',
    booking_confirmed: 'Mijoz ishni qabul qildi', document_new: 'Yangi hujjat yuklandi', document_reviewed: 'Hujjatingiz ko‘rib chiqildi',
  },
  ru: {
    booking_new: 'Новый заказ', job_available: 'В вашем районе есть новая работа', job_offered: 'Вам предложили работу',
    booking_accepted: 'Ваш заказ принят', booking_released: 'Ищем нового клинера для заказа',
    booking_started: 'Уборка началась', booking_completed: 'Уборка завершена', booking_cancelled: 'Заказ отменён',
    message: 'У вас новое сообщение', review_new: 'Вам поставили оценку', application_new: 'Новая заявка клинера',
    application_approved: 'Ваша заявка одобрена', application_rejected: 'Ваша заявка отклонена', complaint_new: 'Новая жалоба',
    complaint_updated: 'Ответ на вашу жалобу', announcement: 'Объявление SARANJOM', payment_paid: 'Оплата получена',
    booking_confirmed: 'Клиент принял работу', document_new: 'Загружен новый документ', document_reviewed: 'Ваш документ проверен',
  },
};
