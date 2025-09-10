import { BarChart3 } from "lucide-react";
export interface UserProfile {
    name: string;
    email: string;
    createdAt: string;
    subscription?: {
      plan: 'free' | 'pro';
      status: 'active' | 'cancelled' | 'expired' | 'suspended';
      currentPeriodEnd: string;
      cancelAtPeriodEnd: boolean;
    };
    usage?: {
      messagesUsed: number;
      messagesLimit: number;
      chatSessionsUsed: number;
      chatSessionsLimit: number;
      periodEnd: string;
    };
  }
  

interface UsageCardProps {
  usage: UserProfile['usage'];
}

export const UsageCard = ({ usage }: UsageCardProps) => {
  if (!usage) return null;

  const messageProgress = usage.messagesLimit > 0 ? (usage.messagesUsed / usage.messagesLimit) * 100 : 0;
  const chatProgress = usage.chatSessionsLimit > 0 ? (usage.chatSessionsUsed / usage.chatSessionsLimit) * 100 : 0;

  const getProgressColor = (progress: number) => {
    if (progress > 80) return 'bg-red-500';
    if (progress > 60) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-6">
        <BarChart3 className="w-5 h-5" />
        Usage Statistics
      </h2>
      
      <div className="space-y-4">
        {/* Messages Usage */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-zinc-300">Messages</span>
            <span className="text-sm text-zinc-400">
              {usage.messagesUsed} / {usage.messagesLimit === -1 ? '∞' : usage.messagesLimit}
            </span>
          </div>
          <div className="w-full bg-zinc-800 rounded-full h-2">
            <div 
              className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(messageProgress)}`}
              style={{ width: `${Math.min(messageProgress, 100)}%` }}
            />
          </div>
        </div>

        {/* Chat Sessions Usage */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-zinc-300">Chat Sessions</span>
            <span className="text-sm text-zinc-400">
              {usage.chatSessionsUsed} / {usage.chatSessionsLimit === -1 ? '∞' : usage.chatSessionsLimit}
            </span>
          </div>
          {usage.chatSessionsLimit !== -1 ? (
            <div className="w-full bg-zinc-800 rounded-full h-2">
              <div 
                className={`h-2 rounded-full transition-all duration-300 ${getProgressColor(chatProgress)}`}
                style={{ width: `${Math.min(chatProgress, 100)}%` }}
              />
            </div>
          ) : (
            <div className="text-sm text-green-400">Unlimited</div>
          )}
        </div>

        <div className="pt-2 border-t border-zinc-800">
          <div className="text-xs text-zinc-500">
            Resets on {new Date(usage.periodEnd).toLocaleDateString()}
          </div>
        </div>
      </div>
    </div>
  );
};