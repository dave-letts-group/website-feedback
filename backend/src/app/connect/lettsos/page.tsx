import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { handoffQuery, readHandoff, returnUrl, type Handoff } from "@/lib/connect";
import { createSite, updateSite, connectSite } from "./actions";
import { connectCaller } from "./caller";
import { SubmitButton } from "./submit-button";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Connect LettsFeedback to LettsOS",
  referrer: "same-origin" as const,
};

const PROBLEMS: Record<string, string> = {
  name: "Enter a site name.",
  role: "Only an owner or admin of your team can do that. You can still use a site you already have.",
  site: "That site is no longer in your team. Choose another, or create one.",
  account: "You already have an account. Sign in again to see your sites.",
};

const input =
  "w-full px-4 py-2.5 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-gray-900";
const card = "bg-white rounded-2xl shadow-xl border border-gray-100 p-8 space-y-5";

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50 px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <p className="text-sm font-medium text-indigo-600">LettsFeedback</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900 break-words">{title}</h1>
        </div>
        {children}
      </div>
    </main>
  );
}

function Hidden({ handoff }: { handoff: Handoff }) {
  return (
    <>
      {Object.entries(handoff).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
    </>
  );
}

function SiteFields({ name, domain }: { name: string; domain: string }) {
  return (
    <>
      <label className="block text-sm font-medium text-gray-700">
        Site name
        <input name="siteName" defaultValue={name} maxLength={80} required className={`mt-1.5 ${input}`} />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        Allowed domains
        <input name="domain" defaultValue={domain} maxLength={500} placeholder="example.com" className={`mt-1.5 ${input}`} />
        <span className="mt-1 block text-xs font-normal text-gray-500">
          Separate with commas. Subdomains are included. Leave empty to allow any domain.
        </span>
      </label>
    </>
  );
}

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const home = returnUrl(process.env.LETTSOS_RETURN_URL, "feedback");
  if (!home) notFound();

  const params = await searchParams;
  const handoff = readHandoff(params);
  if (!handoff) {
    return (
      <Shell title="This link is incomplete">
        <div className={card}>
          <p className="text-sm text-gray-600">
            Go back to LettsOS and choose LettsFeedback again.
          </p>
          <a href={home} className="block text-center text-sm font-semibold text-indigo-600">
            Return to LettsOS
          </a>
        </div>
      </Shell>
    );
  }

  const here = `/connect/lettsos?${handoffQuery(handoff)}`;
  const signIn = `/api/auth/letts/start?intent=login&next=${encodeURIComponent(here)}`;
  const caller = await connectCaller();
  if (!caller) redirect(signIn);

  const sites =
    caller.kind === "member"
      ? await prisma.site.findMany({
          where: { tenantId: caller.tenantId },
          orderBy: { name: "asc" },
          select: { id: true, name: true, domain: true, siteKey: true },
        })
      : [];
  const connected = sites.find((site) => site.id === handoff.ref);
  const problem = typeof params.problem === "string" ? PROBLEMS[params.problem] : undefined;
  // Without www, because subdomains are included but the parent domain is not.
  const host = handoff.url ? new URL(handoff.url).hostname.replace(/^www\./, "") : "";
  const app = handoff.name || "your app";
  const canManage = caller.kind === "new" || caller.canManage;

  const account = (
    <p className="text-center text-sm text-gray-500">
      Signed in as <span className="font-medium text-gray-900">{caller.email}</span>.{" "}
      <a href={`${signIn}&switch=1`} className="font-medium text-indigo-600">
        Use another account
      </a>
    </p>
  );

  if (connected && params.created === "1") {
    return (
      <Shell title={`${connected.name} is ready`}>
        <div className={card}>
          <p className="text-sm text-gray-600">
            Add this site key to the feedback widget on your site. You can find it again under Sites.
          </p>
          <code className="block break-all rounded-lg bg-gray-900 p-4 text-emerald-400 select-all">
            {connected.siteKey}
          </code>
          <a
            href={returnUrl(process.env.LETTSOS_RETURN_URL, "feedback", {
              state: handoff.state,
              ref: connected.id,
              status: "ready",
            })!}
            className="block rounded-lg bg-indigo-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Return to LettsOS
          </a>
        </div>
        {account}
      </Shell>
    );
  }

  const alert = problem && (
    <p role="alert" className="rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
      {problem}
    </p>
  );

  if (connected) {
    const domains = (connected.domain ?? "").split(",").map((d) => d.trim()).filter(Boolean);
    // A site with no domains accepts any, so adding one would start refusing the others.
    if (host && domains.length && !domains.some((d) => host === d || host.endsWith(`.${d}`)))
      domains.push(host);
    return (
      <Shell title={`Update ${connected.name}`}>
        {alert}
        {canManage && (
          <form action={updateSite} className={card}>
            <Hidden handoff={handoff} />
            <p className="text-sm text-gray-600 break-words">
              Now: {connected.name}, {connected.domain || "any domain"}
            </p>
            <SiteFields name={handoff.name || connected.name} domain={domains.join(", ")} />
            <SubmitButton>Save and return to LettsOS</SubmitButton>
          </form>
        )}
        <form action={connectSite}>
          <Hidden handoff={handoff} />
          <input type="hidden" name="site" value={connected.id} />
          <SubmitButton plain>Keep it as it is</SubmitButton>
        </form>
        {account}
      </Shell>
    );
  }

  return (
    <Shell title={`Connect ${app}`}>
      {alert}
      {canManage && (
        <form action={createSite} className={card}>
          <Hidden handoff={handoff} />
          <h2 className="font-semibold text-gray-900">Create a new site</h2>
          <SiteFields name={handoff.name} domain={host} />
          <SubmitButton>Create site</SubmitButton>
        </form>
      )}
      {sites.length > 0 && (
        <form action={connectSite} className={card}>
          <Hidden handoff={handoff} />
          <h2 className="font-semibold text-gray-900">Use a site you already have</h2>
          <select name="site" aria-label="Site" className={input}>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.name}
                {site.domain ? ` (${site.domain})` : ""}
              </option>
            ))}
          </select>
          <SubmitButton plain>Use this site</SubmitButton>
        </form>
      )}
      {!canManage && sites.length === 0 && (
        <p className="text-center text-sm text-gray-600">
          Your team has no sites yet. Ask an owner or admin of your team to create one.
        </p>
      )}
      {account}
    </Shell>
  );
}
