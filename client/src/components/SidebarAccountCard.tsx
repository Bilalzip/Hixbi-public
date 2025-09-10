"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { User, UserCircle } from "lucide-react";

type Plan = "free" | "pro";
type PlanStatus = "active" | "cancelled" | "expired" | "suspended";

type ProfileShape = {
  subscription?: {
    plan: Plan;
    status: PlanStatus;
    cancelAtPeriodEnd?: boolean;
    currentPeriodEnd?: string;
  };
};

function PlanBadge({
  plan = "free",
  status = "active",
  compact = true,
}: {
  plan?: Plan;
  status?: PlanStatus;
  compact?: boolean;
}) {
  const isProActive = plan === "pro" && status === "active";
  const label = isProActive ? "Pro" : "Free";
  const base =
    "inline-flex items-center rounded border " +
    (compact ? "text-[10px] px-1.5 py-0.5" : "text-xs px-2 py-0.5");
  const theme = isProActive
    ? "bg-emerald-600/20 text-emerald-300 border-emerald-700/40"
    : "bg-zinc-700/30 text-zinc-300 border-zinc-600/50";

  return (
    <span
      className={`${base} ${theme}`}
      title={isProActive ? "Pro plan (active)" : "Free plan"}
    >
      {label}
    </span>
  );
}

export default function SidebarAccountCard() {
  const { data: session } = useSession();
  const router = useRouter();

  const [profile, setProfile] = useState<ProfileShape | null>(null);
  const [loading, setLoading] = useState<boolean>(false);


  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/profile", { method: "GET" });
        if (!res.ok) {
          if (!cancelled) setProfile({ subscription: { plan: "free", status: "active" } });
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setProfile({
            subscription: data?.subscription
              ? {
                  plan: data.subscription.plan,
                  status: data.subscription.status,
                  cancelAtPeriodEnd: data.subscription.cancelAtPeriodEnd,
                  currentPeriodEnd: data.subscription.currentPeriodEnd,
                }
              : { plan: "free", status: "active" },
          });
        }
      } catch {
        if (!cancelled) setProfile({ subscription: { plan: "free", status: "active" } });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const plan = profile?.subscription?.plan ?? "free";
  const status = profile?.subscription?.status ?? "active";

  return (
    <div className="p-3 border-t border-zinc-800 space-y-2">
   
      <button
        onClick={() => router.push("/profile")}
        className="w-full flex items-center gap-3 p-3 bg-zinc-800/50 hover:bg-zinc-800 rounded-lg transition-colors"
      >
        <div className="w-8 h-8 bg-zinc-700 rounded-lg flex items-center justify-center">
          <UserCircle className="w-4 h-4 text-zinc-300" />
        </div>
        <div className="flex-1 text-left">
          <div className="text-sm text-zinc-200">Profile</div>
          <div className="text-xs text-zinc-500">Account & subscription</div>
        </div>
        {!loading && <PlanBadge plan={plan} status={status} compact />}
      </button>

      {/* Email + sign out */}
      <div className="flex items-center gap-3 p-3 bg-zinc-800/50 rounded-lg">
        <div className="w-8 h-8 bg-zinc-700 rounded-lg flex items-center justify-center">
          <User className="w-4 h-4 text-zinc-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="text-sm text-zinc-300 truncate">
              {session?.user?.email ?? "—"}
            </div>
            {!loading && <PlanBadge plan={plan} status={status} compact />}
          </div>
        </div>
        <button
          onClick={() => signOut()}
          className="text-xs text-zinc-500 hover:text-zinc-400 transition-colors"
          aria-label="Sign out"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
