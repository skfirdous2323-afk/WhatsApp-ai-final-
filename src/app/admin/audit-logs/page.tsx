import { Activity, ShieldCheck, Clock } from "lucide-react";

export default function AdminAuditLogsPage() {
  return (
    <div className="space-y-7">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Security & Monitoring
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Activity Logs
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Monitor important activities across the company admin workspace.
        </p>
      </div>

      <section className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm md:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <Activity size={24} />
        </div>
        <h2 className="mt-5 text-lg font-bold text-slate-900">
          Audit Logging Not Configured
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          A secure audit log system has not yet been connected. Once configured,
          this page can record admin sign-ins, account management actions,
          configuration changes and other important events.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
            <Clock size={14} />
            Setup pending
          </span>
          <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            <ShieldCheck size={14} />
            No fabricated logs
          </span>
        </div>
      </section>
    </div>
  );
}
