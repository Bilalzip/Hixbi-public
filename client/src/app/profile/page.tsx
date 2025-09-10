/* eslint-disable @typescript-eslint/no-unused-vars */
"use client";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { LoadingSpinner } from "@/components/profile/LoadingSpinner";
import { ErrorAlert } from "@/components/profile/ErrorAlert";
import { PersonalInfoCard } from "@/components/profile/PersonalInfoCard";
import {  UserProfile } from "@/components/profile/UsageCard";
import { PricingPlan, SubscriptionCard } from "@/components/profile/SubscriptionCard";
import { QuickActions } from "@/components/profile/QuickActions";
import { PricingView } from "@/components/profile/PricingView";

export default function ProfilePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPricing, setShowPricing] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const plans: PricingPlan[] = [
    {
      id: 'free',
      name: 'Free',
      price: 0,
      interval: 'month',
      features: [
        '10 messages per month',
        '1 chat session',
        'Gemini model only',
        'Basic support'
      ]
    },
    {
      id: 'pro',
      name: 'Pro',
      price: 8,
      interval: 'month',
      popular: true,
      features: [
        '2000 messages per month',
        'Unlimited chat sessions',
        'All AI models',
        'Priority support',
        'Advanced features'
      ]
    }
  ];
  
  useEffect(() => {
    if (session?.user?.email) {
      loadProfile();
    }
  }, [session]);
  

 
  
  const loadProfile = async () => {
    try {
      const response = await fetch('/api/profile', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        const data = await response.json();
        setProfile(data);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      setError('Failed to load profile data');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (name: string) => {
    setSaving(true);
    setError("");

    try {
      const response = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      
      if (response.ok) {
        const updatedProfile = await response.json();
        setProfile(updatedProfile);
      } else {
        throw new Error('Failed to update profile');
      }
    } catch (err) {
      setError('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSubscribe = async (planId: string) => {
    setSubscriptionLoading(true);
    try {
      const response = await fetch('/api/subscription/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.redirectUrl) {
          window.location.href = data.redirectUrl;
        } else if (data.checkoutUrl) {
          window.location.href = data.checkoutUrl;
        }
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create checkout session');
      }
    } catch (err) {
      console.error('Subscription error:', err);
      setError(err instanceof Error ? err.message : 'Failed to start subscription process');
    } finally {
      setSubscriptionLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!confirm('Are you sure you want to cancel your subscription?')) return;

    setSubscriptionLoading(true);
    try {
      const response = await fetch('/api/subscription/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.ok) {
        await loadProfile();
      } else {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to cancel subscription');
      }
    } catch (err) {
      console.error('Cancellation error:', err);
      setError(err instanceof Error ? err.message : 'Failed to cancel subscription');
    } finally {
      setSubscriptionLoading(false);
    }
  };

  // Loading state
  if (status === "loading" || loading) {
    return <LoadingSpinner />;
  }

  // Authentication check
  if (!session) {
    router.push('/sign-in');
    return null;
  }

  // Pricing view
  if (showPricing) {
    return (
      <PricingView
        plans={plans}
        profile={profile}
        onBack={() => setShowPricing(false)}
        onSubscribe={handleSubscribe}
        subscriptionLoading={subscriptionLoading}
        error={error}
      />
    );
  }

  // Main profile view
  return (
    <div className="min-h-screen bg-zinc-950 p-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-100">Profile Settings</h1>
            <p className="text-zinc-400">Manage your account and subscription</p>
          </div>
          <button
            onClick={() => router.back()}
            className="p-2 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
        
        {/* Error Alert */}
        {error && <ErrorAlert message={error} />}

        {/* Main Content */}
        {profile && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Main Content Area */}
            <div className="lg:col-span-2 space-y-6">
              <PersonalInfoCard
                profile={profile}
                onUpdateProfile={handleUpdateProfile}
                saving={saving}
              />
              
              {/* <UsageCard usage={profile.usage} /> */}
              
              <SubscriptionCard
                profile={profile}
                plans={plans}
                onShowPricing={() => setShowPricing(true)}
                onCancelSubscription={handleCancelSubscription}
                subscriptionLoading={subscriptionLoading}
              />
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              <QuickActions onShowPricing={() => setShowPricing(true)} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}