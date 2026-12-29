import React, { useEffect, useState } from 'react';
import { Outlet, Link, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import { useLanguage } from '@/lib/useLanguage';
import { useClinic } from '@/lib/useClinic';
import { useAuth } from '@/lib/AuthContext';
import { useSuperAdmin } from '@/lib/SuperAdminContext';
import { isPathAccessible } from '@/lib/permissions';
import { AlertTriangle } from 'lucide-react';
import MobileBottomNav from './MobileBottomNav';
import ClinicSetupGuard from '@/components/clinic/ClinicSetupGuard';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isRTL, lang } = useLanguage();
  const { clinic, loading } = useClinic();
  const { effectiveRole, refreshUser } = useAuth();
  const { isManaging } = useSuperAdmin();
  const { pathname } = useLocation();
  const [trialNow, setTrialNow] = useState(() => Date.now());
  const trialEndsAt = clinic?.subscription_status === 'trial' ? clinic?.trial_ends_at : null;
  const trialRemainingMs = trialEndsAt ? Date.parse(trialEndsAt) - trialNow : null;
  const trialExpired = trialRemainingMs !== null && trialRemainingMs <= 0;

  useEffect(() => {
    if (!trialEndsAt) return undefined;
    setTrialNow(Date.now());
    const timer = setInterval(() => setTrialNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [trialEndsAt]);

  useEffect(() => {
    if (trialExpired) refreshUser();
  }, [trialExpired, refreshUser]);

  // Super admin without a managed clinic → redirect to the Super Admin Dashboard.
  // MUST NOT fire when already on /super-admin — otherwise the route renders
  // inside this layout's <Outlet /> and the redirect loops infinitely.
  if (effectiveRole === 'super_admin' && !isManaging && !loading && pathname !== '/super-admin') {
    return <Navigate to="/super-admin" replace />;
  }

  // ROLE-CHANGE REDIRECT: when effectiveRole changes mid-session, immediately
  // redirect away from any page the new role cannot access (e.g. a doctor who
  // was a clinic_admin and is still on /staff). This runs on every render, so
  // the moment the role updates the user is moved to an accessible page.
  if ((!effectiveRole || !isPathAccessible(effectiveRole, pathname)) && pathname !== '/dashboard') {
    return <Navigate to="/dashboard" replace />;
  }

  // key={effectiveRole} forces a FULL remount of the layout (sidebar + topbar +
  // page content) when the role changes. This guarantees the entire UI —
  // sidebar nav, dashboard, permissions, queries — rebuilds for the new role
  // without logout or hard refresh. Auth context is preserved (it lives above
  // this component), so the user stays logged in.
  return (
    <div key={effectiveRole} className="aura-app flex min-h-screen">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <main className="flex-1 flex flex-col min-h-screen overflow-x-hidden">
        <TopBar onMenuClick={() => setMobileOpen(true)} />
        {!loading && trialEndsAt && (
          <div
            className={`border-b px-4 py-2.5 text-center text-sm ${trialExpired
              ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
              : 'border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200'}`}
            dir={isRTL ? 'rtl' : 'ltr'}
            role="status"
            aria-live="polite"
          >
            {trialExpired ? (
              <span className="font-semibold">{t('trial_expired')}</span>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
                <span className="font-medium">{t('trial_period_remaining')}</span>
                <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums" dir="ltr">
                  <span>{Math.floor(Math.ceil(trialRemainingMs / 60000) / 1440)} {t('days')}</span>
                  <span aria-hidden="true">:</span>
                  <span>{String(Math.floor((Math.ceil(trialRemainingMs / 60000) % 1440) / 60)).padStart(2, '0')} {t('hours')}</span>
                  <span aria-hidden="true">:</span>
                  <span>{String(Math.ceil(trialRemainingMs / 60000) % 60).padStart(2, '0')} {t('minutes')}</span>
                </span>
              </div>
            )}
          </div>
        )}
        {!loading && !clinic && effectiveRole !== 'super_admin' && (
          <div className="bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-700 px-4 py-2 flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>Your account is not linked to a clinic — </span>
            <Link to="/settings" className="underline font-semibold hover:text-amber-900">Go to Settings to select or create your clinic</Link>
            <span> before saving any data.</span>
          </div>
        )}
        <div className="flex-1 p-4 md:p-6 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <ClinicSetupGuard>
            <Outlet />
          </ClinicSetupGuard>
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}