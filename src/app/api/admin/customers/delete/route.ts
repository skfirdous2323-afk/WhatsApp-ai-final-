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
      return NextResponse.json(
        { error: "You cannot deactivate your own admin account." },
        { status: 403 }
      );
    }

    const {
      data: { user: targetUser },
      error: targetError,
    } = await supabaseAdmin.auth.admin.getUserById(targetUserId);

    if (targetError || !targetUser) {
      return NextResponse.json({ error: "Customer account not found." }, { status: 404 });
    }

    if (isAdmin(targetUser.email)) {
      return NextResponse.json(
        { error: "Admin accounts cannot be deactivated from Customers." },
        { status: 403 }
      );
    }

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("user_id, account_id")
      .eq("user_id", targetUserId)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile?.account_id) {
      return NextResponse.json(
        { error: "Customer is not linked to a CRM account." },
        { status: 404 }
      );
    }

    const { data: account, error: accountError } = await supabaseAdmin
      .from("accounts")
      .select("id, owner_user_id, deleted_at")
      .eq("id", profile.account_id)
      .maybeSingle();

    if (accountError) throw accountError;

    if (!account) {
      return NextResponse.json({ error: "CRM account not found." }, { status: 404 });
    }

    if (account.owner_user_id !== targetUserId) {
      return NextResponse.json(
        { error: "Select the CRM account owner to deactivate the entire account." },
        { status: 409 }
      );
    }

    if (account.deleted_at) {
      return NextResponse.json({
        success: true,
        alreadyDeactivated: true,
        message: "This CRM account is already deactivated. Its data remains preserved.",
      });
    }

    const { data: updatedAccount, error: updateError } = await supabaseAdmin
      .from("accounts")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", account.id)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();

    if (updateError) throw updateError;

    if (!updatedAccount) {
      return NextResponse.json({
        success: true,
        alreadyDeactivated: true,
        message: "This CRM account is already deactivated. Its data remains preserved.",
      });
    }

    return NextResponse.json({
      success: true,
      message: "CRM account deactivated. All CRM data and login accounts remain preserved.",
    });
  } catch (error) {
    console.error("Admin customer deactivation error:", error);

    return NextResponse.json({
      error: "Could not deactivate this CRM account. Please check the server logs.",
    }, { status: 500 });
  }
}
