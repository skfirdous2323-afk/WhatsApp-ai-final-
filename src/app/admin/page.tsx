import {
  Building2,
  Users,
  MessageCircle,
  UserPlus,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { supabaseAdmin } from "@/lib/ai/admin-client";

export const dynamic = "force-dynamic";

async function getOverviewData() {
  const supabase = supabaseAdmin();

  const [clinics, accounts, whatsapp, recentClinics] = await Promise.all([
    supabase.from("clinics").select("id", { count: "exact", head: true }),
    supabase.from("accounts").select("id", { count: "exact", head: true }),
    supabase
      .from("whatsapp_config")
      .select("id", { count: "exact", head: true })
      .eq("status", "connected"),
    supabase
      .from("clinics")
      .select("id, clinic_name, clinic_type, created_at")
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  return {
    clinicCount: clinics.error ? null : clinics.count,
    accountCount: accounts.error ? null : accounts.count,
    whatsappCount: whatsapp.error ? null : whatsapp.count,
    recentClinics: recentClinics.error ? null : recentClinics.data,
  };
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  color,
}: {
  title: string;
  value: number | null;
  description: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {value === null ? "Unavailable" : value.toLocaleString("en-IN")}
          </p>
          <p className="mt-2 text-xs text-slate-400">{description}</p>
        </div>
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${color}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

export default async function AdminOverviewPage() {
  const data = await getOverviewData();

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
            <ShieldCheck size={15} />
            Company Control Center
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Overview
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Monitor your ZIVEXO platform and clinic network.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-500 shadow-sm">
          Live database overview
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Clinics"
          value={data.clinicCount}
          description="Registered clinic workspaces"
          icon={Building2}
          color="bg-blue-50 text-blue-600"
        />
        <MetricCard
          title="CRM Accounts"
          value={data.accountCount}
          description="Created business accounts"
          icon={Users}
          color="bg-violet-50 text-violet-600"
        />
        <MetricCard
          title="WhatsApp Connected"
          value={data.whatsappCount}
          description="Currently connected accounts"
          icon={MessageCircle}
          color="bg-emerald-50 text-emerald-600"
        />
        <MetricCard
          title="Recent Registrations"
          value={data.recentClinics?.length ?? (data.recentClinics === null ? null : 0)}
          description="Clinics in the latest five records"
          icon={UserPlus}
          color="bg-amber-50 text-amber-600"
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 md:px-6">
          <div>
            <h2 className="font-bold text-slate-900">Recent Clinic Registrations</h2>
            <p className="mt-1 text-xs text-slate-500">
              The latest clinics registered on ZIVEXO.
            </p>
          </div>
          <Link
            href="/admin/clinics"
            className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View clinics <ArrowUpRight size={15} />
          </Link>
        </div>

        {data.recentClinics === null ? (
          <div className="p-8 text-center text-sm text-amber-700">
            Clinic records could not be loaded. Please check database access.
          </div>
        ) : data.recentClinics.length === 0 ? (
          <div className="p-10 text-center">
            <Building2 className="mx-auto mb-3 text-slate-300" size={30} />
            <p className="text-sm font-semibold text-slate-700">
              No clinics registered yet
            </p>
            <p className="mt-1 text-xs text-slate-400">
              New clinic registrations will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left">
              <thead className="bg-slate-50/80">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-3">Clinic</th>
                  <th className="px-6 py-3">Type</th>
                  <th className="px-6 py-3">Registered</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentClinics.map((clinic) => (
                  <tr key={clinic.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800">
                        {clinic.clinic_name || "Unnamed Clinic"}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">
                        ID: {clinic.id.slice(0, 8)}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {clinic.clinic_type || "Not specified"}
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {clinic.created_at
                        ? new Date(clinic.created_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Registered
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
