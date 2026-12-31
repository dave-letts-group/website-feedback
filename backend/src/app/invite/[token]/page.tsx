"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { LettsSsoButton } from "@/components/letts-sso-button";
import { inviteLettsErrorMessage } from "@/lib/letts-errors";

interface InviteDetails {
  email: string;
  role: string;
  tenantName: string;
  expiresAt: string;
}

const ROLE_LABEL: Record<string, string> = {
  owner: "an Owner",
  admin: "an Admin",
  member: "a Member",
};

function InviteAcceptInner() {
  const params = useParams();
  const searchParams = useSearchParams();
  const token = params.token as string;

  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  const lettsUrlError = inviteLettsErrorMessage(searchParams.get("letts_error"));

  useEffect(() => {
    async function fetchInvite() {
      try {
        const res = await fetch(`/api/team/invites/${token}`);
        const data = await res.json();
        if (!res.ok) {
          setFetchError(data.error || "This invite is invalid or has expired.");
          return;
        }
        setInvite(data);
      } catch {
        setFetchError("Failed to load invite details.");
      } finally {
        setLoading(false);
      }
    }
    fetchInvite();
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-indigo-500 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Join the Team</h1>
          <p className="text-slate-400 mt-1">Accept your invite to get started</p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl shadow-2xl p-8 text-center">
            <div className="inline-block w-6 h-6 border-2 border-gray-300 border-t-indigo-500 rounded-full animate-spin" />
            <p className="mt-3 text-gray-500 text-sm">Loading invite details...</p>
          </div>
        ) : fetchError ? (
          <div className="bg-white rounded-2xl shadow-2xl p-8 text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Invalid Invite</h2>
            <p className="text-gray-500 text-sm mb-6">{fetchError}</p>
            <a
              href="/admin/login"
              className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Go to Sign In
            </a>
          </div>
        ) : invite ? (
          <div className="bg-white rounded-2xl shadow-2xl p-8">
            <div className="text-center mb-6">
              <p className="text-gray-700">
                You&apos;ve been invited to join{" "}
                <span className="font-semibold text-gray-900">{invite.tenantName}</span>{" "}
                as {ROLE_LABEL[invite.role] || invite.role}
              </p>
              <p className="text-sm text-gray-400 mt-1">{invite.email}</p>
            </div>

            <div className="space-y-5">
              {lettsUrlError && (
                <div className="bg-amber-50 text-amber-900 text-sm px-4 py-3 rounded-lg border border-amber-100">
                  {lettsUrlError}
                </div>
              )}

              <LettsSsoButton
                intent="invite"
                inviteToken={token}
                variant="light"
                offerSwitch={Boolean(lettsUrlError)}
              />
              <p className="text-center text-sm text-gray-500">
                Sign in to LettsAuth with {invite.email}, or create a LettsAuth
                account with that address.
              </p>
            </div>

            <p className="text-center text-sm text-gray-500 mt-5">
              Already have an account?{" "}
              <a href="/admin/login" className="text-indigo-600 hover:text-indigo-700 font-medium">
                Sign in
              </a>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function InviteAcceptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 px-4 text-slate-400 text-sm">
          Loading…
        </div>
      }
    >
      <InviteAcceptInner />
    </Suspense>
  );
}
