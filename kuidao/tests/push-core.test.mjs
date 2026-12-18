import { test } from "node:test";
import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHmac, createPublicKey, randomBytes, verify } from "node:crypto";
import { encryptPayload, generateVapidKeys, pushBody, validSubscription, vapidAuthorization } from "../src/server/push-core.ts";

const hmac = (k, d) => createHmac("sha256", k).update(d).digest();

// What a browser does with the message: the reverse of encryptPayload, written from RFC 8291.
function decrypt(body, ua, authSecret) {
  const salt = body.subarray(0, 16);
  const idlen = body[20];
  const asPublic = body.subarray(21, 21 + idlen);
  const data = body.subarray(21 + idlen);
  const shared = ua.computeSecret(asPublic);
  const prkKey = hmac(authSecret, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from("WebPush: info\0"), ua.getPublicKey(), asPublic, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);
  const d = createDecipheriv("aes-128-gcm", cek, nonce);
  d.setAuthTag(data.subarray(data.length - 16));
  const out = Buffer.concat([d.update(data.subarray(0, data.length - 16)), d.final()]);
  assert.equal(out[out.length - 1], 2);
  return out.subarray(0, -1);
}

test("a browser can read what we encrypt", () => {
  const ua = createECDH("prime256v1");
  ua.generateKeys();
  const auth = randomBytes(16);
  const keys = { p256dh: ua.getPublicKey().toString("base64url"), auth: auth.toString("base64url") };
  assert.ok(validSubscription("https://fcm.googleapis.com/fcm/send/abc", keys));
  const msg = pushBody({ title: "New shift offer", body: "Mangrove Lane Home Care: Fri 8 AM to 2 PM, Coral Way", url: "/c/offers/1", tag: "offer-1" });
  const body = encryptPayload(msg, keys);
  assert.equal(body.readUInt32BE(16), 4096);
  assert.deepEqual(JSON.parse(decrypt(body, ua, auth).toString()).title, "New shift offer");
});

test("bad subscriptions are refused", () => {
  assert.equal(validSubscription("http://push.example/x", { p256dh: "AAAA", auth: "AAAA" }), false);
  assert.equal(validSubscription("not a url", { p256dh: "", auth: "" }), false);
  const ua = createECDH("prime256v1"); ua.generateKeys();
  const keys = { p256dh: ua.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  assert.equal(validSubscription("https://192.168.1.10/x", keys), false);
  assert.equal(validSubscription("https://fcm.googleapis.com.evil.example/x", keys), false);
  assert.ok(validSubscription("https://web.push.apple.com/QGuQ", keys));
  assert.ok(validSubscription("https://updates.push.services.mozilla.com/wpush/v2/x", keys));
});

test("the VAPID header verifies with the public key", () => {
  const v = { ...generateVapidKeys(), subject: "mailto:support@cercana.example" };
  const h = vapidAuthorization("https://updates.push.services.mozilla.com/wpush/v2/xyz", v, Date.UTC(2026, 11, 18));
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h);
  assert.equal(k, v.publicKey);
  const [hd, cl, sig] = jwt.split(".");
  const claims = JSON.parse(Buffer.from(cl, "base64url"));
  assert.equal(claims.aud, "https://updates.push.services.mozilla.com");
  assert.equal(claims.sub, "mailto:support@cercana.example");
  const pub = Buffer.from(v.publicKey, "base64url");
  const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
  assert.ok(verify("sha256", Buffer.from(`${hd}.${cl}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url")));
});

test("matches the RFC 8291 test vector", () => {
  const as = createECDH("prime256v1");
  as.setPrivateKey(Buffer.from("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw", "base64url"));
  const out = encryptPayload(Buffer.from("When I grow up, I want to be a watermelon"), {
    p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    auth: "BTBZMqHH6r4Tts7J_aSIgg",
  }, { salt: Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url"), serverKey: as });
  assert.equal(out.toString("base64url"),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});
