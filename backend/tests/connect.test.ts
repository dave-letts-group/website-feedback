import test from "node:test";
import assert from "node:assert/strict";
import { handoffQuery, readHandoff, returnUrl, siteOrigin } from "../src/lib/connect.ts";

const state = "s".repeat(43);

test("handoff values are cleaned and survive a round trip", () => {
  const read = readHandoff({ state, name: '  <b>"Zoë" & 猫</b> ', url: "https://www.lettsart.com/", ref: "abc_1" });
  assert.deepEqual(read, { state, name: '<b>"Zoë" & 猫</b>', url: "https://www.lettsart.com", ref: "abc_1" });
  assert.deepEqual(readHandoff(Object.fromEntries(new URLSearchParams(handoffQuery(read!)))), read);
  assert.equal(Array.from(readHandoff({ state, name: "😀".repeat(200) })!.name).length, 80);
});

test("a link without one usable state is refused, and bad details are dropped", () => {
  for (const bad of [undefined, "", "short", "s".repeat(44), "s".repeat(42) + "/", [state, state]]) {
    assert.equal(readHandoff({ state: bad }), null);
  }
  assert.deepEqual(readHandoff({ state, name: ["a", "b"], url: "javascript:alert(1)", ref: "../x" }), {
    state, name: "", url: "", ref: "",
  });
});

test("only https origins and localhost count as a website", () => {
  assert.equal(siteOrigin("https://a.example/path?x"), "https://a.example");
  assert.equal(siteOrigin("http://localhost:3000"), "http://localhost:3000");
  for (const bad of ["http://a.example", "https://u:p@a.example", "ftp://a.example", "a.example", ""]) {
    assert.equal(siteOrigin(bad), "", bad);
  }
});

test("the way back comes only from this server's setting", () => {
  const configured = "https://lettsbilling-dev.online/os/connected";
  const back = new URL(returnUrl(configured, "feedback", { state, ref: "r1", status: "ready" })!);
  assert.equal(back.origin + back.pathname, configured);
  assert.deepEqual(Object.fromEntries(back.searchParams), { service: "feedback", state, ref: "r1", status: "ready" });
  assert.equal(returnUrl(configured, "feedback"), "https://lettsbilling-dev.online/os/workspace");
  assert.equal(returnUrl(undefined, "feedback"), null);
});
