import { admin, json, uidFromRequest, settle } from "./_qpay.mjs";

// The app polls this after showing the QR. It re-checks with QPay, so it works even if the callback is late.
export default async (req) => {
  const uid = await uidFromRequest(req);
  if (!uid) return json({ error: "unauthorized" }, 401);
  const ref = new URL(req.url).searchParams.get("ref") || "";
  try {
    const snap = await admin().db.collection("payments").doc(ref).get();
    if (!snap.exists || snap.data().uid !== uid) return json({ status: "unknown" }, 404);
    return json(await settle(ref));
  } catch (e) {
    console.error(e);
    return json({ error: "status_failed" }, 500);
  }
};
