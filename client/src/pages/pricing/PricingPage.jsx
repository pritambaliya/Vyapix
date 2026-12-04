import React from 'react';
import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';
import BrandLogo from '../../Components/common/BrandLogo';
import SEO from '../../Components/common/SEO';
import PublicAdSlot from '../../Components/common/PublicAdSlot';

const plans = [
  {
    name: 'Free',
    description: 'For small businesses getting started.',
    price: '0',
    features: [
      'Billing and invoicing',
      'Product management',
      'Basic sales records',
      'Standard support',
    ],
    button: 'Get Started',
    popular: false,
  },
  {
    name: 'Standard',
    description: 'For growing businesses managing daily sales.',
    price: '499',
    features: [
      'Everything in Free',
      'GST billing',
      'Inventory management',
      'Sales reports',
    ],
    button: 'Choose Standard',
    popular: true,
  },
  {
    name: 'Business',
    description: 'For businesses needing more control.',
    price: '999',
    features: [
      'Everything in Standard',
      'Advanced business reports',
      'Enhanced inventory tools',
      'Priority support',
    ],
    button: 'Choose Business',
    popular: false,
  },
];

const PricingPage = () => {
  return (
    <>
      <SEO
        title="Pricing Plans | Vyapix Business Software"
        description="Explore Vyapix pricing plans and find the right billing, inventory, and business management solution for your retail business."
        path="/pricing"
      />
      <div className="min-h-screen bg-white font-sans text-slate-900">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
            <BrandLogo />

            <div className="flex items-center gap-5">
              <Link
                to="/login"
                className="text-sm font-semibold text-slate-700 hover:text-orange-600"
              >
                Login
              </Link>

              <Link
                to="/register"
                className="bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Get Started
              </Link>
            </div>
          </div>
        </header>

        <PublicAdSlot placement="top_banner" />

        <section className="relative overflow-hidden border-b border-slate-100">
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage:
                "url('https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2000&q=85')",
            }}
          />

          <div className="absolute inset-0 bg-white/90" />

          <div className="relative mx-auto max-w-3xl px-5 py-16 text-center sm:py-20">
            <p className="text-sm font-semibold uppercase tracking-widest text-orange-600">
              Simple & Transparent
            </p>

            <h1 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Plans that fit your <span className="text-orange-600">business.</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Whether you're starting small or growing your business, find a plan
              that works for you.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:py-20">
          <div className="grid gap-6 md:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-lg border bg-white p-7 transition sm:p-8 ${plan.popular
                    ? 'border-orange-600 shadow-lg'
                    : 'border-slate-200 hover:border-orange-300'
                  }`}
              >
                {plan.popular && (
                  <span className="absolute right-0 top-0 rounded-bl-md rounded-tr-md bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white">
                    MOST POPULAR
                  </span>
                )}

                <h2 className="text-2xl font-bold">{plan.name}</h2>

                <p className="mt-3 min-h-12 text-sm leading-6 text-slate-600">
                  {plan.description}
                </p>

                <div className="mt-7 flex items-end gap-1 tabular-nums">
                  <span className="text-xl font-semibold">₹</span>

                  <span className="text-5xl font-bold">
                    {plan.price}
                  </span>

                  <span className="pb-1 text-sm text-slate-500">
                    /month
                  </span>
                </div>

                <Link
                  to="/register"
                  className={`mt-7 flex items-center justify-center gap-2 rounded-md border px-5 py-3 text-sm font-semibold transition-colors ${plan.popular
                      ? 'border-orange-600 bg-orange-600 text-white hover:bg-orange-700'
                      : 'border-slate-300 text-slate-800 hover:border-orange-500 hover:text-orange-600'
                    }`}
                >
                  {plan.button}
                  <ArrowRight size={17} />
                </Link>

                <div className="my-7 border-t border-slate-200" />

                <h3 className="mb-5 text-sm font-semibold text-slate-900">
                  What's included
                </h3>

                <ul className="space-y-4">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-3 text-sm text-slate-600"
                    >
                      <Check
                        size={18}
                        className="mt-0.5 shrink-0 text-orange-500"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className="mt-8 text-center text-sm text-slate-500">
            Need help choosing a plan?{' '}
            <Link
              to="/contact"
              className="font-semibold text-orange-600 hover:underline"
            >
              Contact us
            </Link>
          </p>
        </section>

        <PublicAdSlot placement="pricing_banner" />
        <PublicAdSlot placement="public_footer" />

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Vyapix. All rights reserved.</p>

            <div className="flex gap-5">
              <Link to="/about" className="hover:text-orange-600">
                About
              </Link>

              <Link to="/contact" className="hover:text-orange-600">
                Contact
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
};

export default PricingPage;