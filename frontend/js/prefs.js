// Ko'rinish sozlamalari (animatsiya, ixcham ko'rinish): har sahifa ochilishida qo'llanadi, shuning uchun alohida kichik fayl.
export const motionOn = () => { try { return localStorage.getItem('sjMotion') !== 'reduced'; } catch { return true; } };
export const compactOn = () => { try { return localStorage.getItem('sjDensity') === 'compact'; } catch { return false; } };
export function applyDisplayPrefs() {
  document.body.classList.toggle('reduce-motion', !motionOn());
  document.body.classList.toggle('compact', compactOn());
}
