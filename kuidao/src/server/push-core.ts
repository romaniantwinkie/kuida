// Web Push without a library: message encryption (RFC 8291, aes128gcm) and VAPID sign-in (RFC 8292).
// Pure functions only, so the tests can run them without a database or a push service.
import { createCipheriv, createECDH, createHmac, createPrivateKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";

const b64u = (b: Buffer) => b.toString("base64url");
const fromB64u = (s: string) => Buffer.from(s, "base64url");
const hmac = (key: Buffer, data: Buffer) => createHmac("sha256", key).update(data).digest();

export type PushKeys = { p256dh: string; auth: string };
export type Vapid = { publicKey: string; privateKey: string; subject: string };

/** Makes a VAPID key pair for the env file: the public key is 65 raw bytes, the private key 32, both base64url. */
export function generateVapidKeys() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const pub = publicKey.export({ format: "jwk" });
  const priv = privateKey.export({ format: "jwk" });
  return {
    publicKey: b64u(Buffer.concat([Buffer.from([4]), fromB64u(pub.x!), fromB64u(pub.y!)])),
    privateKey: priv.d!,
  };
}

// The push services browsers use. The server posts to a subscription's endpoint, so only these hosts
// are accepted; anything else could point the server at an address inside the network.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

/** Checks the shape of a browser subscription before it is stored. */
export function validSubscription(endpoint: string, keys: PushKeys): boolean {
  try {
    const u = new URL(endpoint);
    if (u.protocol !== "https:" || u.port || !PUSH_HOSTS.some((h) => h.test(u.hostname))) return false;
    return fromB64u(keys.p256dh).length === 65 && fromB64u(keys.p256dh)[0] === 4 && fromB64u(keys.auth).length === 16;
  } catch {
    return false;
  }
}

/** Encrypts one push message for one subscription. Returns the request body. */
export function encryptPayload(plaintext: Buffer, keys: PushKeys, opts: { salt?: Buffer; serverKey?: ReturnType<typeof createECDH> } = {}) {
  const uaPublic = fromB64u(keys.p256dh);
  const authSecret = fromB64u(keys.auth);
  const ecdh = opts.serverKey ?? createECDH("prime256v1");
  if (!opts.serverKey) ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const shared = ecdh.computeSecret(uaPublic);

  const prkKey = hmac(authSecret, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from("WebPush: info\0"), uaPublic, asPublic, Buffer.from([1])]));
  const salt = opts.salt ?? randomBytes(16);
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from("Content-Encoding: aes128gcm\0\x01")).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from("Content-Encoding: nonce\0\x01")).subarray(0, 12);

  const cipher = createCipheriv("aes-128-gcm", cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, body]);
}

/** The Authorization header for one push service, signed with the VAPID private key. Valid for 12 hours. */
export function vapidAuthorization(endpoint: string, vapid: Vapid, now = Date.now()): string {
  const aud = new URL(endpoint).origin;
  const header = b64u(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64u(Buffer.from(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: vapid.subject })));
  const pub = fromB64u(vapid.publicKey);
  const key = createPrivateKey({
    format: "jwk",
    key: { kty: "EC", crv: "P-256", d: vapid.privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
  });
  const sig = sign("sha256", Buffer.from(`${header}.${claims}`), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${vapid.publicKey}`;
}

/** What the service worker gets. Kept small: push services cap a message at 4 KB. */
export type PushMessage = { title: string; body: string; url: string; tag?: string };

export function pushBody(m: PushMessage): Buffer {
  return Buffer.from(JSON.stringify({ title: m.title.slice(0, 80), body: m.body.slice(0, 300), url: m.url, tag: m.tag }));
}
