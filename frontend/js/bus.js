// Hodisalar ro'yxati: tugmalar (data-act) va formalar (data-form) uchun ishlovchilar.
// CSP inline-skriptlarga ruxsat bermaydi, shuning uchun barcha hodisalar document darajasida ushlanadi.
export const act = {};     // act['nom'] = async (el, event) => {}
export const forms = {};   // forms['nom'] = async (form, event) => {}
export const inputs = {};  // inputs['nom'] = (el, event) => {}   (data-input="nom": input/change)
let rerender = () => {};
export const setRerender = (fn) => { rerender = fn; };
export const refresh = () => rerender();
