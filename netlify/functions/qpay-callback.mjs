// QPay calls this after a payment. Nothing in the request is trusted: it is only a trigger,
// then we ask QPay itself whether the invoice is paid.
export default async (req) => {
  const ref = new URL(req.url).searchParams.get("ref") || "";
  try {
    const { settle } = await import("./_qpay.mjs");
    if (ref) await settle(ref);
  } catch (e) {
    console.error(e);
  }
  return new Response("SUCCESS", { status: 200 });
};
