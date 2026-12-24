// Mavzu (Light / Dark / Tizim). <head> ichida, sahifa chizilishidan oldin ishlaydi — "yalt" etmasligi uchun.
(function () {
  var media = window.matchMedia('(prefers-color-scheme: dark)');
  var choice = 'system';
  try { choice = localStorage.getItem('theme') || 'system'; } catch (e) { /* private rejim */ }

  function apply() {
    var dark = choice === 'dark' || (choice === 'system' && media.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#111c2e' : '#ffffff';
  }

  window.sjTheme = {
    get: function () { return choice; },
    resolved: function () { return document.documentElement.dataset.theme; },
    set: function (value) {
      choice = value === 'light' || value === 'dark' ? value : 'system';
      try { if (choice === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', choice); } catch (e) { /* private rejim */ }
      apply();
    },
  };
  media.addEventListener('change', apply);
  apply();
}());

// Tanlangan til lug'ati (ru/en) core.js yuklanishini kutmasdan oldindan yuklanadi (o'zbekchaga lug'at kerak emas)
(function () {
  var m = document.cookie.match(/(?:^|;\s*)lang=(ru|en)/);
  var l = m ? m[1] : (!/(?:^|;\s*)lang=/.test(document.cookie) && (navigator.language || '').slice(0, 2) === 'ru' ? 'ru' : '');
  if (!l) return;
  var link = document.createElement('link');
  link.rel = 'modulepreload';
  link.href = '/js/i18n-' + l + '.js';
  document.head.appendChild(link);
}());
