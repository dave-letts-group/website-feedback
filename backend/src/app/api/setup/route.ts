import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { accountFor, createAccount } from "@/lib/accounts";
import { attachSession } from "@/lib/auth";
import { verifyNotionCredentials } from "@/lib/notion";
import { verifyGithubCredentials } from "@/lib/github";
import { verifyWebhookCredentials } from "@/lib/webhook";
import {
  COOKIE_SETUP,
  clearLettsSetupAssertionCookie,
  verifyLettsSetupAssertion,
} from "@/lib/letts-auth";

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const identity = await verifyLettsSetupAssertion(
      cookieStore.get(COOKIE_SETUP)?.value,
    );
    if (!identity) {
      return NextResponse.json(
        { error: "Sign in with LettsAuth first, then set up your site." },
        { status: 401 },
      );
    }

    const {
      tenantName,
      domain,
      notionApiKey,
      notionDbId,
      githubToken,
      githubRepo,
      webhookUrl,
      webhookToken,
    } = await request.json();

    if (!tenantName?.trim()) {
      return NextResponse.json(
        { error: "Site name is required" },
        { status: 400 },
      );
    }

    const nKey = notionApiKey?.trim() || "";
    const nDb = notionDbId?.trim() || "";
    const hasNotion = !!(nKey && nDb);
    if (nKey && !nDb) {
      return NextResponse.json(
        { error: "Notion Database ID is required when providing an API key" },
        { status: 400 }
      );
    }
    if (!nKey && nDb) {
      return NextResponse.json(
        { error: "Notion API Key is required when providing a Database ID" },
        { status: 400 }
      );
    }
    if (hasNotion) {
      const check = await verifyNotionCredentials(nKey, nDb);
      if (!check.valid) {
        return NextResponse.json(
          { error: `Notion: ${check.error}` },
          { status: 400 }
        );
      }
    }

    const gToken = githubToken?.trim() || "";
    const gRepo = githubRepo?.trim() || "";
    const hasGithub = !!(gToken && gRepo);
    if (gToken && !gRepo) {
      return NextResponse.json(
        { error: "GitHub repository is required when providing a token" },
        { status: 400 }
      );
    }
    if (!gToken && gRepo) {
      return NextResponse.json(
        { error: "GitHub token is required when providing a repository" },
        { status: 400 }
      );
    }
    if (hasGithub) {
      const check = await verifyGithubCredentials(gToken, gRepo);
      if (!check.valid) {
        return NextResponse.json(
          { error: `GitHub: ${check.error}` },
          { status: 400 }
        );
      }
    }

    const wUrl = webhookUrl?.trim() || "";
    const wToken = webhookToken?.trim() || "";
    const hasWebhook = !!(wUrl && wToken);
    if (wUrl && !wToken) {
      return NextResponse.json(
        { error: "Webhook bearer token is required when providing a callback URL" },
        { status: 400 }
      );
    }
    if (!wUrl && wToken) {
      return NextResponse.json(
        { error: "Webhook callback URL is required when providing a bearer token" },
        { status: 400 }
      );
    }
    if (hasWebhook) {
      const check = await verifyWebhookCredentials(wUrl, wToken);
      if (!check.valid) {
        return NextResponse.json(
          { error: `Webhook: ${check.error}` },
          { status: 400 }
        );
      }
    }

    if (await accountFor(identity)) {
      return NextResponse.json(
        { error: "You already have an account. Sign in instead." },
        { status: 409 },
      );
    }

    const { tenant, admin, site } = await createAccount(identity, {
      name: tenantName.trim(),
      domain: domain?.trim() || null,
      notionApiKey: hasNotion ? nKey : null,
      notionDbId: hasNotion ? nDb : null,
      githubToken: hasGithub ? gToken : null,
      githubRepo: hasGithub ? gRepo : null,
      webhookUrl: hasWebhook ? wUrl : null,
      webhookToken: hasWebhook ? wToken : null,
    });

    const response = NextResponse.json({
      success: true,
      siteKey: site.siteKey,
      tenantId: tenant.id,
      siteId: site.id,
    });
    await attachSession(response, admin);
    clearLettsSetupAssertionCookie(response);

    return response;
  } catch (error) {
    console.error("Setup error:", error);
    const message =
      error instanceof Error ? error.message : "Internal server error";
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}
