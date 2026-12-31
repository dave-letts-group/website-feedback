import { prisma } from "./db";
import type { VerifiedIdentity } from "./identity";

/**
 * The account for a LettsAuth person: by LettsAuth id first, then by verified
 * email in any letter case. Linking happens the first time they sign in.
 * "conflict" means the email belongs to an account linked to someone else.
 */
export async function accountFor(identity: VerifiedIdentity) {
  const linked = await prisma.admin.findUnique({
    where: { lettsSub: identity.sub },
  });
  if (linked) return linked;

  const matches = await prisma.admin.findMany({
    where: { email: { equals: identity.email, mode: "insensitive" } },
    take: 2,
  });
  if (matches.length === 0) return null;
  // Two accounts differing only in letter case: a person has to sort that out.
  if (matches.length > 1 || matches[0].lettsSub) return "conflict" as const;
  return prisma.admin.update({
    where: { id: matches[0].id },
    data: { lettsSub: identity.sub },
  });
}

export interface NewSite {
  name: string;
  domain: string | null;
  notionApiKey?: string | null;
  notionDbId?: string | null;
  githubToken?: string | null;
  githubRepo?: string | null;
  webhookUrl?: string | null;
  webhookToken?: string | null;
}

/** A new team owned by this person, with its first site. */
export async function createAccount(
  identity: VerifiedIdentity,
  site: NewSite,
  adminName?: string | null,
) {
  const tenant = await prisma.tenant.create({
    data: {
      name: site.name,
      admins: {
        create: {
          email: identity.email,
          lettsSub: identity.sub,
          name: adminName || identity.name,
          role: "owner",
        },
      },
      sites: {
        create: {
          ...site,
          notionEnabled: Boolean(site.notionApiKey && site.notionDbId),
          githubEnabled: Boolean(site.githubToken && site.githubRepo),
          webhookEnabled: Boolean(site.webhookUrl && site.webhookToken),
        },
      },
    },
    include: { admins: true, sites: { select: { id: true, siteKey: true } } },
  });
  return { tenant, admin: tenant.admins[0], site: tenant.sites[0] };
}
