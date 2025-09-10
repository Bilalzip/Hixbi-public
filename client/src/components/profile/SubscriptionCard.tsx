// components/profile/SubscriptionCard.tsx
import { Crown, Shield, Zap, Star } from "lucide-react";
import { UserProfile } from "./UsageCard";

export interface PricingPlan {
    id: string;
    name: string;
    price: number;
    interval: 'month';
    features: string[];
    popular?: boolean;
  }
  
interface SubscriptionCardProps {
  profile: UserProfile;
  plans: PricingPlan[];
  onShowPricing: () => void;
  onCancelSubscription: () => void;
  subscriptionLoading: boolean;
}

export const SubscriptionCard = ({ 
  profile, 
  plans, 
  onShowPricing, 
  onCancelSubscription,
  subscriptionLoading 
}: SubscriptionCardProps) => {
  const getPlanIcon = (planId: string) => {
    switch (planId) {
      case 'pro': return <Zap className="w-5 h-5" />;
      default: return <Star className="w-5 h-5" />;
    }
  };

  const getPlanColor = (planId: string) => {
    switch (planId) {
      case 'pro': return 'text-blue-400 bg-blue-500/20 border-blue-500/30';
      default: return 'text-zinc-400 bg-zinc-500/20 border-zinc-500/30';
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2 mb-6">
        <Crown className="w-5 h-5" />
        Subscription
      </h2>

      {profile?.subscription && profile.subscription.plan !== 'free' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-zinc-800 rounded-lg">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${getPlanColor(profile.subscription.plan)}`}>
                {getPlanIcon(profile.subscription.plan)}
              </div>
              <div>
                <div className="text-zinc-100 font-medium capitalize">
                  {profile.subscription.plan} Plan
                </div>
                <div className="text-sm text-zinc-400">
                  {profile.subscription.status === 'active' ? 'Active' : profile.subscription.status}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-zinc-100 font-medium">
                ${plans.find(p => p.id === profile.subscription?.plan)?.price || 0}/mo
              </div>
              <div className="text-sm text-zinc-400">
                {profile.subscription.status === 'active' 
                  ? `Renews ${new Date(profile.subscription.currentPeriodEnd).toLocaleDateString()}`
                  : `Expires ${new Date(profile.subscription.currentPeriodEnd).toLocaleDateString()}`
                }
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={onShowPricing}
              className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-2 px-4 rounded-lg transition-colors"
            >
              Change Plan
            </button>
            {profile.subscription.status === 'active' && (
              <button
                onClick={onCancelSubscription}
                disabled={subscriptionLoading}
                className="flex-1 bg-red-500/20 hover:bg-red-500/30 text-red-400 py-2 px-4 rounded-lg transition-colors disabled:opacity-50"
              >
                {subscriptionLoading ? 'Canceling...' : 'Cancel'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-8">
          <Shield className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-zinc-300 mb-2">Free Plan</h3>
          <p className="text-zinc-500 mb-4">You're currently on the free plan</p>
          <button
            onClick={onShowPricing}
            className="bg-zinc-50 hover:bg-zinc-200 text-zinc-900 py-2 px-6 rounded-lg transition-colors"
          >
            Upgrade Now
          </button>
        </div>
      )}
    </div>
  );
};