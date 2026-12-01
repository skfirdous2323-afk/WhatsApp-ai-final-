import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type InvoiceItemInput = {
  service_id?: string | null;
  name?: string;
  quantity?: number;
  unit_price?: number;
};

const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }

    const { data: clinic, error: clinicError } = await supabase
      .from("clinics")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clinicError || !clinic?.id) {
      return NextResponse.json({ error: "Your clinic could not be verified." }, { status: 403 });
    }

    const invoiceRows: Record<string, unknown>[] = [];
    let invoiceError: string | null = null;

    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase
        .from("clinic_invoices")
        .select("*")
        .eq("clinic_id", clinic.id)
        .order("created_at", { ascending: false })
        .range(offset, offset + 499);

      if (error) {
        invoiceError = error.message;
        break;
      }

      const batch = data ?? [];
      invoiceRows.push(...batch);

      if (batch.length < 500) break;
    }

    const [patientResult, doctorResult, serviceResult] = await Promise.all([
      supabase
        .from("contacts")
        .select("id, name, phone")
        .eq("user_id", user.id)
        .order("name", { ascending: true })
        .limit(500),
      supabase
        .from("clinic_doctors")
        .select("*")
        .eq("clinic_id", clinic.id)
        .limit(200),
      supabase
        .from("clinic_services")
        .select("id, service_name, description, price, duration_minutes")
        .eq("clinic_id", clinic.id)
        .eq("is_active", true)
        .order("service_name", { ascending: true }),
    ]);

    const failed = [
      invoiceError,
      patientResult.error,
      doctorResult.error,
      serviceResult.error,
    ].some(Boolean);

    if (failed) {
      console.error("Clinic invoice data load failed:", {
        invoices: invoiceError,
        patients: patientResult.error,
        doctors: doctorResult.error,
        services: serviceResult.error,
      });
      return NextResponse.json({ error: "Could not load billing data." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      invoices: invoiceRows,
      patients: patientResult.data ?? [],
      doctors: doctorResult.data ?? [],
      services: serviceResult.data ?? [],
    });
  } catch (error) {
    console.error("Clinic invoices GET error:", error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
    }

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 50
    ) {
      return NextResponse.json({ error: "Please add at least one invoice item." }, { status: 400 });
    }

    const { data: clinic, error: clinicError } = await supabase
      .from("clinics")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (clinicError || !clinic?.id) {
      return NextResponse.json({ error: "Your clinic could not be verified." }, { status: 403 });
    }

    let patientName = typeof body.patient_name === "string" ? body.patient_name.trim() : "";
    let patientPhone = typeof body.patient_phone === "string" ? body.patient_phone.trim() : "";
    const patientId = typeof body.patient_id === "string" ? body.patient_id : null;

    if (patientId) {
      const { data: patient, error: patientError } = await supabase
        .from("contacts")
        .select("id, name, phone")
        .eq("id", patientId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (patientError || !patient) {
        return NextResponse.json({ error: "Selected patient could not be verified." }, { status: 400 });
      }

      patientName = patient.name?.trim() || patientName;
      patientPhone = patient.phone?.trim() || patientPhone;
    }

    if (!patientName || patientName.length > 150 || patientPhone.length > 30) {
      return NextResponse.json({ error: "Please enter valid patient details." }, { status: 400 });
    }

    const doctorId = typeof body.doctor_id === "string" ? body.doctor_id : null;
    let doctorName = typeof body.doctor_name === "string" ? body.doctor_name.trim() : null;

    if (doctorId) {
      const { data: doctor, error: doctorError } = await supabase
        .from("clinic_doctors")
        .select("id, doctor_name")
        .eq("id", doctorId)
        .eq("clinic_id", clinic.id)
        .maybeSingle();

      if (doctorError || !doctor) {
        return NextResponse.json({ error: "Selected doctor could not be verified." }, { status: 400 });
      }

      doctorName = doctor.doctor_name;
    }

    const items: Array<{
      service_id: string | null;
      name: string;
      quantity: number;
      unit_price: number;
      total: number;
    }> = [];

    for (const rawItem of body.items as InvoiceItemInput[]) {
      if (!rawItem || typeof rawItem !== "object") {
        return NextResponse.json({ error: "Invalid invoice item." }, { status: 400 });
      }

      const quantity = Number(rawItem.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000) {
        return NextResponse.json({ error: "Invalid item quantity." }, { status: 400 });
      }

      let name = typeof rawItem.name === "string" ? rawItem.name.trim() : "";
      let unitPrice = Number(rawItem.unit_price);
      let serviceId: string | null = null;

      if (rawItem.service_id) {
        if (typeof rawItem.service_id !== "string") {
          return NextResponse.json({ error: "Invalid service selection." }, { status: 400 });
        }

        const { data: service, error: serviceError } = await supabase
          .from("clinic_services")
          .select("id, service_name, price")
          .eq("id", rawItem.service_id)
          .eq("clinic_id", clinic.id)
          .eq("is_active", true)
          .maybeSingle();

        if (serviceError || !service) {
          return NextResponse.json({ error: "Selected service could not be verified." }, { status: 400 });
        }

        name = service.service_name;
        unitPrice = Number(service.price);
        serviceId = service.id;
      }

      if (
        !name ||
        name.length > 150 ||
        !Number.isFinite(unitPrice) ||
        unitPrice < 0 ||
        unitPrice > 100000000
      ) {
        return NextResponse.json({ error: "Invalid item name or price." }, { status: 400 });
      }

      items.push({
        service_id: serviceId,
        name,
        quantity,
        unit_price: money(unitPrice),
        total: money(quantity * unitPrice),
      });
    }

    const subtotal = money(items.reduce((sum, item) => sum + item.total, 0));
    const discount = money(Number(body.discount ?? 0));
    const amountPaid = money(Number(body.amount_paid ?? 0));

    if (
      !Number.isFinite(discount) ||
      !Number.isFinite(amountPaid) ||
      discount < 0 ||
      discount > subtotal ||
      amountPaid < 0 ||
      amountPaid > subtotal - discount
    ) {
      return NextResponse.json({ error: "Invalid discount or paid amount." }, { status: 400 });
    }

    const total = money(subtotal - discount);
    if (total <= 0) {
      return NextResponse.json({ error: "Invoice total must be greater than zero." }, { status: 400 });
    }

    const amountDue = money(total - amountPaid);
    const paymentStatus = amountDue === 0 ? "paid" : amountPaid > 0 ? "partial" : "due";

    const paymentMethod =
      typeof body.payment_method === "string" && body.payment_method.trim()
        ? body.payment_method.trim().slice(0, 50)
        : null;

    const notes =
      typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) || null : null;

    const suppliedInvoiceDate = body.invoice_date;
    let invoiceDate = new Date().toISOString().slice(0, 10);

    if (suppliedInvoiceDate !== undefined && suppliedInvoiceDate !== null && suppliedInvoiceDate !== "") {
      if (
        typeof suppliedInvoiceDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(suppliedInvoiceDate)
      ) {
        return NextResponse.json({ error: "Please enter a valid invoice date." }, { status: 400 });
      }

      const [year, month, day] = suppliedInvoiceDate.split("-").map(Number);
      const parsedDate = new Date(Date.UTC(year, month - 1, day));

      if (
        parsedDate.getUTCFullYear() !== year ||
        parsedDate.getUTCMonth() !== month - 1 ||
        parsedDate.getUTCDate() !== day
      ) {
        return NextResponse.json({ error: "Please enter a valid invoice date." }, { status: 400 });
      }

      invoiceDate = suppliedInvoiceDate;
    }

    const { data: invoice, error: insertError } = await supabase
      .from("clinic_invoices")
      .insert({
        clinic_id: clinic.id,
        user_id: user.id,
        invoice_number: 0,
        patient_id: patientId,
        patient_name: patientName,
        patient_phone: patientPhone || null,
        doctor_id: doctorId,
        doctor_name: doctorName,
        invoice_date: invoiceDate,
        items,
        subtotal,
        discount,
        total,
        amount_paid: amountPaid,
        amount_due: amountDue,
        payment_status: paymentStatus,
        payment_method: paymentMethod,
        notes,
      })
      .select("*")
      .single();

    if (insertError || !invoice) {
      console.error("Clinic invoice insert failed:", insertError);
      return NextResponse.json({ error: "Could not create invoice. Please try again." }, { status: 500 });
    }

    return NextResponse.json({ success: true, invoice }, { status: 201 });
  } catch (error) {
    console.error("Clinic invoices POST error:", error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
