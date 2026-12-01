"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays,
  CalendarCheck, CheckCircle2, Clock3, CreditCard, Loader2,
  MessageCircle, Plus, RefreshCw, Stethoscope, Users, Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";

type Appointment = {
  id: string;
  patient_name: string | null;
  appointment_date: string;
  appointment_time: string;
  status: string;
  doctor_id: string | null;
  amount: number | null;
  payment_status: string | null;
  paid_at: string | null;
};

type Doctor = {
  id: string;
  doctor_name: string | null;
  specialization: string | null;
};

type Contact = {
  id: string;
  name: string | null;
  phone: string;
  created_at: string;
};

type Clinic = {
  id: string;
  clinic_name: string | null;
  clinic_type: string | null;
};

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const dateKey = (date: Date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const shortDate = (value: string) => {
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return value;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
};

const timeLabel = (value: string) => {
  const [hour, minute] = value.split(":").map(Number);
  if (Number.isNaN(hour)) return value;
  return new Date(2000, 0, 1, hour, minute || 0).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const isActive = (status: string) =>
  !["cancelled", "canceled", "no-show"].includes(status.toLowerCase());

const statusStyle = (status: string) => {
  const value = status.toLowerCase();
  if (value === "confirmed" || value === "completed")
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/10";
  if (value === "cancelled" || value === "canceled" || value === "no-show")
    return "bg-rose-50 text-rose-700 ring-rose-600/10";
  return "bg-amber-50 text-amber-700 ring-amber-600/10";
};

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, accountId } = useAuth();

  const [clinic, setClinic] = useState<Clinic | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [receivedToday, setReceivedToday] = useState(0);
  const [receivedThisMonth, setReceivedThisMonth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (!user?.id || !accountId) {
      setLoading(false);
      return;
    }

    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError("");

    try {
      const { data: clinicData, error: clinicError } = await supabase
        .from("clinics")
        .select("id, clinic_name, clinic_type")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (clinicError) throw clinicError;
      setClinic(clinicData as Clinic | null);

      const rangeStart = new Date();
      rangeStart.setDate(rangeStart.getDate() - 30);
      const rangeEnd = new Date();
      rangeEnd.setDate(rangeEnd.getDate() + 30);

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      const [appointmentResult, doctorResult, contactResult, paymentResult, monthlyPaymentResult] = await Promise.all([
        clinicData
          ? supabase
              .from("appointments")
              .select("id, patient_name, appointment_date, appointment_time, status, doctor_id, amount, payment_status, paid_at")
              .eq("clinic_id", clinicData.id)
              .gte("appointment_date", dateKey(rangeStart))
              .lte("appointment_date", dateKey(rangeEnd))
              .order("appointment_date", { ascending: true })
          : Promise.resolve({ data: [], error: null }),
        clinicData
          ? supabase
              .from("clinic_doctors")
              .select("id, doctor_name, specialization")
              .eq("clinic_id", clinicData.id)
              .order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        supabase
          .from("contacts")
          .select("id, name, phone, created_at")
          .eq("account_id", accountId)
          .order("created_at", { ascending: false })
          .limit(6),
        clinicData
          ? supabase
              .from("appointments")
              .select("amount, status")
              .eq("clinic_id", clinicData.id)
              .eq("payment_status", "paid")
              .gte("paid_at", todayStart.toISOString())
              .lt("paid_at", tomorrowStart.toISOString())
          : Promise.resolve({ data: [], error: null }),
        clinicData
          ? supabase
              .from("appointments")
              .select("amount, status")
              .eq("clinic_id", clinicData.id)
              .eq("payment_status", "paid")
              .gte("paid_at", monthStart.toISOString())
              .lt("paid_at", nextMonthStart.toISOString())
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (appointmentResult.error) throw appointmentResult.error;
      if (doctorResult.error) throw doctorResult.error;
      if (contactResult.error) throw contactResult.error;
      if (paymentResult.error) throw paymentResult.error;
      if (monthlyPaymentResult.error) throw monthlyPaymentResult.error;

      setAppointments((appointmentResult.data || []) as Appointment[]);
      setDoctors((doctorResult.data || []) as Doctor[]);
      setContacts((contactResult.data || []) as Contact[]);
      setReceivedToday(
        (paymentResult.data || [])
          .filter((item) => isActive(item.status || ""))
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
      );
      setReceivedThisMonth(
        (monthlyPaymentResult.data || [])
          .filter((item) => isActive(item.status || ""))
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
      );
    } catch (err) {
      console.error("Dashboard loading error:", err);
      setError("Dashboard data could not be loaded. Please refresh and try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [supabase, user?.id, accountId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const today = dateKey(new Date());

  const todayAppointments = appointments
    .filter((item) => item.appointment_date?.slice(0, 10) === today && isActive(item.status))
    .sort((a, b) => a.appointment_time.localeCompare(b.appointment_time));

  const pendingAppointments = appointments.filter(
    (item) =>
      item.status.toLowerCase() === "pending" &&
      item.appointment_date?.slice(0, 10) >= today
  );



  const doctorNames = new Map(
    doctors.map((doctor) => [doctor.id, doctor.doctor_name || "Doctor"])
  );

  const lastSevenDays = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - index));
    const key = dateKey(day);
    return {
      key,
      label: day.toLocaleDateString("en-IN", { weekday: "short" }),
      count: appointments.filter(
        (item) => item.appointment_date?.slice(0, 10) === key && isActive(item.status)
      ).length,
    };
  });

  const maxCount = Math.max(1, ...lastSevenDays.map((day) => day.count));
  const firstName =
    user?.user_metadata?.full_name?.toString().split(" ")[0] ||
    user?.email?.split("@")[0] ||
    "there";

  if (loading) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-600 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading your dashboard...
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-6 shadow-sm sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-12 -top-20 h-56 w-56 rounded-full bg-blue-50/80 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long", day: "numeric", month: "long", year: "numeric",
              })}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-[15px]">
              Your clinic at a glance. Track appointments, monitor collections, and manage your daily work.
            </p>
            <div className="mt-4 inline-flex max-w-full items-center rounded-lg border border-blue-100 bg-blue-50/70 px-3 py-1.5 text-xs font-semibold text-blue-700">
              <span className="mr-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
              <span className="truncate">{clinic?.clinic_name || "Your clinic"}</span>
            </div>
          </div>
          <div className="relative flex shrink-0 flex-wrap gap-2">
            <button
              onClick={() => void loadDashboard(true)}
              disabled={refreshing}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              href="/appointments/book"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 hover:shadow-md"
            >
              <Plus className="h-4 w-4" />
              New appointment
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <button onClick={() => void loadDashboard(true)} className="font-semibold underline">
            Try again
          </button>
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <MetricCard
          title="Today’s appointments"
          value={todayAppointments.length.toString()}
          note="Active appointments scheduled today"
          icon={<CalendarCheck className="h-5 w-5" />}
          tone="blue"
        />
        <MetricCard
          title="Pending appointments"
          value={pendingAppointments.length.toString()}
          note="Waiting for clinic action"
          icon={<Clock3 className="h-5 w-5" />}
          tone="amber"
        />
        <MetricCard
          title="Total doctors"
          value={doctors.length.toString()}
          note="Doctors in your clinic"
          icon={<Stethoscope className="h-5 w-5" />}
          tone="violet"
        />
        <MetricCard
          title="Received today"
          value={money(receivedToday)}
          note="Paid appointments recorded today"
          icon={<Wallet className="h-5 w-5" />}
          tone="green"
        />
        <MetricCard
          title="This Month Total Collection"
          value={money(receivedThisMonth)}
          note="Payments actually received this month"
          icon={<Wallet className="h-5 w-5" />}
          tone="green"
        />
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_14px_rgba(15,23,42,0.04)] xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Appointment activity</h2>
              <p className="mt-1 text-sm text-slate-500">Active appointments over the last 7 days</p>
            </div>
            <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
              Last 7 days
            </span>
          </div>
          <div className="mt-7 flex h-48 items-end justify-between gap-3 border-b border-slate-100 pb-2">
            {lastSevenDays.map((day) => (
              <div key={day.key} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-xs font-semibold text-slate-600">{day.count}</span>
                <div className="flex h-36 w-full items-end justify-center">
                  <div
                    className="w-full max-w-12 rounded-t-lg bg-blue-500 transition-all"
                    style={{ height: `${Math.max(day.count ? 10 : 3, (day.count / maxCount) * 100)}%` }}
                    title={`${day.label}: ${day.count}`}
                  />
                </div>
                <span className="text-xs font-medium text-slate-400">{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <h2 className="text-base font-bold tracking-tight text-slate-900">Quick actions</h2>
          <p className="mt-1 text-sm text-slate-500">Common clinic tasks</p>
          <div className="mt-5 space-y-2">
            <QuickAction href="/appointments/book" icon={<Plus />} label="Book appointment" />
            <QuickAction href="/customer-management" icon={<Users />} label="Patient management" />
            <QuickAction href="/payments-received" icon={<CreditCard />} label="Payments received" />
            <QuickAction href="/whatsapp-bot/doctors" icon={<Stethoscope />} label="Manage doctors" />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_14px_rgba(15,23,42,0.04)] xl:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-5">
            <div>
              <h2 className="font-bold text-slate-900">Today&apos;s schedule</h2>
              <p className="mt-1 text-sm text-slate-500">{todayAppointments.length} active appointments</p>
            </div>
            <Link href="/customer-management" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-700">
              View all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          {todayAppointments.length ? (
            <div className="divide-y divide-slate-100">
              {todayAppointments.slice(0, 7).map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition-colors hover:bg-slate-50/70">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-indigo-50 text-sm font-bold text-blue-700 ring-1 ring-inset ring-blue-100/70">
                      {(item.patient_name || "P").trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.patient_name || "Patient"}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {item.doctor_id ? doctorNames.get(item.doctor_id) || "Doctor" : "Doctor not assigned"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-slate-600">{timeLabel(item.appointment_time)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusStyle(item.status)}`}>
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyMessage icon={<CalendarDays />} title="No appointments today" detail="Appointments scheduled for today will appear here." />
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_2px_14px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-slate-900">Recent contacts</h2>
              <p className="mt-1 text-sm text-slate-500">Latest people in your workspace</p>
            </div>
            <Users className="h-5 w-5 text-slate-400" />
          </div>
          {contacts.length ? (
            <div className="mt-4 space-y-4">
              {contacts.map((contact) => (
                <div key={contact.id} className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-200/70 text-xs font-bold text-slate-700 ring-1 ring-inset ring-slate-200/70">
                    {(contact.name || "C").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">{contact.name || "Unnamed contact"}</p>
                    <p className="truncate text-xs text-slate-500">{contact.phone}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyMessage icon={<Users />} title="No contacts yet" detail="New workspace contacts will appear here." />
          )}
          <Link href="/customer-management" className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Open patient management <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold">Your clinic at a glance</p>
            <p className="mt-1 text-xs text-slate-300">Dashboard figures update from your clinic records.</p>
          </div>
        </div>
        <span className="text-xs font-semibold text-slate-300">ZIVEXO CRM</span>
      </div>
    </div>
  );
}

function MetricCard({
  title, value, note, icon, tone,
}: {
  title: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: "blue" | "amber" | "violet" | "green";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    green: "bg-emerald-50 text-emerald-700",
  };

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-1 hover:border-blue-200 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold tracking-wide text-slate-500">{title}</p>
        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ring-1 ring-inset ring-black/[0.03] ${tones[tone]}`}>
          {icon}
        </div>
      </div>
      <p className="mt-5 text-[27px] font-bold tracking-tight text-slate-950">{value}</p>
      <p className="mt-1.5 text-xs leading-5 text-slate-500">{note}</p>
    </div>
  );
}

function QuickAction({
  href, icon, label,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <Link href={href} className="group flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3.5 py-3.5 transition-all duration-200 hover:border-blue-200 hover:bg-blue-50/70 hover:shadow-sm">
      <span className="flex items-center gap-3 text-sm font-semibold text-slate-700">
        <span className="text-blue-600 [&>svg]:h-4 [&>svg]:w-4">{icon}</span>
        {label}
      </span>
      <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-blue-600" />
    </Link>
  );
}

function EmptyMessage({
  icon, title, detail,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-400 [&>svg]:h-5 [&>svg]:w-5">
        {icon}
      </div>
      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>
      <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">{detail}</p>
    </div>
  );
}
