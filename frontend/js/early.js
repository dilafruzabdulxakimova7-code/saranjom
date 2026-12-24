// Birinchi chizishdan oldin ishlaydigan kichik skript (ES-modulsiz): kerakli so'rovlar va fayllar darhol boshlanadi.
(function () {
  // Rol bo'limlari faqat kerak bo'lganda yuklanadi. Ro'yxatga fayllarning import zanjiri ham kiradi, shunda hammasi bir to'lqinda parallel
  // keladi (test_frontend shu to'liqlikni tekshiradi). app.js marshrutlarni shu jadval bo'yicha qo'shadi.
  window.sjSections = {
    customer: ['views-customer', 'views-billing', 'views-contracts', 'views-track', 'views-progress', 'views-drawers', 'views-analytics', 'map'],
    cleaner: ['views-cleaner', 'views-schedule', 'views-billing', 'views-contracts', 'views-track', 'views-progress', 'views-drawers', 'views-analytics', 'map'],
    admin: ['views-admin', 'views-analytics', 'views-billing', 'views-contracts', 'views-settings', 'views-track', 'views-progress', 'views-drawers', 'map'],
    doc: ['views-contracts'], account: ['views-settings'], terms: ['views-legal'], privacy: ['views-legal'], demo: ['views-demo'], app: ['views-app'],
  };

  // Ishga tushishda har doim kerak bo'ladigan ikki so'rov kod yuklanishini kutmaydi. core.js dagi api() javobni bir marta oladi;
  // muvaffaqiyatsiz bo'lsa odatdagi so'rov yuboriladi.
  var early = window.sjEarly = {};
  ['/api/auth/me', '/api/catalog'].forEach(function (path) {
    try {
      early[path] = fetch(path, { credentials: 'same-origin', headers: { 'X-Requested-With': 'fetch' } });
      early[path].catch(function () { /* api() qayta urinadi */ });
    } catch (e) { /* juda eski brauzer */ }
  });

  // Qaytib kelgan foydalanuvchining bo'limi (oxirgi kirgan roli; faqat ishora, ruxsat serverda tekshiriladi) yoki ochilayotgan sahifa bo'limi oldindan yuklanadi.
  var role = '';
  try { role = localStorage.getItem('sjRole') || ''; } catch (e) { /* private rejim */ }
  var first = location.hash.slice(2).split(/[/?#]/)[0] || role;
  if (Object.prototype.hasOwnProperty.call(window.sjSections, first)) {
    window.sjSections[first].forEach(function (name) {
      var link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = '/js/' + name + '.js';
      document.head.appendChild(link);
    });
  }
}());
