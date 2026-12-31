import React, { useState } from 'react';
import { ArrowLeft, Clock, Loader2, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/AuthContext';
import { useLanguage } from '@/lib/useLanguage';
import SupportContactSection from '@/components/shared/SupportContactSection';

export default function PendingApproval() {
  const { logout } = useAuth();
  const { isRTL } = useLanguage();
  const [leaving, setLeaving] = useState(false);

  const handleBackToLogin = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      // Pending users may still have a Supabase session. Clear it before
      // opening Login, otherwise Login's authenticated redirect sends them
      // straight back to the pending-approval screen.
      await logout();
    } catch (error) {
      console.error('[PendingApproval] Could not complete logout:', error);
      setLeaving(false);
    }
  };

  return (
    <div
      dir={isRTL ? 'rtl' : 'ltr'}
      className="relative min-h-screen flex items-center justify-center bg-background px-4 py-16"
    >
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={handleBackToLogin}
        disabled={leaving}
        aria-label="Back to login"
        title="Back to login"
        className="absolute top-4 left-4 rtl:left-auto rtl:right-4 z-10 h-10 w-10 rounded-full bg-card shadow-sm"
      >
        {leaving ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5 rtl:rotate-180" />}
      </Button>

      <div className="w-full max-w-md text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-primary mb-6 shadow-lg">
          <Stethoscope className="w-8 h-8 text-white" />
        </div>

        <div className="bg-card rounded-2xl shadow-sm border border-border p-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-900/30 mb-4">
            <Clock className="w-7 h-7 text-amber-600 dark:text-amber-400" />
          </div>

          <h1 className="text-xl font-bold text-foreground mb-2">
            Registration Pending Approval
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            Your sign-up request has been submitted successfully. The Super Admin
            will review your information and approve your account.
            You will not be able to access the system until your request is approved.
          </p>

          <div className="bg-muted/50 rounded-lg p-4 mb-6 text-left rtl:text-right">
            <p className="text-xs text-muted-foreground mb-1">What happens next?</p>
            <ul className="text-sm space-y-1.5 text-foreground">
              <li className="flex items-start gap-2">
                <span className="text-primary font-semibold mt-0.5">1.</span>
                <span>The Super Admin reviews your registration request</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-semibold mt-0.5">2.</span>
                <span>Your clinic and role are assigned upon approval</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary font-semibold mt-0.5">3.</span>
                <span>You'll be able to log in and access your workspace</span>
              </li>
            </ul>
          </div>

          <Button
            type="button"
            onClick={handleBackToLogin}
            disabled={leaving}
            variant="outline"
            className="w-full h-11"
          >
            {leaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Back to Login
          </Button>
        </div>

        <SupportContactSection className="mt-6" />

        <p className="text-center text-xs text-muted-foreground mt-6">
          AuraDental Cloud — Secure clinic management system
        </p>
      </div>
    </div>
  );
}
