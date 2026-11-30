import { supabaseAdmin } from "@/lib/ai/admin-client";
import { CustomersClient } from "@/components/admin/customers-client";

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
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          Customer records could not be loaded. Please check database access.
        </div>
      )}

      <CustomersClient
        customers={error ? [] : (customers ?? [])}
        totalCount={error ? 0 : (count ?? 0)}
      />
    </div>
  );
}
