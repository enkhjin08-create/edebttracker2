// Shared helpers for the QPay premium payment functions.
// Required Netlify environment variables (never commit these):
//   QPAY_BASE_URL        https://merchant.qpay.mn   (sandbox: https://merchant-sandbox.qpay.mn)
//   QPAY_USERNAME, QPAY_PASSWORD, QPAY_INVOICE_CODE
//   FIREBASE_SERVICE_ACCOUNT   the whole service-account JSON (one line)
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export const PRICE = 5500; // MNT per month
export const PERIOD_DAYS = 30;
const DAY = 86400000;

export function admin() {
  if (!getApps().length) {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw) throw new Error("FIREBASE_SERVICE_ACCOUNT is not set");
    initializeApp({ credential: cert(JSON.parse(raw)) });
  }
  return { auth: getAuth(), db: getFirestore() };
}

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

export async function uidFromRequest(req) {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer (.+)$/);
  if (!m) return null;
  try {
    const t = await admin().auth.verifyIdToken(m[1]);
    return t.uid;
  } catch (e) {
    return null;
  }
}

function base() {
  return (process.env.QPAY_BASE_URL || "https://merchant.qpay.mn").trim().replace(/\/$/, "");
}

let tokenCache = { token: null, exp: 0 };
export async function qpayToken() {
  if (tokenCache.token && Date.now() < tokenCache.exp - 60000) return tokenCache.token;
  const basic = Buffer.from(`${(process.env.QPAY_USERNAME || "").trim()}:${(process.env.QPAY_PASSWORD || "").trim()}`).toString("base64");
  const res = await fetch(`${base()}/v2/auth/token`, { method: "POST", headers: { Authorization: `Basic ${basic}` } });
  if (!res.ok) throw new Error(`QPay auth failed: ${res.status} (${new URL(base()).host}, username ${(process.env.QPAY_USERNAME || "").trim().length} тэмдэгт, password ${(process.env.QPAY_PASSWORD || "").trim().length} тэмдэгт)`);
  const j = await res.json();
  tokenCache = { token: j.access_token, exp: Date.now() + 50 * 60 * 1000 };
  return tokenCache.token;
}

export async function qpayFetch(path, body) {
  const token = await qpayToken();
  const res = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let j = null;
  try { j = JSON.parse(text); } catch (e) { /* not json */ }
  if (!res.ok) throw new Error(`QPay ${path} failed: ${res.status} ${text.slice(0, 200)}`);
  return j;
}

// Asks QPay whether the invoice was really paid. Returns true only for a PAID row with enough money.
export async function invoiceIsPaid(invoiceId) {
  const r = await qpayFetch("/v2/payment/check", { object_type: "INVOICE", object_id: invoiceId, offset: { page_number: 1, page_limit: 100 } });
  const rows = (r && r.rows) || [];
  return rows.some((x) => x.payment_status === "PAID" && Number(x.payment_amount ?? x.paid_amount ?? PRICE) >= PRICE);
}

// Idempotently grants one period of premium for a pending payment record.
export async function settle(ref) {
  const { db } = admin();
  const payRef = db.collection("payments").doc(ref);
  const snap = await payRef.get();
  if (!snap.exists) return { status: "unknown" };
  const p = snap.data();
  if (p.status === "paid") return { status: "paid" };
  if (!(await invoiceIsPaid(p.invoiceId))) return { status: "pending" };
  await db.runTransaction(async (tx) => {
    const cur = await tx.get(payRef);
    if (cur.data().status === "paid") return;
    const premRef = db.collection("premium").doc(p.uid);
    const prem = await tx.get(premRef);
    const base0 = Math.max(Date.now(), prem.exists ? Number(prem.data().until) || 0 : 0);
    tx.set(premRef, { until: base0 + PERIOD_DAYS * DAY, updatedAt: Date.now() });
    tx.update(payRef, { status: "paid", paidAt: Date.now() });
  });
  return { status: "paid" };
}
