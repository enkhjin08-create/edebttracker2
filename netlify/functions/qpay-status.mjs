export default async (req) => {
  const jr = (body, status) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  try {
    const { admin, uidFromRequest, settle } = await import("./_qpay.mjs");
    const uid = await uidFromRequest(req);
    if (!uid) return jr({ error: "unauthorized" }, 401);
    const ref = new URL(req.url).searchParams.get("ref") || "";
    const snap = await admin().db.collection("payments").doc(ref).get();
    if (!snap.exists || snap.data().uid !== uid) return jr({ status: "unknown" }, 404);
    return jr(await settle(ref), 200);
  } catch (e) {
    console.error(e);
    return jr({ error: "status_failed", detail: String((e && e.message) || e).slice(0, 200) }, 500);
  }
};
