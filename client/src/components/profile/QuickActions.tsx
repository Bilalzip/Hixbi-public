// components/profile/QuickActions.tsx
import { signOut } from "next-auth/react";
import { Crown, LogOut } from "lucide-react";

interface QuickActionsProps {
  onShowPricing: () => void;
}

export const QuickActions = ({ onShowPricing }: QuickActionsProps) => {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
      <h3 className="text-lg font-semibold text-zinc-100 mb-4">Quick Actions</h3>
      <div className="space-y-3">
        <button
          onClick={onShowPricing}
          className="w-full flex items-center gap-3 p-3 text-left text-zinc-300 hover:bg-zinc-800 rounded-lg transition-colors"
        >
          <Crown className="w-4 h-4" />
          Manage Subscription
        </button>
        <button
          onClick={() => signOut()}
          className="w-full flex items-center gap-3 p-3 text-left text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
};