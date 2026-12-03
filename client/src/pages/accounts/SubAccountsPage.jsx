import React, { useState, useEffect } from 'react';
import {
  Users,
  Plus,
  KeyRound,
  Activity,
  CheckCircle2,
  XCircle,
  Key,
} from 'lucide-react';
import Button from '../../Components/common/Button';
import Badge from '../../Components/common/Badge';
import EmptyState from '../../Components/common/EmptyState';
import ConfirmModal from '../../Components/common/ConfirmModal';
import { TableSkeleton } from '../../Components/common/Skeleton';
import AccountModal from '../../Components/accounts/AccountModal';
import ResetPasswordModal from '../../Components/accounts/ResetPasswordModal';
import ActivityDrawer from '../../Components/accounts/ActivityDrawer';
import accountService from '../../services/accountService';
import { formatDateTime } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SEO from '../../Components/common/SEO';

export const SubAccountsPage = () => {
  const { isOwner } = useAuth();
  const { success, error } = useToast();

  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
 
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);

  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [selectedAccountForReset, setSelectedAccountForReset] = useState(null);
  const [resetLoading, setResetLoading] = useState(false);

  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [selectedAccountIdForActivity, setSelectedAccountIdForActivity] = useState(null);

  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);
  const [accountToToggle, setAccountToToggle] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const res = await accountService.getBillingAccounts();
      if (res.success && res.data) {
        setAccounts(res.data.billingAccounts || []);
      }
    } catch (err) {
      error(err.message || 'Failed to load sub-accounts');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAccount = async (payload) => {
    setCreateLoading(true);
    try {
      const res = await accountService.createBillingAccount(payload);
      if (res.success) {
        success(`Billing account ${res.data?.billingAccount?.accountNumber} created with code ${res.data?.billingAccount?.billingCode}`);
        setIsCreateModalOpen(false);
        fetchAccounts();
      }
    } catch (err) {
      error(err.message || 'Failed to create sub-account');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!accountToToggle) return;
    setStatusLoading(true);
    const newStatus = accountToToggle.status === 'active' ? 'disabled' : 'active';
    try {
      const res = await accountService.updateStatus(accountToToggle._id, newStatus);
      if (res.success) {
        success(`Account ${accountToToggle.accountNumber} is now ${newStatus}`);
        setStatusConfirmOpen(false);
        setAccountToToggle(null);
        fetchAccounts();
      }
    } catch (err) {
      error(err.message || 'Failed to update account status');
    } finally {
      setStatusLoading(false);
    }
  };

  const handleResetPassword = async (payload) => {
    setResetLoading(true);
    try {
      const res = await accountService.resetPassword(payload.accountId, {
        ownerPassword: payload.ownerPassword,
        newPassword: payload.newPassword,
        confirmPassword: payload.confirmPassword,
      });
      if (res.success) {
        success('Cashier password reset successfully');
        setIsResetModalOpen(false);
        setSelectedAccountForReset(null);
      }
    } catch (err) {
      error(err.message || 'Failed to reset password');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="space-y-5 text-slate-900 dark:text-[#f5f5f5]">
      <SEO
        title="Sub-Accounts | Vyapix"
        description="Manage cashier and sub-accounts for your shop."
        path="/accounts"
        noIndex={true}
      />
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#303030]">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-[#f5f5f5]">
            Cashier Sub-Accounts
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-[#b0b0b0]">
            Provision cashier counters, manage operator billing codes, and track activity
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsCreateModalOpen(true)}
          icon={Plus}
        >
          Add Sub-Account
        </Button>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-[#303030] dark:bg-[#1e1e1e]">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
        <p className="text-xs leading-relaxed text-slate-600 dark:text-[#b0b0b0]">
          Cashiers log in using their assigned <strong>Billing Code</strong>. Sub-accounts cannot view confidential store cost prices or profit margins.
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-[#303030] dark:bg-[#1e1e1e]">
        {loading ? (
          <TableSkeleton rows={4} cols={7} />
        ) : accounts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No sub-accounts configured"
            message="Provision sub-billing accounts for cashier operators to start counter shifts."
            actionText="Create Sub-Account"
            onAction={() => setIsCreateModalOpen(true)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-[#303030] dark:bg-[#242424] dark:text-[#b0b0b0]">
                  <th className="px-4 py-3">Account #</th>
                  <th className="px-4 py-3">Billing Code</th>
                  <th className="px-4 py-3">Counter & Operator</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Active</th>
                  <th className="px-4 py-3">Total Bills</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#2c2c2c]">
                {accounts.map((acc) => {
                  const isActive = acc.status === 'active';

                  return (
                    <tr
                      key={acc._id}
                      className="transition-colors hover:bg-slate-50 dark:hover:bg-[#242424]"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900 dark:text-[#f5f5f5]">
                        {acc.accountNumber}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:border-[#383838] dark:bg-[#262626] dark:text-[#f5f5f5]">
                          {acc.billingCode}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {acc.name}
                        </div>
                        {acc.employeeName && (
                          <div className="mt-1 text-xs text-slate-500">
                            Assigned: {acc.employeeName}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        {isActive ? (
                          <Badge variant="success" dot size="xs">Active</Badge>
                        ) : (
                          <Badge variant="danger" dot size="xs">Disabled</Badge>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5 text-slate-500 whitespace-nowrap text-xs">
                        {acc.lastLoginAt ? formatDateTime(acc.lastLoginAt) : 'Never logged in'}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">
                        {acc.totalBills || 0}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccountIdForActivity(acc._id);
                              setIsActivityOpen(true);
                            }}
                            className="rounded-md p-2 text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                            title="View Audit Logs"
                          >
                            <Activity className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAccountForReset(acc);
                              setIsResetModalOpen(true);
                            }}
                            className="rounded-md p-2 text-slate-500 transition-colors hover:bg-orange-50 hover:text-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                            title="Reset Password"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setAccountToToggle(acc);
                              setStatusConfirmOpen(true);
                            }}
                            className={`rounded-md p-2 transition-colors focus:outline-none focus:ring-2 focus:ring-orange-500/40 ${
                              isActive
                                ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50'
                                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
                            }`}
                            title={isActive ? 'Disable Account' : 'Enable Account'}
                          >
                            {isActive ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AccountModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateAccount={handleCreateAccount}
        loading={createLoading}
      />

      <ResetPasswordModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onResetPassword={handleResetPassword}
        account={selectedAccountForReset}
        loading={resetLoading}
      />

      <ActivityDrawer
        isOpen={isActivityOpen}
        onClose={() => setIsActivityOpen(false)}
        accountId={selectedAccountIdForActivity}
      />

      <ConfirmModal
        isOpen={statusConfirmOpen}
        onClose={() => setStatusConfirmOpen(false)}
        onConfirm={handleConfirmToggleStatus}
        title={accountToToggle?.status === 'active' ? 'Disable Account' : 'Enable Account'}
        message={`Are you sure you want to ${
          accountToToggle?.status === 'active' ? 'disable' : 'enable'
        } account "${accountToToggle?.name}" (${accountToToggle?.accountNumber})?`}
        confirmText={accountToToggle?.status === 'active' ? 'Disable' : 'Enable'}
        variant={accountToToggle?.status === 'active' ? 'danger' : 'warning'}
        loading={statusLoading}
      />
    </div>
  );
};

export default SubAccountsPage;
