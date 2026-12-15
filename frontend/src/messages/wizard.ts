/** Strings of the eight-step order wizard. */
export const wizardUz = {
  wizard: {
    progress: '{n}-bosqich, jami {total}', stepService: 'Xizmat', stepHome: 'Uy hajmi', stepExtras: 'Qo‘shimchalar', stepAddress: 'Manzil', stepSchedule: 'Sana va vaqt',
    stepPrice: 'Narx', stepNote: 'Izoh', stepConfirm: 'Tasdiqlash',
    titleService: 'Qaysi xizmat kerak?', titleHome: 'Uyingiz hajmi qanday?', titleExtras: 'Qo‘shimcha ish kerakmi?', titleAddress: 'Qayerni tozalaymiz?',
    titleSchedule: 'Qachon kelaylik?', titlePrice: 'Buyurtma narxi', titleNote: 'Tozalovchiga izoh', titleConfirm: 'Hammasi to‘g‘rimi?',
    pickService: 'Davom etish uchun xizmat turini tanlang.', badAddress: 'Hududni tanlang va ko‘cha nomini yozing.', pickTime: 'Sana va vaqtni tanlang.',
    fromPrice: '{price} dan', hours: '≈ {hours} soat', homeHint: 'Narx va davomiylik shunga qarab hisoblanadi.', extrasHint: 'Shart emas. Keraklisini belgilang.', addMinutes: '+{minutes} daqiqa',
    otherAddress: 'Boshqa manzil', otherDate: 'Boshqa sana', today: 'Bugun', tomorrow: 'Ertaga', noSlots: 'Bu kunda bo‘sh vaqt qolmagan. Boshqa kunni tanlang.',
    priceNote: 'Buyurtma berilganda narx serverda qayta hisoblanadi va shu buyurtma uchun saqlanadi.', edit: 'O‘zgartirish', editStep: '{step}: o‘zgartirish',
    noExtras: 'Qo‘shimchasiz', noNote: 'Izohsiz', steps: 'Bosqichlar',
  },
};

export const wizardRu: typeof wizardUz = {
  wizard: {
    progress: 'Шаг {n} из {total}', stepService: 'Услуга', stepHome: 'Размер жилья', stepExtras: 'Дополнительно', stepAddress: 'Адрес', stepSchedule: 'Дата и время',
    stepPrice: 'Цена', stepNote: 'Комментарий', stepConfirm: 'Подтверждение',
    titleService: 'Какая услуга нужна?', titleHome: 'Какого размера жильё?', titleExtras: 'Нужны дополнительные работы?', titleAddress: 'Где убираем?',
    titleSchedule: 'Когда приехать?', titlePrice: 'Стоимость заказа', titleNote: 'Комментарий клинеру', titleConfirm: 'Всё верно?',
    pickService: 'Чтобы продолжить, выберите услугу.', badAddress: 'Выберите район и укажите улицу.', pickTime: 'Выберите дату и время.',
    fromPrice: 'от {price}', hours: '≈ {hours} ч', homeHint: 'От этого зависят цена и длительность.', extrasHint: 'Необязательно. Отметьте нужное.', addMinutes: '+{minutes} мин',
    otherAddress: 'Другой адрес', otherDate: 'Другая дата', today: 'Сегодня', tomorrow: 'Завтра', noSlots: 'На этот день свободного времени нет. Выберите другой.',
    priceNote: 'При оформлении цена пересчитывается на сервере и фиксируется за этим заказом.', edit: 'Изменить', editStep: '{step}: изменить',
    noExtras: 'Без дополнительных работ', noNote: 'Без комментария', steps: 'Шаги',
  },
};
