import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Lock,
  Mail,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';

import Input from '../../Components/common/Input';
import Button from '../../Components/common/Button';
import BrandLogo from '../../Components/common/BrandLogo';
import SEO from '../../Components/common/SEO';
import ImageCaptcha from '../../Components/auth/ImageCaptcha';

import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import authService from '../../services/authService';
import LoadingOverlay from '../../Components/common/LoadingOverlay';

export const LoginPage = () => {
  const [activeTab, setActiveTab] = useState('owner');

  const [ownerEmail, setOwnerEmail] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');

  const [billingCode, setBillingCode] = useState('');
  const [billingPassword, setBillingPassword] = useState('');

  const [captchaId, setCaptchaId] = useState('');
  const [captchaImage, setCaptchaImage] = useState('');
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaLoading, setCaptchaLoading] = useState(true);
  const [captchaLoadError, setCaptchaLoadError] = useState('');

  const captchaIdRef = useRef('');
  const captchaRequestSeqRef = useRef(0);
  const submittingRef = useRef(false);
  const isMountedRef = useRef(true);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { loginOwner, loginBilling } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchCaptcha = useCallback(
    async ({ clearInput = true, clearError = false } = {}) => {
      const requestSeq = captchaRequestSeqRef.current + 1;
      captchaRequestSeqRef.current = requestSeq;

      setCaptchaLoading(true);
      if (clearInput) {
        setCaptchaInput('');
      }
      if (clearError) {
        setCaptchaLoadError('');
        setErrors((prev) => ({
          ...prev,
          captcha: '',
          form: '',
        }));
      }

      try {
        const res = await authService.getLoginCaptcha(
          captchaIdRef.current || undefined
        );

        if (captchaRequestSeqRef.current !== requestSeq) return;

        const nextId = res?.data?.captchaId || '';
        const nextImage = res?.data?.imageDataUrl || '';

        captchaIdRef.current = nextId;
        setCaptchaId(nextId);
        setCaptchaImage(nextImage);
        setCaptchaLoadError('');
      } catch (err) {
        if (captchaRequestSeqRef.current !== requestSeq) return;

        setCaptchaLoadError(
          err.message || 'Unable to load CAPTCHA. Please refresh.'
        );
      } finally {
        if (captchaRequestSeqRef.current === requestSeq) {
          setCaptchaLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    fetchCaptcha({ clearInput: true, clearError: true });
  }, [fetchCaptcha]);

  const handleRefreshCaptcha = useCallback(() => {
    fetchCaptcha({ clearInput: true, clearError: true });
  }, [fetchCaptcha]);

  const handleCaptchaInputChange = useCallback((value) => {
    setCaptchaInput(value);
    setErrors((prev) => ({
      ...prev,
      captcha: '',
      form: '',
    }));
  }, []);

  const handleChange = (field, value, setter) => {
    setter(value);

    setErrors((prev) => ({
      ...prev,
      [field]: "",
      form: "",
    }));
  };

  const changeTab = (tab) => {
    if (loading || submittingRef.current) return;
    setActiveTab(tab);
    setErrors({});
    fetchCaptcha({ clearInput: true, clearError: true });
  };

  const getCaptchaValidationError = () => {
    if (!captchaId) {
      return captchaLoadError || 'Security CAPTCHA is not loaded. Please refresh.';
    }
    if (!captchaInput.trim()) {
      return 'Please enter the characters shown in the CAPTCHA.';
    }
    return '';
  };

  const submitLogin = async ({
    requestFn,
    successMessage,
    fallbackErrorMessage,
    redirectTo,
  }) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setErrors({});

    const startTime = Date.now();
    const SUCCESS_REDIRECT_HOLD_MS = 850;

    let succeeded = false;
    let pendingErrors = null;
    let pendingToastError = '';

    const holdBeforeRedirect = async () => {
      const elapsed = Date.now() - startTime;
      if (elapsed < SUCCESS_REDIRECT_HOLD_MS) {
        await new Promise((resolve) =>
          setTimeout(resolve, SUCCESS_REDIRECT_HOLD_MS - elapsed)
        );
      }
    };

    try {
      const res = await requestFn(holdBeforeRedirect);

      if (res?.success) {
        succeeded = true;
        if (isMountedRef.current) {
          setLoading(false);
        }
        success(successMessage);
        navigate(redirectTo, { replace: true });
      } else {
        const message = res?.message || fallbackErrorMessage;
        pendingToastError = message;
        pendingErrors = { form: message };
      }
    } catch (err) {
      const message = err?.message || fallbackErrorMessage;
      pendingToastError = message;

      if (err?.data?.code?.startsWith('CAPTCHA_')) {
        pendingErrors = { captcha: message };
      } else {
        pendingErrors = { form: message };
      }
    } finally {
      if (!succeeded && isMountedRef.current) {
        captchaIdRef.current = '';
        setCaptchaId('');
        setCaptchaImage('');
        setCaptchaInput('');
        await fetchCaptcha({
          clearInput: true,
          clearError: true,
        });
      }

      submittingRef.current = false;

      if (isMountedRef.current) {
        setLoading(false);

        if (!succeeded) {
          if (pendingErrors) {
            setErrors(pendingErrors);
          }
          if (pendingToastError) {
            error(pendingToastError);
          }
        }
      }
    }
  };

  const handleOwnerSubmit = async (e) => {
    e.preventDefault();

    if (loading || submittingRef.current) return;

    const errs = {};

    if (!ownerEmail.trim()) {
      errs.ownerEmail = "Email address is required";
    }

    if (!ownerPassword) {
      errs.ownerPassword = "Password is required";
    }

    const captchaErr = getCaptchaValidationError();
    if (captchaErr) {
      errs.captcha = captchaErr;
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    await submitLogin({
      requestFn: (beforeCommit) =>
        loginOwner(
          ownerEmail.trim(),
          ownerPassword,
          {
            captchaId,
            captchaInput: captchaInput.trim(),
          },
          { beforeCommit }
        ),
      successMessage: "Welcome back, Store Owner!",
      fallbackErrorMessage: "Login failed. Please check your credentials.",
      redirectTo: "/dashboard",
    });
  };

  const handleBillingSubmit = async (e) => {
    e.preventDefault();

    if (loading || submittingRef.current) return;

    const errs = {};

    if (!billingCode.trim()) {
      errs.billingCode = "Billing Code is required";
    }

    if (!billingPassword) {
      errs.billingPassword = "Password is required";
    }

    const captchaErr = getCaptchaValidationError();
    if (captchaErr) {
      errs.captcha = captchaErr;
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    await submitLogin({
      requestFn: (beforeCommit) =>
        loginBilling(
          billingCode.trim(),
          billingPassword,
          {
            captchaId,
            captchaInput: captchaInput.trim(),
          },
          { beforeCommit }
        ),
      successMessage: "Billing session started successfully!",
      fallbackErrorMessage:
        "Login failed. Please check your billing code and password.",
      redirectTo: "/billing",
    });
  };

  return (
    <>
      <SEO
        title="Login | Vyapix"
        description="Sign in to your Vyapix account to manage billing, inventory, invoices, and business operations."
        path="/login"
        noIndex
      />

      {loading && (
        <LoadingOverlay
          loading={loading}
          title="Logging in..."
          message="Please wait while we verify your credentials."
        />
      )}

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
            to="/"
            className="flex items-center gap-2 text-sm font-medium text-slate-700 transition-colors hover:text-orange-600"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </header>

        <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
          <div className="login-container-enter grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg md:grid-cols-[0.85fr_1.15fr]">
            <aside className="relative flex flex-col justify-center overflow-hidden border-b border-slate-200 bg-orange-50/60 p-6 sm:p-8 md:border-b-0 md:border-r lg:p-10">
              <div className="relative z-10">
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-orange-600">
                  Business made simple
                </p>

                <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 sm:text-3xl">
                  Everything your business needs,
                  <span className="block text-orange-600">
                    in one place.
                  </span>
                </h1>

                <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
                  Create invoices, manage inventory, and track sales with
                  simple tools designed for your daily business operations.
                </p>

                <div className="mt-6 overflow-hidden border border-slate-200 bg-white">
                  <img
                    src="/images/pos.png"
                    alt="Retail business owner handling a customer transaction"
                    className="h-40 w-full object-cover sm:h-48"
                  />
                </div>

                <div className="mt-5 space-y-3">
                  {[
                    'Fast and simple billing',
                    'GST invoice management',
                    'Inventory and sales tracking',
                  ].map((item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2.5 text-sm text-slate-700"
                    >
                      <CheckCircle2
                        size={17}
                        className="shrink-0 text-orange-600"
                      />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            <div className="flex items-center justify-center p-6 sm:p-9 lg:p-12">
              <div className="w-full max-w-md">
                <div className="mb-7">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Welcome back
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    Sign in to access your Vyapix workspace.
                  </p>
                </div>

                <div className="mb-6 grid grid-cols-2 border border-slate-200 bg-white">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeTab('owner')}
                    className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${activeTab === 'owner'
                      ? 'border-orange-500 bg-orange-50/60 text-orange-700'
                      : 'border-transparent text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    Store Owner
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeTab('billing')}
                    className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${activeTab === 'billing'
                      ? 'border-orange-500 bg-orange-50/60 text-orange-700'
                      : 'border-transparent text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    Cashier
                  </button>
                </div>

                {!loading && errors.form && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{errors.form}</span>
                  </div>
                )}

                {activeTab === 'owner' ? (
                  <form
                    onSubmit={handleOwnerSubmit}
                    autoComplete="on"
                    className="login-form-enter space-y-5"
                  >
                    <Input
                      label="Email Address"
                      name="email"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="username"
                      icon={Mail}
                      value={ownerEmail}
                      onChange={(e) =>
                        handleChange("ownerEmail", e.target.value, setOwnerEmail)
                      }
                      error={errors.ownerEmail}
                      required
                      autoFocus
                    />

                    <div>
                      <Input
                        label="Password"
                        name="password"
                        type="password"
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        icon={Lock}
                        value={ownerPassword}
                        onChange={(e) =>
                          handleChange("ownerPassword", e.target.value, setOwnerPassword)
                        }
                        error={errors.ownerPassword}
                        required
                      />

                      <div className="mt-1.5 flex justify-end">
                        <Link
                          to="/forgot-password"
                          className="text-xs font-semibold text-orange-600 hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </div>
                    </div>

                    <ImageCaptcha
                      inputId="ownerCaptchaInput"
                      imageDataUrl={captchaImage}
                      value={captchaInput}
                      onChange={handleCaptchaInputChange}
                      onRefresh={handleRefreshCaptcha}
                      loading={captchaLoading}
                      loadError={captchaLoadError}
                      error={errors.captcha}
                      disabled={loading}
                    />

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
                      {loading ? 'Logging in...' : 'Sign In'}
                    </Button>

                    <p className="pt-1 text-center text-sm text-slate-600">
                      New to Vyapix?{' '}
                      <Link
                        to="/register"
                        className="font-semibold text-orange-600 hover:underline"
                      >
                        Create an account
                      </Link>
                    </p>
                  </form>
                ) : (
                  <form
                    onSubmit={handleBillingSubmit}
                    autoComplete="on"
                    className="login-form-enter space-y-5"
                  >
                    <Input
                      label="Billing Code"
                      name="billingCode"
                      placeholder="e.g. VXP-XXXXXX"
                      autoComplete="off"
                      icon={KeyRound}
                      value={billingCode}
                      onChange={(e) =>
                        handleChange(
                          "billingCode",
                          e.target.value.toUpperCase(),
                          setBillingCode
                        )
                      }
                      error={errors.billingCode}
                      helperText="Get your billing code from the store owner."
                      required
                      autoFocus
                    />

                    <Input
                      label="Password"
                      name="password"
                      type="password"
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      icon={Lock}
                      value={billingPassword}
                      onChange={(e) =>
                        handleChange(
                          "billingPassword",
                          e.target.value,
                          setBillingPassword
                        )
                      }
                      error={errors.billingPassword}
                      required
                    />

                    <ImageCaptcha
                      inputId="billingCaptchaInput"
                      imageDataUrl={captchaImage}
                      value={captchaInput}
                      onChange={handleCaptchaInputChange}
                      onRefresh={handleRefreshCaptcha}
                      loading={captchaLoading}
                      loadError={captchaLoadError}
                      error={errors.captcha}
                      disabled={loading}
                    />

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
                      {loading ? 'Logging in...' : 'Start Billing'}
                    </Button>

                    <p className="pt-1 text-center text-sm text-slate-600">
                      Need access? Contact your store owner.
                    </p>
                  </form>
                )}

                <div className="mt-7 flex items-center justify-center gap-5 border-t border-slate-200 pt-5 text-xs text-slate-500">
                  <Link to="/about" className="hover:text-orange-600">
                    About Vyapix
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
          @keyframes loginContainerEnter {
            from {
              opacity: 0;
              transform: translateY(14px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          @keyframes loginFormEnter {
            from {
              opacity: 0;
              transform: translateY(8px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          .login-container-enter {
            animation: loginContainerEnter 0.55s ease-out both;
          }

          .login-form-enter {
            animation: loginFormEnter 0.35s ease-out both;
          }

          .login-container-enter input,
          .login-container-enter textarea,
          .login-container-enter select {
            background-color: #ffffff !important;
            color: #111827 !important;
            border-color: #d1d5db !important;
            border-radius: 0 !important;
          }

          .login-container-enter input::placeholder,
          .login-container-enter textarea::placeholder {
            color: #cbd5e1 !important;
            opacity: 1;
          }

          .login-container-enter input:focus,
          .login-container-enter textarea:focus,
          .login-container-enter select:focus {
            border-color: #f97316 !important;
            outline: 2px solid rgba(249, 115, 22, 0.12);
            outline-offset: 0;
          }

          @media (prefers-reduced-motion: reduce) {
            .login-container-enter,
            .login-form-enter {
              animation: none;
            }
          }
        `}</style>
      </main>
    </>
  );
};

export default LoginPage;