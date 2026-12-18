import "server-only";
import { validTwilioSignature } from "@/server/sms-core";
import { TWILIO_AUTH_TOKEN, webhookUrl } from "@/server/sms";

/**
 * Reads Twilio's form post and checks its signature against the public URL.
 * Without an auth token, posts are accepted only outside production, for local testing with curl.
 */
export async function twilioForm(req: Request, path: string): Promise<Record<string, string> | null> {
  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => { if (typeof v === "string") params[k] = v; });
  if (!TWILIO_AUTH_TOKEN) return process.env.NODE_ENV === "production" ? null : params;
  return validTwilioSignature(TWILIO_AUTH_TOKEN, webhookUrl(path), params, req.headers.get("x-twilio-signature")) ? params : null;
}
