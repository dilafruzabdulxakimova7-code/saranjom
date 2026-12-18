// Passkey (WebAuthn): brauzer bilan aloqa. Barmoq izi, yuz yoki PIN qurilmaning o'zida tekshiriladi,
// saytga biometrik ma'lumot kelmaydi — faqat kriptografik imzo.
import { t } from './core.js';

const toBytes = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toText = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const passkeySupported = () => !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials);

const pack = (c, response) => ({ id: c.id, rawId: toText(c.rawId), type: c.type, response });

export async function createPasskey(options) {
  const c = await navigator.credentials.create({ publicKey: {
    ...options,
    challenge: toBytes(options.challenge),
    user: { ...options.user, id: toBytes(options.user.id) },
    excludeCredentials: (options.excludeCredentials || []).map((x) => ({ ...x, id: toBytes(x.id) })),
  } });
  return pack(c, { clientDataJSON: toText(c.response.clientDataJSON), attestationObject: toText(c.response.attestationObject), transports: c.response.getTransports?.() || [] });
}

export async function getPasskey(options) {
  const c = await navigator.credentials.get({ publicKey: { ...options, challenge: toBytes(options.challenge), allowCredentials: [] } });
  const r = c.response;
  return pack(c, { clientDataJSON: toText(r.clientDataJSON), authenticatorData: toText(r.authenticatorData), signature: toText(r.signature), userHandle: r.userHandle ? toText(r.userHandle) : null });
}

/** Brauzer bergan xatoni odam tushunadigan gapga aylantiradi. */
export function passkeyError(e) {
  if (e.name === 'InvalidStateError') return t("Bu qurilma allaqachon qo'shilgan");
  if (e.name === 'NotAllowedError' || e.name === 'AbortError') return t('Bekor qilindi yoki vaqt tugadi');
  if (e.name === 'SecurityError') return t('Bu manzilda passkey ishlamaydi');
  return t("Passkey ishlamadi. Parol bilan kiring");
}
