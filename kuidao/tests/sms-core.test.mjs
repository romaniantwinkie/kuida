// Run: node --test tests/sms-core.test.mjs   (Node 22.18+ loads the .ts module directly)
import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyInbound, offerText, toE164, twilioSignature, validTwilioSignature, wonText, twiml } from "../src/server/sms-core.ts";

test("phone numbers", () => {
  assert.equal(toE164("(305) 555-0142"), "+13055550142");
  assert.equal(toE164("1-305-555-0142"), "+13055550142");
  assert.equal(toE164("+1 305 555 0142"), "+13055550142");
  assert.equal(toE164("555-0142"), null);
  assert.equal(toE164("(105) 555-0142"), null);
  assert.equal(toE164(""), null);
});

test("keywords", () => {
  assert.deepEqual(classifyInbound(" stop "), { kind: "stop", lang: null });
  assert.deepEqual(classifyInbound("Parar."), { kind: "stop", lang: "es" });
  assert.deepEqual(classifyInbound("CANCELAR"), { kind: "stop", lang: "es" });
  assert.deepEqual(classifyInbound("ayuda"), { kind: "help", lang: "es" });
  assert.deepEqual(classifyInbound("Info"), { kind: "help", lang: null });
  assert.deepEqual(classifyInbound("unstop"), { kind: "start", lang: null });
  assert.deepEqual(classifyInbound("1"), { kind: "accept", lang: null });
  assert.deepEqual(classifyInbound("2!"), { kind: "decline", lang: null });
  assert.deepEqual(classifyInbound("stop texting me please"), { kind: "other", lang: null });
});

test("offer wording matches the 10DLC samples", () => {
  const f = { agency: "Mangrove Lane Home Care", startsAt: new Date("2026-12-23T12:00:00Z"), endsAt: new Date("2026-12-23T20:00:00Z"),
    timeZone: "America/New_York", area: "Little Havana", zip: "33135", role: "HHA", payMin: 18, payMax: 18 };
  assert.equal(offerText("en", f), "Cercana: New shift from Mangrove Lane Home Care: Wed Dec 23, 7:00am-3:00pm, Little Havana 33135, HHA, $18/hr. Reply 1 to accept or 2 to pass. Reply STOP to opt out.");
  const es = offerText("es", { ...f, payMax: 20.5 });
  assert.match(es, /^Cercana: Nuevo turno de Mangrove Lane Home Care: mi(é|e) 23 dic, 7:00am-3:00pm, Little Havana 33135, HHA, \$18-20\.50\/h\. Responda 1 para aceptar o 2 para rechazar\. Responda STOP para cancelar\.$/);
  assert.equal(wonText("en", f), "Cercana: You got the Dec 23 7:00am shift with Mangrove Lane Home Care. They will send you the visit details directly.");
  assert.ok(offerText("en", f).length <= 160 * 2);
});

test("twilio signature (Twilio's documented example)", () => {
  const url = "https://mycompany.com/myapp.php?foo=1&bar=2";
  const params = { CallSid: "CA1234567890ABCDE", Caller: "+12349013030", Digits: "1234", From: "+12349013030", To: "+18005551212" };
  assert.equal(twilioSignature("12345", url, params), "0/KCTR6DLpKmkAf8muzZqo1nDgQ=");
  assert.ok(validTwilioSignature("12345", url, params, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="));
  assert.ok(!validTwilioSignature("12345", url, { ...params, Digits: "9" }, "0/KCTR6DLpKmkAf8muzZqo1nDgQ="));
  assert.ok(!validTwilioSignature("12345", url, params, null));
});

test("twiml escapes", () => {
  assert.equal(twiml("A & B <c>"), '<?xml version="1.0" encoding="UTF-8"?><Response><Message>A &amp; B &lt;c&gt;</Message></Response>');
});
