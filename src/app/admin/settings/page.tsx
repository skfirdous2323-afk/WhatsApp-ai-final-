import { Settings, ShieldCheck, LockKeyhole, UserCog } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const adminListConfigured = Boolean(process.env.ADMIN_EMAILS?.trim());

  return (
    <div className="space-y-7">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Company Configuration
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          Admin Settings
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Review your company admin access and security configuration.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <UserCog size={22} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Admin Account</h2>
            <p className="text-xs text-slate-500">Currently authenticated account</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-400">Admin Email</p>
            <p className="mt-2 break-all text-sm font-semibold text-slate-800">
              {user?.email || "Unavailable"}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-400">Access Type</p>
            <p className="mt-2 text-sm font-semibold text-emerald-700">
              Company Administrator
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Access Security</h2>
            <p className="text-xs text-slate-500">Admin authorization configuration</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-100 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Admin Email Allowlist
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Controls which accounts can access the company admin panel.
            </p>
          </div>
          <span
            className={`w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${
              adminListConfigured
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {adminListConfigured ? "Environment configured" : "Using code fallback"}
          </span>
        </div>

        <div className="mt-4 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
          <LockKeyhole size={18} className="mt-0.5 shrink-0 text-slate-500" />
          <p className="text-xs leading-6 text-slate-500">
            Passwords, Supabase service-role keys, WhatsApp access tokens and
            other sensitive credentials are intentionally not displayed here.
            Configure access through secure server environment variables.
          </p>
        </div>
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Settings size={14} />
        Company settings are currently read-only.
      </div>
    </div>
  );
}
