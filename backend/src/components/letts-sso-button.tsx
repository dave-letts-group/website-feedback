"use client";

export function LettsSsoButton({
  intent,
  inviteToken,
  next,
  variant = "dark",
  offerSwitch = false,
}: {
  intent: "login" | "setup" | "invite";
  inviteToken?: string;
  next?: string;
  variant?: "dark" | "light";
  /** After a refusal, because LettsAuth would otherwise sign in the same account again. */
  offerSwitch?: boolean;
}) {
  const qs = new URLSearchParams({ intent });
  if (inviteToken) qs.set("token", inviteToken);
  if (next) qs.set("next", next);
  const href = `/api/auth/letts/start?${qs.toString()}`;

  const light =
    variant === "light"
      ? "border border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
      : "border border-white/20 bg-white/10 text-white hover:bg-white/15";

  const button = (
    <a
      href={href}
      className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${light}`}
    >
      <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-indigo-600 text-[10px] font-bold text-white">
        L
      </span>
      Continue with LettsAuth
    </a>
  );
  if (!offerSwitch) return button;
  return (
    <>
      {button}
      <a
        href={`${href}&switch=1`}
        className="block text-center text-sm font-medium text-indigo-600 hover:text-indigo-700"
      >
        Use another account
      </a>
    </>
  );
}
