// Dynamic import keeps module-load failures (bundling/runtime issues) inside try/catch,
// so the app gets a readable JSON error instead of a bare 502.
export default async (req) => {
  const jr = (body, status) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  try {
    if (req.method !== "POST") return jr({ error: "method" }, 405);
    const { admin, uidFromRequest, qpayFetch, PRICE } = await import("./_qpay.mjs");
    const missing = ["QPAY_USERNAME", "QPAY_PASSWORD", "QPAY_INVOICE_CODE", "FIREBASE_SERVICE_ACCOUNT"].filter((k) => !process.env[k]);
    if (missing.length) return jr({ error: "config_missing", detail: missing.join(", ") }, 500);
    const uid = await uidFromRequest(req);
    if (!uid) return jr({ error: "unauthorized" }, 401);
    const ref = `pm_${uid.slice(0, 8)}_${Date.now().toString(36)}`;
    const site = process.env.URL || new URL(req.url).origin;
    const inv = await qpayFetch("/v2/invoice", {
      invoice_code: process.env.QPAY_INVOICE_CODE.trim(),
      sender_invoice_no: ref,
      invoice_receiver_code: uid.slice(0, 30),
      invoice_description: "Debt tracker premium 1 sar",
      amount: PRICE,
      callback_url: `${site}/.netlify/functions/qpay-callback?ref=${ref}`,
    });
    await admin().db.collection("payments").doc(ref).set({ uid, invoiceId: inv.invoice_id, amount: PRICE, status: "pending", createdAt: Date.now() });
    return jr({ ref, qr_image: inv.qr_image, qr_text: inv.qr_text, short_url: inv.qPay_shortUrl || inv.qpay_short_url || null, urls: inv.urls || [] }, 200);
  } catch (e) {
    console.error(e);
    return jr({ error: "create_failed", detail: String((e && e.message) || e).slice(0, 200) }, 500);
  }
};
