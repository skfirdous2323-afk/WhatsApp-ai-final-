import { CreditCard, ShieldCheck, Clock } from "lucide-react";

export default function AdminSubscriptionsPage() {
  return (
    <div className="space-y-7">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Business Management
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Subscriptions
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Manage ZIVEXO customer plans and subscription billing.
        </p>
      </div>

      <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Clock size={24} />
        </div>
        <h2 className="mt-5 text-lg font-bold text-slate-900">
          Billing Integration Not Active
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Subscription management will become available after the billing
          database migration is verified and the payment integration is
          connected. No subscription or revenue figures are displayed until
          real billing records are available.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <Clock size={14} />
            Setup pending
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            <ShieldCheck size={14} />
            No demo billing data
          </span>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <CreditCard className="text-blue-600" size={22} />
          <h3 className="mt-4 font-semibold text-slate-800">Plan Management</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Assign, update and manage customer subscription plans when billing
            is connected.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <ShieldCheck className="text-emerald-600" size={22} />
          <h3 className="mt-4 font-semibold text-slate-800">Subscription Security</h3>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Verified payment records will control subscription activation and
            expiry.
          </p>
        </div>
      </section>
    </div>
  );
}
