import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const GST_RATES = [0, 5, 12, 18, 28];

async function getClinic() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, clinic: null, response: NextResponse.json({ error: "Please sign in again." }, { status: 401 }) };
  }

  const { data: clinic, error } = await supabase
    .from("clinics")
    .select("id, gst_enabled, gstin, gst_registered_name, gst_state_code, gst_state_name")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !clinic) {
    return { supabase, user, clinic: null, response: NextResponse.json({ error: "Your clinic could not be verified." }, { status: 403 }) };
  }

  return { supabase, user, clinic, response: null };
}

export async function GET() {
  try {
    const ctx = await getClinic();
    if (ctx.response || !ctx.clinic) return ctx.response;

    const { data: services, error } = await ctx.supabase
      .from("clinic_services")
      .select("id, service_name, price, gst_applicable, gst_rate")
      .eq("clinic_id", ctx.clinic.id)
      .order("service_name", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ success: true, clinic: ctx.clinic, services: services ?? [] });
  } catch (error) {
    console.error("GST settings GET error:", error);
    return NextResponse.json({ error: "Could not load GST settings." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const ctx = await getClinic();
    if (ctx.response || !ctx.clinic) return ctx.response;

    const body = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid settings." }, { status: 400 });
    }

    if (body.type === "clinic") {
      const gstEnabled = body.gst_enabled === true;
      const gstin = typeof body.gstin === "string" ? body.gstin.trim().toUpperCase() : "";
      const registeredName = typeof body.gst_registered_name === "string" ? body.gst_registered_name.trim() : "";
      const stateCode = typeof body.gst_state_code === "string" ? body.gst_state_code.trim() : "";
      const stateName = typeof body.gst_state_name === "string" ? body.gst_state_name.trim() : "";

      if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
        return NextResponse.json({ error: "Please enter a valid 15-character GSTIN." }, { status: 400 });
      }
      if (gstEnabled && (!gstin || !registeredName || !/^\d{2}$/.test(stateCode) || !stateName)) {
        return NextResponse.json({ error: "Enter GSTIN, registered business name and clinic state before enabling GST." }, { status: 400 });
      }

      const { error } = await ctx.supabase
        .from("clinics")
        .update({
          gst_enabled: gstEnabled,
          gstin: gstin || null,
          gst_registered_name: registeredName || null,
          gst_state_code: stateCode || null,
          gst_state_name: stateName || null,
        })
        .eq("id", ctx.clinic.id)
        .eq("user_id", ctx.user!.id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (body.type === "service") {
      const serviceId = typeof body.service_id === "string" ? body.service_id : "";
      const applicable = body.gst_applicable === true;
      const rate = Number(body.gst_rate);

      if (!serviceId || !GST_RATES.includes(rate)) {
        return NextResponse.json({ error: "Invalid service GST settings." }, { status: 400 });
      }

      const { error } = await ctx.supabase
        .from("clinic_services")
        .update({ gst_applicable: applicable, gst_rate: applicable ? rate : 0 })
        .eq("id", serviceId)
        .eq("clinic_id", ctx.clinic.id)
        .eq("user_id", ctx.user!.id);

      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown settings operation." }, { status: 400 });
  } catch (error) {
    console.error("GST settings PATCH error:", error);
    return NextResponse.json({ error: "Could not save GST settings." }, { status: 500 });
  }
}
