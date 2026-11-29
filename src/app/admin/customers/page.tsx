import { Users, Search } from "lucide-react";
import { supabaseAdmin } from "@/lib/ai/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  const supabase = supabaseAdmin();

  const { data: customers, error, count } = await supabase
    .from("profiles")
    .select("id, user_id, full_name, email, role, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
            Platform Management
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
            Customers
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Manage registered ZIVEXO CRM users.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
          <Users size={18} className="text-blue-600" />
          <span className="font-semibold text-slate-800">
            {error ? "Unavailable" : (count ?? 0).toLocaleString("en-IN")}
          </span>
          <span className="text-slate-400">Total users</span>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center md:px-6">
          <div>
            <h2 className="font-bold text-slate-900">Registered Users</h2>
            <p className="mt-1 text-xs text-slate-500">
              Showing the latest 50 user profiles.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">
            <Search size={15} />
            Search coming soon
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center text-sm text-amber-700">
            Customer records could not be loaded. Please check database access.
          </div>
        ) : !customers?.length ? (
          <div className="p-12 text-center">
            <Users size={32} className="mx-auto mb-3 text-slate-300" />
            <p className="font-semibold text-slate-700">No customers found</p>
            <p className="mt-1 text-xs text-slate-400">
              Registered CRM users will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-slate-50/80">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Registered</th>
                  <th className="px-6 py-4">User ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((customer) => (
                  <tr key={customer.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-800">
                        {customer.full_name || "Unnamed User"}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {customer.email || "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold capitalize text-blue-700">
                        {customer.role || "User"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {customer.created_at
                        ? new Date(customer.created_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                      {customer.user_id?.slice(0, 8) || "—"}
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
