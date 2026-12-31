import test from "node:test";
import assert from "node:assert/strict";
import { SignJWT } from "jose";
import { safeNext, verifiedIdentity } from "../src/lib/identity.ts";
import { signLettsSetupAssertion, verifyLettsSetupAssertion } from "../src/lib/letts-auth.ts";
import { createToken, verifyToken } from "../src/lib/session-token.ts";

const person = { sub: "abc", email: "Jo@Letts.Group ", email_verified: true, name: " Jo " };

test("only a verified email is an identity, in lower case", () => {
  assert.deepEqual(verifiedIdentity(person), { sub: "abc", email: "jo@letts.group", name: "Jo" });
  for (const email_verified of [undefined, false, null, "true", 1]) {
    assert.equal(verifiedIdentity({ ...person, email_verified }), null);
  }
  for (const email of [undefined, "", "jo", "a b@letts.group", 7]) {
    assert.equal(verifiedIdentity({ ...person, email }), null);
  }
  assert.equal(verifiedIdentity({ ...person, sub: "" }), null);
  assert.equal(verifiedIdentity(null), null);
});

test("sign-in returns only to admin and connect pages on this site", () => {
  for (const path of ["/admin", "/admin/sites/x?tab=1", "/connect/lettsos?name=A%26B&url=https%3A%2F%2Fa.example"]) {
    assert.equal(safeNext(path), path);
  }
  for (const path of [
    undefined, null, "", "admin", "//evil.example", "/\\evil.example", "https://evil.example/admin",
    "/admin/../api/x", "/admin/login", "/admin/login?next=/admin", "/adminx", "/api/setup",
    "/admin\n//evil.example", "/admin/" + "a".repeat(1500),
  ]) {
    assert.equal(safeNext(path), "", String(path));
  }
});

test("a session opened before password sign-in was removed is refused", async () => {
  const payload = { adminId: "a", tenantId: "t", role: "owner", isSuperAdmin: false };
  assert.equal((await verifyToken(await createToken(payload)))?.adminId, "a");
  const old = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(new TextEncoder().encode("change-me-in-production-please"));
  assert.equal(await verifyToken(old), null);
});

test("setting up an account keeps the person's own LettsAuth id", async () => {
  const identity = { sub: "abc", email: "jo@letts.group", name: null };
  assert.deepEqual(await verifyLettsSetupAssertion(await signLettsSetupAssertion(identity)), identity);
  assert.equal(await verifyLettsSetupAssertion("nonsense"), null);
});
