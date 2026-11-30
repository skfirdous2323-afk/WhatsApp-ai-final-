import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAdmin } from "@/lib/auth/admin-check";

export async function POST(req: NextRequest) {
  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  try {
    const authHeader = req.headers.get("authorization");

    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const {
      data: { user: adminUser },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !adminUser || !isAdmin(adminUser.email)) {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const targetUserId = body?.userId;

    if (
      typeof targetUserId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetUserId)
    ) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    if (targetUserId === adminUser.id) {
      return NextResponse.json({ error: "You cannot delete your own admin account." }, { status: 403 });
    }

    const {
      data: { user: targetUser },
      error: targetError,
    } = await supabaseAdmin.auth.admin.getUserById(targetUserId);

    if (targetError || !targetUser) {
      return NextResponse.json({ error: "Customer account not found." }, { status: 404 });
    }

    if (isAdmin(targetUser.email)) {
      return NextResponse.json({ error: "Admin accounts cannot be deleted from Customers." }, { status: 403 });
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      return NextResponse.json({ error: "Customer profile not found." }, { status: 404 });
    }

    const { data: ownedAccount, error: accountError } = await supabaseAdmin
      .from("accounts")
      .select("id")
      .eq("owner_user_id", targetUserId)
      .limit(1);

    if (accountError) throw accountError;

    if (ownedAccount?.length) {
      return NextResponse.json({
        error: "This user owns a CRM account. Transfer ownership or close the account before deleting this user.",
      }, { status: 409 });
    }

    const protectedChecks = [
      { table: "clinic_payment_submissions", column: "user_id", label: "payment submission records" },
      { table: "billing_payments", column: "user_id", label: "payment history" },
      { table: "account_subscriptions", column: "user_id", label: "subscription history" },
      { table: "clinic_payment_submissions", column: "verified_by", label: "payment verification records" },
    ];

    for (const check of protectedChecks) {
      const { data, error } = await supabaseAdmin
        .from(check.table)
        .select("id")
        .eq(check.column, targetUserId)
        .limit(1);

      if (error) throw error;

      if (data?.length) {
        return NextResponse.json({
          error: `This user has protected ${check.label}. The account cannot be deleted.`,
        }, { status: 409 });
      }
    }

    const { error: deleteError } =
      await supabaseAdmin.auth.admin.deleteUser(targetUserId);

    if (deleteError) {
      console.error("Admin customer deletion failed:", deleteError.message);

      return NextResponse.json({
        error: "Account deletion was blocked by protected database records. No protected billing or ownership records were removed.",
      }, { status: 409 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin customer deletion error:", error);

    return NextResponse.json({
      error: "Could not delete this customer account. Please check the server logs.",
    }, { status: 500 });
  }
}
