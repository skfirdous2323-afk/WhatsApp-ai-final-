import { MessageCircle, Radio } from "lucide-react";
import { supabaseAdmin } from "@/lib/ai/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminWhatsAppPage() {
  const supabase = supabaseAdmin();

  const { data: accounts, error, count } = await supabase
    .from("whatsapp_config")
    .select(
      "id, user_id, phone_number_id, waba_id, status, connected_at, created_at",
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .limit(50);

  const connectedCount =
    accounts?.filter((account) => account.status === "connected").length ?? 0;

  return (
    <div className="space-y-7">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-blue-600">
          Platform Integrations
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">
          WhatsApp Accounts
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Monitor WhatsApp connections across ZIVEXO accounts.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Total Configurations</p>
            <MessageCircle className="text-blue-600" size={21} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {error ? "Unavailable" : (count ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="mt-2 text-xs text-slate-400">WhatsApp account records</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">Connected Accounts</p>
            <Radio className="text-emerald-600" size={21} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {error ? "Unavailable" : connectedCount.toLocaleString("en-IN")}
          </p>
          <p className="mt-2 text-xs text-slate-400">Currently marked as connected</p>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-5 md:px-6">
          <h2 className="font-bold text-slate-900">WhatsApp Connections</h2>
          <p className="mt-1 text-xs text-slate-500">
            Latest 50 configured WhatsApp accounts.
          </p>
        </div>

        {error ? (
          <div className="p-8 text-center text-sm text-amber-700">
            WhatsApp records could not be loaded. Please check database access.
          </div>
        ) : !accounts?.length ? (
          <div className="p-12 text-center">
            <MessageCircle size={32} className="mx-auto mb-3 text-slate-300" />
            <p className="font-semibold text-slate-700">No WhatsApp accounts found</p>
            <p className="mt-1 text-xs text-slate-400">
              Configured accounts will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-slate-50/80">
                <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-4">Phone Number ID</th>
                  <th className="px-6 py-4">WABA ID</th>
                  <th className="px-6 py-4">Connection</th>
                  <th className="px-6 py-4">Connected Since</th>
                  <th className="px-6 py-4">Account ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((account) => (
                  <tr key={account.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4 font-mono text-xs text-slate-700">
                      {account.phone_number_id}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                      {account.waba_id || "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          account.status === "connected"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            account.status === "connected"
                              ? "bg-emerald-500"
                              : "bg-slate-400"
                          }`}
                        />
                        {account.status || "Unknown"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      {account.connected_at
                        ? new Date(account.connected_at).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-500">
                      {account.user_id.slice(0, 8)}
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
