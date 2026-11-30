"use client";

import { useMemo, useState } from "react";
import {
  Users,
  Search,
  ShieldCheck,
  UserRound,
  CalendarDays,
  SlidersHorizontal,
  Mail,
  X,
  Trash2,
  AlertTriangle,
  Loader2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Customer = {
  id: string;
  user_id: string | null;
  full_name: string | null;
  email: string | null;
  role: string | null;
  created_at: string | null;
};

type Props = {
  customers: Customer[];
  totalCount: number;
};

function getInitials(name: string | null) {
  if (!name?.trim()) return "U";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function nameFromEmail(email: string | null) {
  if (!email) return "Unnamed User";

  let local = email.split("@")[0].replace(/\d+$/, "");
  if (!local) return "Unnamed User";

  // Common email username patterns: skfirdous -> Sk Firdous, finaltest -> Final Test.
  if (/^sk[a-z]{3,}$/i.test(local)) {
    local = "sk " + local.slice(2);
  } else if (/^[a-z]+test$/i.test(local) && local.length > 4) {
    local = local.slice(0, -4) + " test";
  } else {
    local = local
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[._-]+/g, " ");
  }

  return local
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ") || "Unnamed User";
}

function getDisplayName(customer: Customer) {
  return customer.full_name?.trim() || nameFromEmail(customer.email);
}

function formatDate(date: string | null) {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CustomersClient({ customers, totalCount }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedRole, setSelectedRole] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteSuccess, setDeleteSuccess] = useState("");

  async function handleDeleteCustomer() {
    if (!deleteTarget?.user_id) return;

    setDeletingUserId(deleteTarget.user_id);
    setDeleteError("");

    try {
      const supabase = createClient();
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error("Admin session পাওয়া যায়নি। আবার login করুন।");
      }

      const response = await fetch("/api/admin/customers/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ userId: deleteTarget.user_id }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "CRM account deactivate করা যায়নি।");
      }

      setDeleteSuccess("CRM account successfully deactivated. All data has been preserved.");
      setDeleteTarget(null);
      router.refresh();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "কিছু সমস্যা হয়েছে।");
    } finally {
      setDeletingUserId(null);
    }
  }

  const roles = useMemo(
    () => Array.from(new Set(customers.map((customer) => customer.role || "user"))).sort(),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesSearch =
        !query ||
        getDisplayName(customer).toLowerCase().includes(query) ||
        (customer.email || "").toLowerCase().includes(query) ||
        (customer.user_id || "").toLowerCase().includes(query) ||
        customer.id.toLowerCase().includes(query);

      const matchesRole =
        selectedRole === "all" ||
        (customer.role || "user").toLowerCase() === selectedRole;

      return matchesSearch && matchesRole;
    });
  }, [customers, search, selectedRole]);

  const hasFilters = search.trim().length > 0 || selectedRole !== "all";

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#101b33] via-[#172b50] to-[#1d4b86] p-6 text-white shadow-lg shadow-blue-950/10 sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-24 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-2 -top-12 h-44 w-44 rounded-full border border-white/10" />
        <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-100">
              <Users size={14} />
              Platform Management
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Customers
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100/80">
              Monitor registered ZIVEXO CRM users and explore their account
              information from one place.
            </p>
          </div>
          <div className="flex w-fit items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
            <div className="rounded-xl bg-white/15 p-2.5">
              <Users size={20} />
            </div>
            <div>
              <p className="text-2xl font-bold">
                {totalCount.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-blue-100/75">Total registered users</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Users size={20} />
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
              All records
            </span>
          </div>
          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {totalCount.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Total registered users
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
              <UserRound size={20} />
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              Latest records
            </span>
          </div>
          <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            {customers.length.toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-sm font-medium text-slate-500">
            Profiles loaded on this page
          </p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Registered users
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Browse the latest {customers.length} customer profiles.
              </p>
            </div>
            <div className="inline-flex w-fit items-center gap-2 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
              <ShieldCheck size={14} />
              Secure admin view
            </div>
          </div>

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name, email or user ID..."
                aria-label="Search customers"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div className="relative md:w-56">
              <SlidersHorizontal
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                value={selectedRole}
                onChange={(event) => setSelectedRole(event.target.value)}
                aria-label="Filter customers by role"
                className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 text-sm font-medium capitalize text-slate-700 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="all">All roles</option>
                {roles.map((role) => (
                  <option key={role} value={role.toLowerCase()}>
                    {role}
                  </option>
                ))}
              </select>
            </div>

            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedRole("all");
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <X size={15} />
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing{" "}
              <strong className="text-slate-800">
                {filteredCustomers.length}
              </strong>{" "}
              of {customers.length} loaded profiles
            </span>
            {hasFilters && (
              <span className="font-medium text-blue-600">Filters applied</span>
            )}
          </div>
        </div>

        {!filteredCustomers.length ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Search size={24} />
            </div>
            <h3 className="font-semibold text-slate-800">
              {customers.length ? "No matching customers" : "No customers yet"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {customers.length
                ? "Try another search term or clear your filters."
                : "Registered CRM users will appear here."}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setSelectedRole("all");
                }}
                className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                Clear all filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left">
                <thead className="bg-slate-50/80">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="px-6 py-4">Customer</th>
                    <th className="px-6 py-4">Email address</th>
                    <th className="px-6 py-4">Account role</th>
                    <th className="px-6 py-4">Registered date</th>
                    <th className="px-6 py-4">User ID</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((customer) => (
                    <tr
                      key={customer.id}
                      className="transition-colors hover:bg-blue-50/30"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 text-xs font-bold text-blue-700">
                            {getInitials(getDisplayName(customer))}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {getDisplayName(customer)}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-400">
                              CRM account
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <Mail size={14} className="shrink-0 text-slate-400" />
                          <span className="truncate">
                            {customer.email || "—"}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-blue-700">
                          {customer.role || "User"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                          <CalendarDays size={14} className="text-slate-400" />
                          {formatDate(customer.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-slate-500">
                        {customer.user_id?.slice(0, 8) || "—"}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          disabled={!customer.user_id}
                          onClick={() => {
                            setDeleteError("");
                            setDeleteTarget(customer);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Trash2 size={14} />
                          Deactivate account
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {filteredCustomers.map((customer) => (
                <article key={customer.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 text-xs font-bold text-blue-700">
                      {getInitials(getDisplayName(customer))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-slate-900">
                          {getDisplayName(customer)}
                        </h3>
                        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-blue-700">
                          {customer.role || "User"}
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 break-all text-xs text-slate-500">
                        <Mail size={13} className="shrink-0" />
                        {customer.email || "No email available"}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} />
                          {formatDate(customer.created_at)}
                        </span>
                        <span className="font-mono">
                          ID: {customer.user_id?.slice(0, 8) || "—"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={!customer.user_id}
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(customer);
                        }}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-40"
                      >
                        <Trash2 size={13} />
                        Deactivate account
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-xs text-slate-500">
          Showing the latest {customers.length} profiles. Total registered
          users: {totalCount.toLocaleString("en-IN")}.
        </div>
      </section>

      {deleteSuccess && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {deleteSuccess}
          <button type="button" onClick={() => setDeleteSuccess("")} className="ml-3 font-bold">×</button>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-customer-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <AlertTriangle size={24} />
            </div>
            <h2 id="delete-customer-title" className="text-lg font-bold text-slate-900">Deactivate customer account?</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              You are about to deactivate the CRM account owned by <strong>{getDisplayName(deleteTarget)}</strong>
              {deleteTarget.email ? <> ({deleteTarget.email})</> : ""}. The owner and all team members will lose access to this CRM account.
            </p>
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              All CRM data—including contacts, conversations, appointments and billing history—will remain safely stored. Owner and team members’ login accounts will not be deleted.
            </p>
            {deleteError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deletingUserId !== null}
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUserId !== null}
                onClick={handleDeleteCustomer}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deletingUserId ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                {deletingUserId ? "Deactivating..." : "Deactivate account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
