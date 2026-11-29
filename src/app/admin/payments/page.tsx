import { Receipt, ShieldCheck, Clock } from "lucide-react";

export default function AdminPaymentsPage() {
  return (
    <div className="space-y-7">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Financial Management
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Payments
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Monitor payments made for ZIVEXO subscriptions.
        </p>
      </div>

      <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Receipt size={24} />
        </div>
        <h2 className="mt-5 text-lg font-bold text-slate-900">
          Payment Records Not Available
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          ZIVEXO subscription payment records will appear here after billing
          integration is verified and activated. This section will show
          verified transactions, pending payments and failed payments.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <Clock size={14} />
            Integration pending
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            <ShieldCheck size={14} />
            Verified records only
          </span>
        </div>
      </section>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="font-semibold text-slate-800">Payment Security</h3>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Only server-verified ZIVEXO subscription transactions should be
          treated as successful payments. Clinic patient collections are
          managed separately inside each clinic account.
        </p>
      </div>
    </div>
  );
}
