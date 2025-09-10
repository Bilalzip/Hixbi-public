// components/profile/PricingView.tsx
import { ArrowLeft, Check, Zap, Star } from "lucide-react";
import { PricingPlan } from "./SubscriptionCard";
import { UserProfile } from "./UsageCard";


interface PricingViewProps {
  plans: PricingPlan[];
  profile: UserProfile | null;
  onBack: () => void;
  onSubscribe: (planId: string) => void;
  subscriptionLoading: boolean;
  error: string;
}

export const PricingView = ({ 
  plans, 
  profile, 
  onBack, 
  onSubscribe, 
  subscriptionLoading,
  error 
}: PricingViewProps) => {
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
    <div className="min-h-screen bg-zinc-950 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <button
            onClick={onBack}
            className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Choose Your Plan</h1>
            <p className="text-zinc-400">Upgrade to unlock premium features</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`bg-zinc-900 border rounded-xl p-6 relative ${
                plan.popular ? 'border-blue-500/50 ring-1 ring-blue-500/20' : 'border-zinc-800'
              }`}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-blue-500 text-white text-xs px-3 py-1 rounded-full font-medium">
                  Most Popular
                </div>
              )}
              
              <div className="text-center mb-6">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 ${getPlanColor(plan.id)}`}>
                  {getPlanIcon(plan.id)}
                </div>
                <h3 className="text-xl font-semibold text-zinc-100 mb-2">{plan.name}</h3>
                <div className="mb-4">
                  <span className="text-3xl font-bold text-zinc-100">${plan.price}</span>
                  <span className="text-zinc-400">/{plan.interval}</span>
                </div>
              </div>
              
              <ul className="space-y-3 mb-6">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-center gap-3 text-sm">
                    <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
                    <span className="text-zinc-300">{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => onSubscribe(plan.id)}
                disabled={subscriptionLoading || profile?.subscription?.plan === plan.id}
                className={`w-full py-2.5 px-4 rounded-lg font-medium transition-all duration-200 ${
                  profile?.subscription?.plan === plan.id
                    ? 'bg-zinc-700 text-zinc-400 cursor-not-allowed'
                    : plan.popular
                    ? 'bg-blue-500 hover:bg-blue-400 text-white'
                    : 'bg-zinc-50 hover:bg-zinc-200 text-zinc-900'
                }`}
              >
                {subscriptionLoading ? (
                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mx-auto"></div>
                ) : profile?.subscription?.plan === plan.id ? (
                  'Current Plan'
                ) : (
                  `Choose ${plan.name}`
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};