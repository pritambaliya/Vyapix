import React from 'react';
import { KeyRound, Lock, ShieldCheck, Server } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import { useAdminAuth } from '../context/AdminAuthContext';

export const ProfileSecurityPage = () => {
  const { admin } = useAdminAuth();

  return (
    <div>
      <PageHeader
        title="Profile & Security"
        description="Super Admin authentication and session security overview."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-[#252f42] dark:bg-[#131926]">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-[#252f42]">
            <ShieldCheck className="h-4 w-4 text-orange-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Active Administrator Session
            </h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="font-medium text-slate-600 dark:text-slate-400">Identity</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {admin?.name || 'Super Admin'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="font-medium text-slate-600 dark:text-slate-400">Role</span>
              <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                {admin?.role || 'SUPER_ADMIN'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="font-medium text-slate-600 dark:text-slate-400">Status</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {admin?.status || 'active'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#252f42] dark:bg-[#1c2434]">
              <span className="font-medium text-slate-600 dark:text-slate-400">Auth Mode</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Backend Environment Variables
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-[#252f42] dark:bg-[#131926]">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-[#252f42]">
            <KeyRound className="h-4 w-4 text-orange-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Credential & Session Policy
            </h2>
          </div>

          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#252f42] dark:bg-[#1c2434]">
              <Server className="mt-0.5 h-4 w-4 shrink-0 text-orange-600" />
              <p>
                Super Admin credentials are verified strictly against backend server environment
                variables (<code className="font-semibold">ADMIN_EMAIL</code> and{' '}
                <code className="font-semibold">ADMIN_PASSWORD</code>) using timing-safe
                comparison.
              </p>
            </div>

            <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 p-3 dark:border-[#252f42] dark:bg-[#1c2434]">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                Sessions use signed JWT tokens stored in HTTP-only cookies. Updating{' '}
                <code className="font-semibold">ADMIN_EMAIL</code>,{' '}
                <code className="font-semibold">ADMIN_PASSWORD</code>, or{' '}
                <code className="font-semibold">ADMIN_JWT_SECRET</code> and restarting the backend
                immediately enforces the new credentials and invalidates prior sessions.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileSecurityPage;
