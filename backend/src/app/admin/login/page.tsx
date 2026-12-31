"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { LettsSsoButton } from "@/components/letts-sso-button";
import { loginLettsErrorMessage } from "@/lib/letts-errors";

function LoginPageInner() {
  const searchParams = useSearchParams();
  const error = loginLettsErrorMessage(searchParams.get("letts_error"));

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-indigo-500 rounded-xl flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-7 h-7 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Welcome back</h1>
          <p className="text-slate-400 mt-1">
            Sign in to your WebFeedback dashboard
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8 space-y-5">
          {error && (
            <div className="bg-red-50 text-red-700 text-sm px-4 py-3 rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <LettsSsoButton
            intent="login"
            next={searchParams.get("next") ?? undefined}
            variant="light"
            offerSwitch={Boolean(error)}
          />

          <p className="text-center text-sm text-gray-500">
            New here?{" "}
            <a
              href="/setup"
              className="text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Create an account
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 px-4 text-slate-400 text-sm">
          Loading…
        </div>
      }
    >
      <LoginPageInner />
    </Suspense>
  );
}
