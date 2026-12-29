import { admin, json, uidFromRequest, qpayFetch, PRICE } from "./_qpay.mjs";

export default async (req) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const uid = await uidFromRequest(req);
  if (!uid) return json({ error: "unauthorized" }, 401);
  try {
    const ref = `pm_${uid.slice(0, 8)}_${Date.now().toString(36)}`;
    const site = process.env.URL || new URL(req.url).origin;
    const inv = await qpayFetch("/v2/invoice", {
      invoice_code: process.env.QPAY_INVOICE_CODE,
      sender_invoice_no: ref,
      invoice_receiver_code: uid.slice(0, 30),
      invoice_description: "Debt tracker premium 1 sar",
      amount: PRICE,
      callback_url: `${site}/.netlify/functions/qpay-callback?ref=${ref}`,
    });
    await admin().db.collection("payments").doc(ref).set({ uid, invoiceId: inv.invoice_id, amount: PRICE, status: "pending", createdAt: Date.now() });
    return json({ ref, qr_image: inv.qr_image, qr_text: inv.qr_text, short_url: inv.qPay_shortUrl || inv.qpay_short_url || null, urls: inv.urls || [] });
  } catch (e) {
    console.error(e);
    return json({ error: "create_failed" }, 500);
  }
};
