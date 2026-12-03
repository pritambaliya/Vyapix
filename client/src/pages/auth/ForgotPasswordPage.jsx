import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import Input from '../../Components/common/Input';
import Button from '../../Components/common/Button';
import BrandLogo from '../../Components/common/BrandLogo';
import SEO from '../../Components/common/SEO';
import PasswordStrength, {
  isPasswordStrong,
} from '../../Components/common/PasswordStrength';

import authService from '../../services/authService';
import { useToast } from '../../context/ToastContext';

const formatCountdown = (totalSeconds) => {
  const safe = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

export const ForgotPasswordPage = () => {
  const [step, setStep] = useState('email');

  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [resetToken, setResetToken] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpExpiresIn, setOtpExpiresIn] = useState(0);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errors, setErrors] = useState({});

  const { success, error } = useToast();
  const navigate = useNavigate();

  const isMountedRef = useRef(true);
  const submittingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hasCooldown = resendCooldown > 0;
  const hasOtpExpiry = otpExpiresIn > 0;

  useEffect(() => {
    if (!hasCooldown && !hasOtpExpiry) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setOtpExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [hasCooldown, hasOtpExpiry]);

  const clearFieldError = (field) => {
    setErrors((prev) => ({
      ...prev,
      [field]: '',
      form: '',
      ...(field === 'email' ? { emailNotRegistered: false } : {}),
    }));
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    if (submittingRef.current || loading) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setErrors({ email: 'Email address is required' });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrors({ email: 'Please enter a valid email address.' });
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setErrors({});

    try {
      const res = await authService.requestPasswordResetOtp(cleanEmail);

      if (!res?.success) {
        const fallbackMsg =
          res?.message ||
          'Unable to send verification code. Please try again.';
        if (isMountedRef.current) {
          setErrors({
            email: fallbackMsg,
            emailNotRegistered: res?.code === 'EMAIL_NOT_REGISTERED',
          });
          error(fallbackMsg);
        }
        return;
      }

      if (!isMountedRef.current) return;

      setSubmittedEmail(cleanEmail);
      setOtp('');
      setResetToken('');
      setResendCooldown(res?.data?.cooldownSeconds ?? 60);
      setOtpExpiresIn(res?.data?.expiresInSeconds ?? 300);
      setStep('otp');
      success(
        res.message || 'A 6-digit verification code has been sent to your email.'
      );
    } catch (err) {
      if (!isMountedRef.current) return;

      if (err?.data?.code === 'OTP_COOLDOWN' && err?.data?.retryAfterSeconds) {
        setResendCooldown(err.data.retryAfterSeconds);
      }
      const message =
        err?.data?.message ||
        err?.message ||
        'Unable to send verification code. Please try again.';
      setErrors({
        email: message,
        emailNotRegistered:
          err?.data?.code === 'EMAIL_NOT_REGISTERED' || err?.status === 404,
      });
      error(message);
    } finally {
      submittingRef.current = false;
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleResendOtp = async () => {
    if (resending || loading || resendCooldown > 0 || !submittedEmail) return;

    setResending(true);
    setErrors((prev) => ({ ...prev, otp: '', form: '' }));

    try {
      const res = await authService.requestPasswordResetOtp(submittedEmail);
      if (!res?.success) {
        const msg =
          res?.message || 'Unable to send verification code. Please try again.';
        if (isMountedRef.current) {
          setErrors((prev) => ({ ...prev, otp: msg }));
          error(msg);
        }
        return;
      }
      if (!isMountedRef.current) return;

      setOtp('');
      setResendCooldown(res?.data?.cooldownSeconds ?? 60);
      setOtpExpiresIn(res?.data?.expiresInSeconds ?? 300);
      success(res.message || 'A new verification code has been sent to your email.');
    } catch (err) {
      if (!isMountedRef.current) return;

      if (err?.data?.code === 'OTP_COOLDOWN' && err?.data?.retryAfterSeconds) {
        setResendCooldown(err.data.retryAfterSeconds);
      }
      error(err?.data?.message || err?.message || 'Please wait before requesting another code.');
    } finally {
      if (isMountedRef.current) {
        setResending(false);
      }
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (loading) return;

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setErrors({ otp: 'Please enter the 6-digit verification code' });
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const res = await authService.verifyPasswordResetOtp(
        submittedEmail,
        cleanOtp
      );

      if (res?.success && res?.data?.resetToken) {
        setResetToken(res.data.resetToken);
        setOtp('');
        setNewPassword('');
        setConfirmPassword('');
        setStep('reset');
        success('OTP verified. Set your new password below.');
      } else {
        const msg = res?.message || 'Verification failed. Please try again.';
        setErrors({ otp: msg });
        error(msg);
      }
    } catch (err) {
      const msg =
        err.message || 'Invalid or expired verification code. Please retry.';
      setErrors({ otp: msg });
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (loading) return;

    const errs = {};

    if (!newPassword) {
      errs.newPassword = 'New password is required';
    } else if (!isPasswordStrong(newPassword)) {
      errs.newPassword = 'Password must meet all strength requirements below';
    }

    if (!confirmPassword) {
      errs.confirmPassword = 'Please confirm your new password';
    } else if (newPassword !== confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const res = await authService.resetOwnerPassword({
        resetToken,
        newPassword,
        confirmPassword,
      });

      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setStep('done');
      success(
        res?.message ||
          'Password reset successfully! Please sign in with your new password.'
      );
    } catch (err) {
      const msg =
        err.message || 'Unable to reset password. Please try again.';
      if (
        err?.data?.code === 'RESET_TOKEN_INVALID' ||
        err?.data?.code === 'RESET_TOKEN_REQUIRED'
      ) {
        setResetToken('');
        setStep('email');
      } else {
        setErrors({ form: msg });
      }
      error(msg);
    } finally {
      setLoading(false);
    }
  };

  const stepIndex =
    step === 'email' ? 1 : step === 'otp' ? 2 : step === 'reset' ? 3 : 3;

  return (
    <>
      <SEO
        title="Forgot Password | Vyapix"
        description="Verify your Store Owner email with a one-time code and reset your Vyapix password securely."
        path="/forgot-password"
        noIndex
      />

      <main className="relative flex min-h-screen flex-col overflow-hidden bg-white font-sans">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-20 -top-20 h-72 w-72 rotate-12 border border-orange-100 bg-orange-50/40" />
          <div className="absolute -right-20 -top-24 h-80 w-80 -rotate-12 border border-slate-100 bg-slate-50/50" />
          <div className="absolute -bottom-28 right-[15%] h-72 w-72 rotate-12 border border-orange-100/70" />
        </div>

        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <Link to="/" aria-label="Vyapix home">
            <BrandLogo size="md" showBadge badgeText="ERP" />
          </Link>

          <Link
            to="/login"
            className="flex items-center gap-2 text-sm font-medium text-slate-700 transition-colors hover:text-orange-600"
          >
            <ArrowLeft size={16} />
            Back to Login
          </Link>
        </header>

        <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
          <div className="forgot-container-enter grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg md:grid-cols-[0.85fr_1.15fr]">
            <aside className="relative flex flex-col justify-center overflow-hidden border-b border-slate-200 bg-orange-50/60 p-6 sm:p-8 md:border-b-0 md:border-r lg:p-10">
              <div className="relative z-10">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-orange-600">
                  Account Recovery
                </p>

                <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl">
                  Reset your Store Owner
                  <span className="block text-orange-600">password securely.</span>
                </h1>

                <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
                  Recover workspace access with a single-use 6-digit verification
                  code sent to your registered email address.
                </p>

                <div className="mt-7 space-y-3 rounded-md border border-slate-200 bg-white p-4">
                  {[
                    {
                      num: '1',
                      title: 'Verify registered email',
                      desc: 'Enter your Store Owner account email.',
                      active: stepIndex >= 1,
                    },
                    {
                      num: '2',
                      title: 'Enter 6-digit OTP',
                      desc: 'Single-use code valid for 5 minutes.',
                      active: stepIndex >= 2,
                    },
                    {
                      num: '3',
                      title: 'Create strong password',
                      desc: 'Old reset sessions are automatically invalidated.',
                      active: stepIndex >= 3,
                    },
                  ].map((item) => (
                    <div key={item.num} className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-bold ${
                          item.active
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {item.num}
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex items-start gap-2.5 text-xs text-slate-600">
                  <ShieldCheck
                    size={16}
                    className="mt-0.5 shrink-0 text-orange-600"
                  />
                  <span>
                    Cashier counter accounts do not use email recovery. Ask your
                    Store Owner to reset cashier passwords from Accounts.
                  </span>
                </div>
              </div>
            </aside>

            <div className="flex items-center justify-center p-6 sm:p-9 lg:p-12">
              <div className="w-full max-w-md">
                {step === 'email' && (
                  <form
                    onSubmit={handleRequestOtp}
                    noValidate
                    className="forgot-form-enter space-y-5"
                  >
                    <div className="mb-6">
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                        Forgot password?
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        Enter your registered Store Owner email to receive a
                        6-digit one-time verification code.
                      </p>
                    </div>

                    <div>
                      <Input
                        label="Registered Email Address"
                        name="email"
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="email"
                        icon={Mail}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError('email');
                        }}
                        error={errors.email}
                        disabled={loading}
                        required
                        autoFocus
                      />

                      {errors.emailNotRegistered && (
                        <p className="mt-2 text-xs text-slate-600 dark:text-neutral-400">
                          Need a new store account?{' '}
                          <Link
                            to="/register"
                            className="font-semibold text-orange-600 hover:underline dark:text-orange-400"
                          >
                            Create an account
                          </Link>
                        </p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      className="mt-2 w-full"
                      loading={loading}
                      disabled={loading}
                      icon={ArrowRight}
                      iconPosition="right"
                    >
                      {loading
                        ? 'Checking & sending code...'
                        : 'Send Verification Code'}
                    </Button>

                    <p className="pt-1 text-center text-sm text-slate-600">
                      Remember your password?{' '}
                      <Link
                        to="/login"
                        className="font-semibold text-orange-600 hover:underline"
                      >
                        Sign in
                      </Link>
                    </p>
                  </form>
                )}

                {step === 'otp' && (
                  <form
                    onSubmit={handleVerifyOtp}
                    noValidate
                    className="forgot-form-enter space-y-5"
                  >
                    <div className="mb-6">
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                        Enter verification code
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        We&apos;ve sent a 6-digit OTP to{' '}
                        <span className="font-semibold text-slate-700">
                          {submittedEmail}
                        </span>
                        .
                      </p>
                    </div>

                    <div className="flex items-center justify-between border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-orange-600" />
                        {otpExpiresIn > 0
                          ? `Expires in ${formatCountdown(otpExpiresIn)}`
                          : 'Code may have expired — request a new one'}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setStep('email');
                          setOtp('');
                          setErrors({});
                        }}
                        className="font-semibold text-orange-600 hover:underline"
                      >
                        Change email
                      </button>
                    </div>

                    <Input
                      label="6-Digit Verification Code"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="000000"
                      autoComplete="one-time-code"
                      icon={KeyRound}
                      className="font-mono tracking-[0.35em]"
                      value={otp}
                      onChange={(e) => {
                        const digitsOnly = e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 6);
                        setOtp(digitsOnly);
                        clearFieldError('otp');
                      }}
                      error={errors.otp}
                      required
                      autoFocus
                    />

                    <div
                      role="note"
                      className="border border-slate-200 bg-slate-50/80 p-3 text-xs transition-colors dark:border-neutral-700/80 dark:bg-neutral-900/70"
                    >
                      <div className="flex items-start gap-2.5">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-medium text-slate-700 dark:text-neutral-200">
                            Didn&apos;t receive the OTP? Please check your Spam or Junk folder.
                          </p>
                          <p className="leading-relaxed text-slate-500 dark:text-neutral-400">
                            If you find our email in Spam, mark it as Not Spam to receive future emails in your Inbox.
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-200/80 pt-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-700/80">
                        <span className="text-slate-500 dark:text-neutral-400">
                          Still need a fresh code?
                        </span>

                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={resending || loading || resendCooldown > 0}
                          className="inline-flex w-fit items-center gap-1.5 bg-transparent font-semibold text-orange-600 transition-colors hover:text-orange-700 hover:underline active:bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40 disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline dark:text-orange-400 dark:hover:text-orange-300 dark:disabled:text-neutral-500"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`}
                          />
                          {resendCooldown > 0
                            ? `Resend OTP in ${resendCooldown}s`
                            : 'Resend OTP'}
                        </button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      className="mt-2 w-full"
                      loading={loading}
                      icon={ArrowRight}
                      iconPosition="right"
                    >
                      Verify OTP
                    </Button>
                  </form>
                )}

                {step === 'reset' && (
                  <form
                    onSubmit={handleResetPassword}
                    className="forgot-form-enter space-y-5"
                  >
                    <div className="mb-6">
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                        Set a new password
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        Choose a strong password for{' '}
                        <span className="font-semibold text-slate-700">
                          {submittedEmail}
                        </span>
                        .
                      </p>
                    </div>

                    {errors.form && (
                      <div
                        role="alert"
                        className="border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-600"
                      >
                        {errors.form}
                      </div>
                    )}

                    <div>
                      <Input
                        label="New Password"
                        name="newPassword"
                        type="password"
                        placeholder="Create a strong password"
                        autoComplete="new-password"
                        icon={Lock}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          clearFieldError('newPassword');
                        }}
                        error={errors.newPassword}
                        required
                        autoFocus
                      />

                      <PasswordStrength password={newPassword} />
                    </div>

                    <Input
                      label="Confirm New Password"
                      name="confirmPassword"
                      type="password"
                      placeholder="Re-enter your new password"
                      autoComplete="new-password"
                      icon={Lock}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      error={errors.confirmPassword}
                      required
                    />

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      className="mt-2 w-full"
                      loading={loading}
                      icon={ArrowRight}
                      iconPosition="right"
                    >
                      Update Password
                    </Button>
                  </form>
                )}

                {step === 'done' && (
                  <div className="forgot-form-enter space-y-5 text-center sm:text-left">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-600">
                      <CheckCircle2 className="h-6 w-6" />
                    </div>

                    <div>
                      <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                        Password updated
                      </h2>
                      <p className="mt-2 text-sm leading-6 text-slate-600">
                        Your Store Owner password has been reset securely. All
                        previous verification tokens and active sessions have
                        been invalidated.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      className="w-full"
                      icon={ArrowRight}
                      iconPosition="right"
                      onClick={() => navigate('/login')}
                    >
                      Continue to Sign In
                    </Button>
                  </div>
                )}

                <div className="mt-7 flex items-center justify-center gap-5 border-t border-slate-200 pt-5 text-xs text-slate-500">
                  <Link to="/login" className="hover:text-orange-600">
                    Sign In
                  </Link>

                  <span className="h-1 w-1 bg-slate-300" />

                  <Link to="/contact" className="hover:text-orange-600">
                    Help &amp; Support
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <footer className="relative z-10 px-4 pb-5 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} Vyapix. Simple billing. Smarter business.
        </footer>

        <style>{`
          @keyframes forgotContainerEnter {
            from {
              opacity: 0;
              transform: translateY(14px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          @keyframes forgotFormEnter {
            from {
              opacity: 0;
              transform: translateY(8px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          .forgot-container-enter {
            animation: forgotContainerEnter 0.55s ease-out both;
          }

          .forgot-form-enter {
            animation: forgotFormEnter 0.35s ease-out both;
          }

          .forgot-container-enter input {
            background-color: #ffffff !important;
            color: #111827 !important;
            border-color: #d1d5db !important;
            border-radius: 0 !important;
          }

          .forgot-container-enter input::placeholder {
            color: #94a3b8 !important;
            opacity: 1;
          }

          .forgot-container-enter input:focus {
            border-color: #f97316 !important;
            outline: 2px solid rgba(249, 115, 22, 0.12);
            outline-offset: 0;
          }

          @media (prefers-reduced-motion: reduce) {
            .forgot-container-enter,
            .forgot-form-enter {
              animation: none;
            }
          }
        `}</style>
      </main>
    </>
  );
};

export default ForgotPasswordPage;
