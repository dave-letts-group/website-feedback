"use server";

import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { accountFor, createAccount } from "@/lib/accounts";
import { authCookie, createToken } from "@/lib/auth";
import { COOKIE_SETUP } from "@/lib/letts-auth";
import { handoffQuery, readHandoff, returnUrl, type Handoff } from "@/lib/connect";
import { connectCaller } from "./caller";

const PAGE = "/connect/lettsos";

function text(data: FormData, key: string, max: number) {
  const value = data.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function read(data: FormData): Handoff {
  if (!process.env.LETTSOS_RETURN_URL) notFound();
  const handoff = readHandoff(
    Object.fromEntries(
      ["state", "name", "url", "ref"].map((key) => [key, text(data, key, 500)]),
    ),
  );
  if (!handoff) redirect(PAGE);
  return handoff;
}

function again(handoff: Handoff, problem: string): never {
  redirect(`${PAGE}?${handoffQuery(handoff)}&problem=${problem}`);
}

function finish(handoff: Handoff, ref: string): never {
  redirect(
    returnUrl(process.env.LETTSOS_RETURN_URL, "feedback", {
      state: handoff.state,
      ref,
      status: "ready",
    })!,
  );
}

export async function createSite(data: FormData) {
  const handoff = read(data);
  const caller = await connectCaller();
  if (!caller) redirect(`${PAGE}?${handoffQuery(handoff)}`);

  const site = {
    name: text(data, "siteName", 80),
    domain: text(data, "domain", 500) || null,
  };
  if (!site.name) again(handoff, "name");

  let ref: string;
  if (caller.kind === "new") {
    if (await accountFor(caller.identity)) again(handoff, "account");
    const created = await createAccount(caller.identity, site);
    const store = await cookies();
    store.set(
      "auth-token",
      await createToken({
        adminId: created.admin.id,
        tenantId: created.tenant.id,
        role: created.admin.role,
        isSuperAdmin: false,
      }),
      authCookie,
    );
    store.delete(COOKIE_SETUP);
    ref = created.site.id;
  } else {
    if (!caller.canManage) again(handoff, "role");
    const created = await prisma.site.create({
      data: { ...site, tenantId: caller.tenantId },
      select: { id: true },
    });
    ref = created.id;
  }
  redirect(`${PAGE}?${handoffQuery({ ...handoff, ref })}&created=1`);
}

/** Connect a site that already exists. Nothing about it changes. */
export async function connectSite(data: FormData) {
  const handoff = read(data);
  const caller = await connectCaller();
  if (caller?.kind !== "member") redirect(`${PAGE}?${handoffQuery(handoff)}`);
  const site = await prisma.site.findFirst({
    where: { id: text(data, "site", 80), tenantId: caller.tenantId },
    select: { id: true },
  });
  if (!site) again(handoff, "site");
  finish(handoff, site.id);
}

export async function updateSite(data: FormData) {
  const handoff = read(data);
  const caller = await connectCaller();
  if (caller?.kind !== "member") redirect(`${PAGE}?${handoffQuery(handoff)}`);
  if (!caller.canManage) again(handoff, "role");
  const name = text(data, "siteName", 80);
  if (!name) again(handoff, "name");
  const { count } = await prisma.site.updateMany({
    where: { id: handoff.ref, tenantId: caller.tenantId },
    data: { name, domain: text(data, "domain", 500) || null },
  });
  if (!count) again({ ...handoff, ref: "" }, "site");
  finish(handoff, handoff.ref);
}
