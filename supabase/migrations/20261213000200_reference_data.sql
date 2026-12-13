-- Starting catalog (demo prices in UZS). Admins edit these from the admin panel.
insert into public.areas (slug, name_uz, name_ru, surcharge, sort) values
  ('yunusobod', 'Yunusobod', 'Юнусабад', 0, 1),
  ('mirzo-ulugbek', 'Mirzo Ulug‘bek', 'Мирзо-Улугбек', 0, 2),
  ('mirobod', 'Mirobod', 'Мирабад', 0, 3),
  ('yakkasaroy', 'Yakkasaroy', 'Яккасарай', 0, 4),
  ('shayxontohur', 'Shayxontohur', 'Шайхантахур', 0, 5),
  ('chilonzor', 'Chilonzor', 'Чиланзар', 0, 6),
  ('olmazor', 'Olmazor', 'Алмазар', 10000, 7),
  ('uchtepa', 'Uchtepa', 'Учтепа', 10000, 8),
  ('yashnobod', 'Yashnobod', 'Яшнабад', 10000, 9),
  ('sergeli', 'Sergeli', 'Сергели', 20000, 10),
  ('yangihayot', 'Yangihayot', 'Янгихаёт', 25000, 11),
  ('bektemir', 'Bektemir', 'Бектемир', 25000, 12)
on conflict (slug) do nothing;

insert into public.services
  (slug, name_uz, name_ru, description_uz, description_ru, base_price, price_per_room, price_per_bathroom, base_minutes, minutes_per_room, minutes_per_bathroom, sort)
values
  ('standard', 'Kundalik tozalash', 'Поддерживающая уборка',
   'Chang artish, pol yuvish, oshxona va hammom yuzalarini tozalash, axlat chiqarish.',
   'Пыль, полы, поверхности кухни и санузла, вынос мусора.',
   100000, 40000, 30000, 60, 30, 30, 1),
  ('deep', 'Bosh tozalash', 'Генеральная уборка',
   'Burchaklar, plintuslar, mebel orqasi, yog‘ va ohak dog‘larini chuqur tozalash.',
   'Углы, плинтусы, за мебелью, глубокое удаление жира и известкового налёта.',
   220000, 80000, 60000, 120, 60, 45, 2),
  ('after-renovation', 'Ta’mirdan keyin', 'После ремонта',
   'Qurilish changi, bo‘yoq va sement izlarini maxsus vositalar bilan olib tashlash.',
   'Строительная пыль, следы краски и цемента со специальными средствами.',
   350000, 120000, 70000, 180, 75, 45, 3),
  ('move-in-out', 'Ko‘chish oldidan va keyin', 'Перед и после переезда',
   'Bo‘sh uyni shkaf ichlari bilan birga to‘liq tozalash.',
   'Полная уборка пустой квартиры, включая шкафы внутри.',
   250000, 90000, 60000, 150, 60, 45, 4),
  ('office', 'Ofis tozalash', 'Уборка офиса',
   'Ish stollari, pol, umumiy zonalar va sanitar xonalarni tozalash.',
   'Рабочие столы, полы, общие зоны и санузлы.',
   180000, 45000, 40000, 90, 30, 30, 5)
on conflict (slug) do nothing;

insert into public.service_extras (slug, name_uz, name_ru, price, minutes, sort) values
  ('oven', 'Duxovka ichini tozalash', 'Духовка внутри', 40000, 30, 1),
  ('fridge', 'Muzlatkich ichini tozalash', 'Холодильник внутри', 40000, 30, 2),
  ('windows', 'Derazalarni yuvish', 'Мытьё окон', 80000, 60, 3),
  ('balcony', 'Balkonni tozalash', 'Уборка балкона', 50000, 30, 4),
  ('ironing', 'Kiyim dazmollash (1 soat)', 'Глажка (1 час)', 50000, 60, 5),
  ('cabinets', 'Oshxona shkaflari ichi', 'Кухонные шкафы внутри', 60000, 45, 6)
on conflict (slug) do nothing;

insert into public.system_settings (key, value, is_public) values
  ('booking', '{"minLeadHours": 3, "maxDaysAhead": 60, "workStartHour": 8, "workEndHour": 20, "freeCancelHours": 12}', true),
  ('contact', '{"phone": "+998 90 000 00 00", "email": "hello@saranjom.example", "telegram": "saranjom"}', true),
  ('commission', '{"percent": 20}', false)
on conflict (key) do nothing;
