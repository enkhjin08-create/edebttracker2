import { settle } from "./_qpay.mjs";

// QPay calls this after a payment. Nothing in the request is trusted: we only use it as a trigger,
// then ask QPay itself whether the invoice is paid.
export default async (req) => {
  const ref = new URL(req.url).searchParams.get("ref") || "";
  try {
    if (ref) await settle(ref);
  } catch (e) {
    console.error(e);
  }
  return new Response("SUCCESS", { status: 200 });
};
