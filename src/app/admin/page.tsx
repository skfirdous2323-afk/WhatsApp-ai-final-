import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock3,
  MessageCircle,
  Users,
  type LucideIcon,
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

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  accent,
}: {
  title: string;
  value: number | null;
  description: string;
  icon: LucideIcon;
  accent: "blue" | "violet" | "green" | "amber";
}) {
  const styles = {
    blue: "bg-blue-50 text-blue-600 ring-blue-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
    green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
  };

  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            {value === null ? "—" : value.toLocaleString("en-IN")}
          </p>
        </div>
        <div className={`rounded-xl p-3 ring-1 ${styles[accent]}`}>
          <Icon size={21} strokeWidth={2} />
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        <p className="text-xs font-medium text-slate-500">{description}</p>
      </div>
    </div>
  );
}

const quickLinks = [
  {
    title: "Clinic Management",
    description: "View and manage registered clinics.",
    href: "/admin/clinics",
    icon: Building2,
    accent: "bg-blue-50 text-blue-600",
  },
  {
    title: "Customer Accounts",
    description: "Review CRM customer accounts.",
    href: "/admin/customers",
    icon: Users,
    accent: "bg-violet-50 text-violet-600",
  },
  {
    title: "WhatsApp Network",
    description: "Check connected WhatsApp accounts.",
    href: "/admin/whatsapp",
    icon: MessageCircle,
    accent: "bg-emerald-50 text-emerald-600",
  },
  {
    title: "Subscriptions",
    description: "Open subscription management.",
    href: "/admin/subscriptions",
    icon: Activity,
    accent: "bg-amber-50 text-amber-600",
  },
];

export default async function AdminOverviewPage() {
  const data = await getOverviewData();
  const recentClinics = data.recentClinics ?? [];
  const hasQueryError =
    data.clinicCount === null ||
    data.accountCount === null ||
    data.whatsappCount === null ||
    data.recentClinics === null;

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-7 pb-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#101b33] via-[#172b50] to-[#1d4d85] px-6 py-8 text-white shadow-lg shadow-blue-950/10 sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full border-[35px] border-white/[0.05]" />
        <div className="pointer-events-none absolute -bottom-36 right-44 h-72 w-72 rounded-full bg-blue-400/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-7 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-100">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
              COMPANY ADMIN CONSOLE
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Welcome to ZIVEXO Control Center
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100/80 sm:text-base">
              Monitor your clinic network, customer accounts and connected
              WhatsApp services from one central workspace.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur-sm">
            <div className="rounded-xl bg-white/10 p-3">
              <Activity size={23} className="text-blue-100" />
            </div>
            <div>
              <p className="text-xs font-medium text-blue-100/70">
                Platform overview
              </p>
              <p className="mt-1 text-sm font-semibold">Live database data</p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
              Platform insights
            </p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Business Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Current records from your ZIVEXO database.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm">
            <Clock3 size={13} />
            Updated on page load
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total Clinics"
            value={data.clinicCount}
            description="Registered clinic records"
            icon={Building2}
            accent="blue"
          />
          <MetricCard
            title="CRM Accounts"
            value={data.accountCount}
            description="Accounts in the platform"
            icon={Users}
            accent="violet"
          />
          <MetricCard
            title="WhatsApp Connected"
            value={data.whatsappCount}
            description="Currently marked as connected"
            icon={MessageCircle}
            accent="green"
          />
          <MetricCard
            title="Recent Registrations"
            value={data.recentClinics?.length ?? null}
            description="Latest clinic records loaded"
            icon={Activity}
            accent="amber"
          />
        </div>

        {hasQueryError && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <Activity size={18} className="mt-0.5 shrink-0" />
            <p>
              Some database information could not be loaded. Unavailable values
              are shown as dashes; check the Supabase connection and table
              permissions.
            </p>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-blue-50 p-2 text-blue-600">
                  <Building2 size={18} />
                </div>
                <h2 className="font-bold text-slate-900">
                  Recent Clinic Registrations
                </h2>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                The five latest clinic records.
              </p>
            </div>
            <Link
              href="/admin/clinics"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
            >
              View all clinics <ArrowUpRight size={14} />
            </Link>
          </div>

          {data.recentClinics === null ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                Clinic data is unavailable.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Please check the database connection.
              </p>
            </div>
          ) : recentClinics.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Building2 size={22} />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-700">
                No clinics registered yet
              </p>
              <p className="mt-1 text-xs text-slate-500">
                New clinic registrations will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(100px,0.8fr)_minmax(110px,0.9fr)_auto] gap-4 bg-slate-50/80 px-6 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:grid">
                <span>Clinic</span>
                <span>Category</span>
                <span>Registered</span>
                <span>Status</span>
              </div>
              <div className="divide-y divide-slate-100">
                {recentClinics.map((clinic) => (
                  <div
                    key={clinic.id}
                    className="grid gap-3 px-5 py-4 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(0,1.5fr)_minmax(100px,0.8fr)_minmax(110px,0.9fr)_auto] sm:items-center sm:gap-4 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                        {(clinic.clinic_name || "C").trim().charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {clinic.clinic_name || "Unnamed clinic"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          Clinic registration
                        </p>
                      </div>
                    </div>
                    <div className="pl-[52px] sm:pl-0">
                      <span className="text-xs font-medium text-slate-600">
                        {clinic.clinic_type || "Not specified"}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 pl-[52px] text-xs text-slate-500 sm:pl-0">
                      <Clock3 size={13} className="text-slate-400" />
                      {clinic.created_at ? formatDate(clinic.created_at) : "—"}
                    </div>
                    <div className="pl-[52px] sm:pl-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
                        <CheckCircle2 size={12} />
                        Registered
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
              Workspace
            </p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              Quick Access
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Jump directly to an admin section.
            </p>
          </div>

          <div className="space-y-2.5">
            {quickLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-blue-100 hover:bg-blue-50/50"
                >
                  <div className={`rounded-xl p-2.5 ${item.accent}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
                      {item.description}
                    </p>
                  </div>
                  <ArrowRight
                    size={16}
                    className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                  />
                </Link>
              );
            })}
          </div>

          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-slate-700">
              <CheckCircle2 size={16} className="text-emerald-600" />
              <span className="text-xs font-semibold">Admin workspace</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-5 text-slate-500">
              Company-level controls are available from this secure admin
              console.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
