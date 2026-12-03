import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Store, User, Mail, Phone, Lock, MapPin, Upload, X, ArrowRight, CheckCircle2, ArrowLeft, AlertCircle } from 'lucide-react';
import { isValidPhoneNumber } from 'react-phone-number-input';

import Input from '../../Components/common/Input';
import Button from '../../Components/common/Button';
import BrandLogo from '../../Components/common/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import SEO from '../../Components/common/SEO';
import PasswordStrength, { isPasswordStrong } from '../../Components/common/PasswordStrength';
import LoadingOverlay from '../../Components/common/LoadingOverlay';
import PhoneNumberInput from '../../Components/common/PhoneNumberInput';

const REDIRECT_TO_LOGIN_DELAY_MS = 1750;
const GENERIC_REGISTRATION_ERROR =
  'Unable to complete registration right now. Please try again.';

const RAW_ERROR_PATTERNS = [
  /\bat\s+\S+\s*\(/i,
  /mongoservererror|mongooseerror|econnrefused|enotfound|etimedout|axioserror|syntaxerror|typeerror|referenceerror|casterror|validation failed:/i,
];

const sanitizeRegistrationMessage = (
  rawMessage,
  fallback = GENERIC_REGISTRATION_ERROR
) => {
  if (typeof rawMessage !== 'string') return fallback;
  const trimmed = rawMessage.trim();
  if (!trimmed) return fallback;
  if (trimmed.includes('\n') || trimmed.length > 240) return fallback;
  if (RAW_ERROR_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return fallback;
  }
  return trimmed;
};

const extractRegistrationErrors = (err, res, currentFormData) => {
  const backendData = err?.data || err?.response?.data || res;
  const status = err?.status || err?.response?.status;
  const fallbackMessage =
    status >= 500
      ? 'Server error while creating account. Please try again later.'
      : 'Registration failed. Please check your inputs.';

  const rawMessage =
    backendData?.message ||
    (status >= 500 ? '' : err?.message) ||
    fallbackMessage;
  const message = sanitizeRegistrationMessage(rawMessage, fallbackMessage);

  const fieldErrors = {};
  const rawErrors = backendData?.errors;
  if (rawErrors && typeof rawErrors === 'object' && !Array.isArray(rawErrors)) {
    for (const [key, val] of Object.entries(rawErrors)) {
      if (typeof val === 'string' && val.trim()) {
        fieldErrors[key] = sanitizeRegistrationMessage(val, message);
      }
    }
  }

  const code = String(backendData?.code || '');
  const lower = message.toLowerCase();

  if (code.startsWith('CAPTCHA_') || lower.includes('captcha')) {
    fieldErrors.captcha = fieldErrors.captcha || message;
  } else if (status === 409 || lower.includes('email')) {
    fieldErrors.email = fieldErrors.email || message;
  } else if (lower.includes('password')) {
    fieldErrors.password = fieldErrors.password || message;
  } else if (lower.includes('store phone') || lower.includes('shop phone')) {
    fieldErrors.shopPhone = fieldErrors.shopPhone || message;
  } else if (lower.includes('mobile') || lower.includes('phone')) {
    fieldErrors.phone = fieldErrors.phone || message;
  } else if (lower.includes('store name') || lower.includes('shop name')) {
    fieldErrors.shopName = fieldErrors.shopName || message;
  } else if (lower.includes('address')) {
    fieldErrors.address = fieldErrors.address || message;
  } else if (
    lower.includes('logo') ||
    lower.includes('image') ||
    lower.includes('file') ||
    lower.includes('2mb')
  ) {
    fieldErrors.logo = fieldErrors.logo || message;
  } else if (lower.includes('required fields')) {
    if (!currentFormData.name.trim()) {
      fieldErrors.name = fieldErrors.name || 'Full name is required';
    }
    if (!currentFormData.email.trim()) {
      fieldErrors.email = fieldErrors.email || 'Email is required';
    }
    if (!String(currentFormData.phone || '').trim()) {
      fieldErrors.phone = fieldErrors.phone || 'Mobile number is required';
    }
    if (!currentFormData.password) {
      fieldErrors.password = fieldErrors.password || 'Password is required';
    }
    if (!currentFormData.shopName.trim()) {
      fieldErrors.shopName = fieldErrors.shopName || 'Store name is required';
    }
    if (!currentFormData.shopPhone.trim()) {
      fieldErrors.shopPhone =
        fieldErrors.shopPhone || 'Store contact phone is required';
    }
    if (!currentFormData.address.trim()) {
      fieldErrors.address = fieldErrors.address || 'Store address is required';
    }
  }

  fieldErrors.form = message;
  return { message, fieldErrors };
};

export const RegisterPage = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    shopName: '',
    shopPhone: '',
    address: '',
    gstNumber: '',
  });

  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState('');

  const { registerOwner } = useAuth();
  const { success, error } = useToast();
  const navigate = useNavigate();

  const isMountedRef = useRef(true);
  const submittingRef = useRef(false);
  const logoPreviewRef = useRef(null);
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
        redirectTimerRef.current = null;
      }
      if (logoPreviewRef.current) {
        URL.revokeObjectURL(logoPreviewRef.current);
        logoPreviewRef.current = null;
      }
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name] || errors.form) {
      setErrors((prev) => ({
        ...prev,
        [name]: '',
        form: '',
      }));
    }
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        logo: 'Logo file size must be less than 2MB',
      }));
      e.target.value = '';
      return;
    }

    if (logoPreview) {
      URL.revokeObjectURL(logoPreview);
    }

    const previewUrl = URL.createObjectURL(file);
    logoPreviewRef.current = previewUrl;
    setLogoFile(file);
    setLogoPreview(previewUrl);

    setErrors((prev) => ({
      ...prev,
      logo: '',
    }));
  };

  const handleRemoveLogo = () => {
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview);
    }

    logoPreviewRef.current = null;
    setLogoFile(null);
    setLogoPreview(null);
    setErrors((prev) => ({
      ...prev,
      logo: '',
    }));
  };

  const validate = () => {
    const errs = {};

    if (!formData.name.trim()) {
      errs.name = 'Full name is required';
    }

    const trimmedEmail = formData.email.trim();
    if (!trimmedEmail) {
      errs.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address';
    }

    const normalizedPhone =
      typeof formData.phone === 'string' ? formData.phone.trim() : '';

    if (!normalizedPhone) {
      errs.phone = 'Mobile number is required';
    } else {
      let phoneValid = false;
      try {
        phoneValid = Boolean(isValidPhoneNumber(normalizedPhone));
      } catch {
        phoneValid = false;
      }

      if (!phoneValid) {
        errs.phone =
          'Please enter a valid mobile number for the selected country';
      }
    }

    if (!formData.password || formData.password.length < 6) {
      errs.password = 'Password must be at least 6 characters';
    } else if (!isPasswordStrong(formData.password)) {
      errs.password =
        'Password must be Very Strong. Include 8+ characters, uppercase, lowercase, number, and special character.';
    }

    if (!formData.shopName.trim()) {
      errs.shopName = 'Store name is required';
    }

    if (!formData.shopPhone.trim()) {
      errs.shopPhone = 'Store contact phone is required';
    }

    if (!formData.address.trim()) {
      errs.address = 'Store address is required';
    }

    setErrors(errs);

    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submittingRef.current || loading || successMessage) return;

    let isValid = false;
    try {
      isValid = validate();
    } catch (validationErr) {
      const message = sanitizeRegistrationMessage(
        validationErr?.message,
        'Please check your registration details and try again.'
      );
      setErrors({ form: message });
      error(message);
      return;
    }

    if (!isValid) return;

    submittingRef.current = true;
    setLoading(true);
    setErrors({});
    setSuccessMessage('');

    let accountCreated = false;
    let failureResult = null;

    try {
      const data = new FormData();

      data.append('name', formData.name.trim());
      data.append('email', formData.email.trim().toLowerCase());
      data.append('phone', String(formData.phone || '').trim());
      data.append('password', formData.password);
      data.append('shopName', formData.shopName.trim());
      data.append('shopPhone', formData.shopPhone.trim());
      data.append('address', formData.address.trim());

      if (formData.gstNumber.trim()) {
        data.append(
          'gstNumber',
          formData.gstNumber.trim().toUpperCase()
        );
      }

      if (logoFile) {
        data.append('logo', logoFile);
      }

      const res = await registerOwner(data);
      const createdOwner = res?.data?.owner;
      const isConfirmed = Boolean(
        res?.success &&
        createdOwner &&
        (createdOwner.id || createdOwner._id || createdOwner.email)
      );

      if (isConfirmed) {
        accountCreated = true;
      } else {
        failureResult = extractRegistrationErrors(null, res, formData);
      }
    } catch (err) {
      failureResult = extractRegistrationErrors(err, null, formData);
    } finally {
      submittingRef.current = false;

      if (isMountedRef.current) {
        setLoading(false);
      }
    }

    if (!isMountedRef.current) return;

    if (accountCreated) {
      const confirmedMessage = 'Your account has been created successfully!';
      setSuccessMessage(confirmedMessage);
      success(confirmedMessage);

      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
      redirectTimerRef.current = setTimeout(() => {
        if (isMountedRef.current) {
          navigate('/login', { replace: true });
        }
      }, REDIRECT_TO_LOGIN_DELAY_MS);
      return;
    }

    const { message, fieldErrors } =
      failureResult || extractRegistrationErrors(null, null, formData);
    setErrors(fieldErrors);
    error(message);
  };

  return (
    <>
      <SEO
        title="Create an Account | Vyapix"
        description="Create your Vyapix account to get started with billing, inventory management, invoicing, and retail business tools."
        path="/register"
        noIndex
      />

      {loading && (
        <LoadingOverlay
          loading={loading}
          title="Creating Account..."
          message="Please wait while we set up your Vyapix store account."
        />
      )}

      <main className="relative flex min-h-screen flex-col overflow-hidden bg-white font-sans dark:bg-[#121212]">

        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-20 -top-20 h-72 w-72 rotate-12 border border-orange-100 bg-orange-50/40 dark:border-orange-500/20 dark:bg-orange-500/5" />

          <div className="absolute -right-20 -top-24 h-80 w-80 -rotate-12 border border-slate-100 bg-slate-50/50 dark:border-neutral-800 dark:bg-neutral-900/40" />

          <div className="absolute -bottom-28 right-[15%] h-72 w-72 rotate-12 border border-orange-100/70 dark:border-orange-500/20" />
        </div>

        <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
          <Link to="/" aria-label="Vyapix home">
            <BrandLogo size="md" showBadge badgeText="ERP" />
          </Link>

          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-medium text-slate-700 transition-colors hover:text-orange-600 dark:text-neutral-200 dark:hover:text-orange-400"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </header>

        <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">

          <div className="register-container-enter grid w-full max-w-6xl grid-cols-1 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg dark:border-neutral-800 dark:bg-[#1e1e1e] dark:shadow-none lg:grid-cols-[0.75fr_1.25fr]">

            <aside className="relative flex flex-col justify-center overflow-hidden border-b border-slate-200 bg-orange-50/60 p-6 sm:p-8 dark:border-neutral-800 dark:bg-[#181818] lg:border-b-0 lg:border-r lg:p-9">

              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-orange-600">
                Get started with Vyapix
              </p>

              <h1 className="text-2xl font-bold leading-tight tracking-tight text-slate-900 dark:text-neutral-100 sm:text-3xl">
                Your business,
                <span className="block text-orange-600">
                  better organised.
                </span>
              </h1>

              <p className="mt-4 text-sm leading-6 text-slate-600 dark:text-neutral-300">
                Create your store account and manage billing, inventory,
                and sales from one convenient workspace.
              </p>

              <div className="mt-6 overflow-hidden border border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                <img
                  src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80"
                  alt="Retail business owner serving a customer"
                  className="h-40 w-full object-cover sm:h-48"
                />
              </div>

              <div className="mt-6 space-y-3">
                {[
                  'Set up your store profile',
                  'Create GST-ready invoices',
                  'Track stock and sales',
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-neutral-200"
                  >
                    <CheckCircle2
                      size={17}
                      className="shrink-0 text-orange-600"
                    />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <p className="mt-7 border-t border-orange-200/70 pt-4 text-xs leading-5 text-slate-500 dark:border-neutral-800 dark:text-neutral-400">
                Start with your store details and customise your business
                profile as you grow.
              </p>
            </aside>

            <div className="flex items-center justify-center p-5 sm:p-8 lg:p-10">

              <div className="w-full max-w-2xl">

                <div className="mb-6">
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-neutral-100">
                    Create your store account
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-neutral-400">
                    Enter your details to get your business started.
                  </p>
                </div>

                {!loading && successMessage && (
                  <div
                    role="status"
                    className="mb-5 flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <p>{successMessage}</p>
                      <p className="mt-0.5 text-xs font-normal text-emerald-700 dark:text-emerald-300/80">
                        Redirecting you to the Login page...
                      </p>
                    </div>
                  </div>
                )}

                {!loading && errors.form && (
                  <div
                    role="alert"
                    className="mb-5 flex items-start gap-2.5 border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{errors.form}</span>
                  </div>
                )}

                <form
                  onSubmit={handleSubmit}
                  noValidate
                  className="register-form-enter space-y-6"
                >

                  <section>
                    <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-neutral-800">
                      <User size={17} className="text-orange-600" />

                      <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
                        Owner Information
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Input
                        label="Full Name"
                        name="name"
                        placeholder="Enter your full name"
                        icon={User}
                        value={formData.name}
                        onChange={handleChange}
                        error={errors.name}
                        required
                      />

                      <Input
                        label="Email Address"
                        name="email"
                        type="email"
                        placeholder="you@example.com"
                        autoComplete="off"
                        icon={Mail}
                        value={formData.email}
                        onChange={handleChange}
                        error={errors.email}
                        required
                      />

                      <PhoneNumberInput
                        label="Mobile Number"
                        name="phone"
                        value={formData.phone}
                        onChange={(phone) => {
                          setFormData((prev) => ({
                            ...prev,
                            phone,
                          }));

                          if (errors.phone || errors.form) {
                            setErrors((prev) => ({
                              ...prev,
                              phone: '',
                              form: '',
                            }));
                          }
                        }}
                        error={errors.phone}
                        required
                        defaultCountry="IN"
                      />

                      <div>
                        <Input
                          label="Account Password"
                          name="password"
                          type="password"
                          placeholder="Create a strong password"
                          icon={Lock}
                          value={formData.password}
                          onChange={handleChange}
                          error={errors.password}
                          required
                        />

                        {!errors.password && (
                          <PasswordStrength password={formData.password} />
                        )}
                      </div>

                    </div>
                  </section>

                  <section>
                    <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-2 dark:border-neutral-800">
                      <Store size={17} className="text-orange-600" />

                      <h3 className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
                        Store Information
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

                      <Input
                        label="Store / Business Name"
                        name="shopName"
                        placeholder="Enter your store name"
                        autoComplete="off"
                        icon={Store}
                        value={formData.shopName}
                        onChange={handleChange}
                        error={errors.shopName}
                        required
                      />

                      <Input
                        label="Store Contact Number"
                        name="shopPhone"
                        type="tel"
                        placeholder="Enter store phone number"
                        autoComplete="off"
                        icon={Phone}
                        value={formData.shopPhone}
                        onChange={handleChange}
                        error={errors.shopPhone}
                        required
                      />

                    </div>

                    <div className="mt-4">
                      <Input
                        label="Store Address"
                        name="address"
                        placeholder="Enter your complete store address"
                        autoComplete="off"
                        icon={MapPin}
                        value={formData.address}
                        onChange={handleChange}
                        error={errors.address}
                        required
                      />
                    </div>

                    <div className="mt-4">
                      <Input
                        label="GSTIN / GST Number"
                        name="gstNumber"
                        placeholder="e.g. 24AAAAA0000A1Z5"
                        value={formData.gstNumber}
                        autoComplete="off"
                        onChange={handleChange}
                        helperText="Add your GSTIN to include it in your store profile."
                       
                      />
                    </div>
                  </section>

                  <section>
                    <div className="mb-3 flex items-center gap-2">
                      <Upload size={16} className="text-orange-600" />

                      <label className="text-sm font-semibold text-slate-800 dark:text-neutral-200">
                        Store Logo
                        <span className="ml-1 font-normal text-slate-400 dark:text-neutral-500">
                          (Optional)
                        </span>
                      </label>
                    </div>

                    <div className="flex items-center gap-4">

                      {logoPreview ? (
                        <div className="relative h-16 w-16 shrink-0 border border-slate-200 bg-white dark:border-neutral-700 dark:bg-neutral-900">
                          <img
                            src={logoPreview}
                            alt="Store logo preview"
                            className="h-full w-full object-contain p-1"
                          />

                          <button
                            type="button"
                            onClick={handleRemoveLogo}
                            className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center border border-slate-200 bg-white text-slate-600 hover:text-red-600 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:text-rose-400"
                            aria-label="Remove store logo"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <label className="flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center border border-dashed border-slate-300 bg-white text-slate-500 transition-colors hover:border-orange-400 hover:text-orange-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400 dark:hover:border-orange-400 dark:hover:text-orange-400">
                          <Upload size={20} />

                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/svg+xml,image/webp"
                            onChange={handleLogoChange}
                            className="hidden"
                          />
                        </label>
                      )}

                      <div className="min-w-0 text-xs leading-5 text-slate-500 dark:text-neutral-400">
                        <p>Upload your business logo.</p>
                        <p>PNG, JPG, SVG or WEBP · Maximum 2MB</p>

                        {errors.logo && (
                          <p className="mt-1 text-red-600 dark:text-rose-400">
                            {errors.logo}
                          </p>
                        )}
                      </div>

                    </div>
                  </section>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="w-full"
                    loading={loading}
                    disabled={loading || Boolean(successMessage)}
                    icon={ArrowRight}
                    iconPosition="right"
                  >
                    {loading
                      ? 'Creating Account...'
                      : successMessage
                        ? 'Redirecting to Login...'
                        : 'Create Store Account'}
                  </Button>

                </form>

                <div className="mt-6 border-t border-slate-200 pt-5 text-center dark:border-neutral-800">
                  <p className="text-sm text-slate-600 dark:text-neutral-400">
                    Already have an account?{' '}
                    <Link
                      to="/login"
                      className="font-semibold text-orange-600 hover:underline dark:text-orange-400"
                    >
                      Sign In
                    </Link>
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-center gap-5 text-xs text-slate-500 dark:text-neutral-400">
                  <Link
                    to="/about"
                    className="hover:text-orange-600 dark:hover:text-orange-400"
                  >
                    About Vyapix
                  </Link>

                  <span className="h-1 w-1 bg-slate-300 dark:bg-neutral-700" />

                  <Link
                    to="/contact"
                    className="hover:text-orange-600 dark:hover:text-orange-400"
                  >
                    Help & Support
                  </Link>
                </div>

              </div>
            </div>
          </div>
        </section>

        <footer className="relative z-10 px-4 pb-5 text-center text-xs text-slate-400 dark:text-neutral-500">
          © {new Date().getFullYear()} Vyapix. Simple billing. Smarter business.
        </footer>

        <style>{`
        @keyframes registerContainerEnter {
          from {
            opacity: 0;
            transform: translateY(14px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes registerFormEnter {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .register-container-enter {
          animation: registerContainerEnter 0.55s ease-out both;
        }

        .register-form-enter {
          animation: registerFormEnter 0.4s ease-out both;
        }

        .register-container-enter input,
        .register-container-enter textarea,
        .register-container-enter select {
          background-color: #ffffff !important;
          color: #111827 !important;
          border-color: #d1d5db !important;
          border-radius: 0 !important;
        }

        .register-container-enter input::placeholder,
        .register-container-enter textarea::placeholder {
          color: #111827 !important;
          opacity: 1;
        }

        .register-container-enter input:focus,
        .register-container-enter textarea:focus,
        .register-container-enter select:focus {
          border-color: #f97316 !important;
          outline: 2px solid rgba(249, 115, 22, 0.12);
          outline-offset: 0;
        }

        html.dark .register-container-enter input,
        html.dark .register-container-enter textarea,
        html.dark .register-container-enter select,
        html.dark .register-container-enter .phone-input-wrapper {
          background-color: #262626 !important;
          color: #f5f5f5 !important;
          border-color: #3a3a3a !important;
        }

        html.dark .register-container-enter .PhoneInputInput {
          color: #f5f5f5 !important;
        }

        html.dark .register-container-enter input::placeholder,
        html.dark .register-container-enter textarea::placeholder,
        html.dark .register-container-enter .PhoneInputInput::placeholder {
          color: #9ca3af !important;
          opacity: 1;
        }

        html.dark .register-container-enter input:focus,
        html.dark .register-container-enter textarea:focus,
        html.dark .register-container-enter select:focus {
          border-color: #f97316 !important;
          outline: 2px solid rgba(249, 115, 22, 0.25);
        }

        @media (prefers-reduced-motion: reduce) {
          .register-container-enter,
          .register-form-enter {
            animation: none;
          }
        }
      `}</style>

      </main>
    </>
  );
};

export default RegisterPage;