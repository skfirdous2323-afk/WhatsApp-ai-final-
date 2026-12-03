"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReceiptText,
  Plus,
  Search,
  RefreshCw,
  Loader2,
  Wallet,
  IndianRupee,
  FileText,
  Clock3,
  CheckCircle2,
  AlertCircle,
  X,
  Printer,
  MessageCircle,
  Eye,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";

type InvoiceItem = {
  service_id: string | null;
  name: string;
  quantity: number;
  unit_price: number;
  total: number;
  gst_applicable?: boolean;
  gst_rate?: number;
  taxable_amount?: number;
  tax_amount?: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
};

type Invoice = {
  id: string;
  appointment_id: string | null;
  invoice_status: "draft" | "active" | "void";
  invoice_number: number;
  patient_name: string;
  patient_phone: string | null;
  doctor_name: string | null;
  invoice_date: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  total: number;
  amount_paid: number;
  amount_due: number;
  payment_status: "paid" | "partial" | "due";
  payment_method: string | null;
  notes: string | null;
  taxable_subtotal?: number | null;
  total_tax?: number | null;
  cgst_amount?: number | null;
  sgst_amount?: number | null;
  igst_amount?: number | null;
  seller_gstin?: string | null;
  seller_registered_name?: string | null;
  seller_state_code?: string | null;
  place_of_supply_state_code?: string | null;
  gst_treatment?: string | null;
};

type ClinicBranding = {
  clinic_name: string | null;
  clinic_logo: string | null;
  logo_url: string | null;
  gst_enabled: boolean | null;
  gstin: string | null;
  gst_registered_name: string | null;
  gst_state_code: string | null;
  gst_state_name: string | null;
};

type Patient = { id: string; name: string | null; phone: string | null };
type Doctor = { id: string; doctor_name: string };
type Service = {
  id: string;
  service_name: string;
  price: number;
  gst_applicable?: boolean;
  gst_rate?: number;
};

type FormItem = {
  service_id: string;
  name: string;
  quantity: number;
  unit_price: number;
};

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const invoiceLabel = (number: number) =>
  `INV-${String(number).padStart(4, "0")}`;

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100";

const GST_STATES = [
  ["01", "Jammu and Kashmir"], ["02", "Himachal Pradesh"], ["03", "Punjab"],
  ["04", "Chandigarh"], ["05", "Uttarakhand"], ["06", "Haryana"],
  ["07", "Delhi"], ["08", "Rajasthan"], ["09", "Uttar Pradesh"],
  ["10", "Bihar"], ["11", "Sikkim"], ["12", "Arunachal Pradesh"],
  ["13", "Nagaland"], ["14", "Manipur"], ["15", "Mizoram"],
  ["16", "Tripura"], ["17", "Meghalaya"], ["18", "Assam"],
  ["19", "West Bengal"], ["20", "Jharkhand"], ["21", "Odisha"],
  ["22", "Chhattisgarh"], ["23", "Madhya Pradesh"], ["24", "Gujarat"],
  ["26", "Dadra and Nagar Haveli and Daman and Diu"], ["27", "Maharashtra"],
  ["28", "Andhra Pradesh (Old)"], ["29", "Karnataka"], ["30", "Goa"],
  ["31", "Lakshadweep"], ["32", "Kerala"], ["33", "Tamil Nadu"],
  ["34", "Puducherry"], ["35", "Andaman and Nicobar Islands"],
  ["36", "Telangana"], ["37", "Andhra Pradesh"], ["38", "Ladakh"],
] as const;


function statusStyle(status: string) {
  if (status === "draft") return "bg-violet-50 text-violet-700";
  if (status === "void") return "bg-slate-100 text-slate-600";
  if (status === "paid") return "bg-emerald-50 text-emerald-700";
  if (status === "partial") return "bg-blue-50 text-blue-700";
  return "bg-amber-50 text-amber-700";
}

export default function BillingPage() {
  const { defaultCurrency: authCurrency } = useAuth();
  const currency = authCurrency === "USD" || !authCurrency ? "INR" : authCurrency;

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clinic, setClinic] = useState<ClinicBranding | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingGstSettings, setSavingGstSettings] = useState(false);
  const [savingServiceGst, setSavingServiceGst] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [printAfterOpen, setPrintAfterOpen] = useState(false);

  useEffect(() => {
    if (!printAfterOpen || !selectedInvoice) return;

    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        window.print();
        setPrintAfterOpen(false);
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);
      if (secondFrame) window.cancelAnimationFrame(secondFrame);
    };
  }, [printAfterOpen, selectedInvoice]);

  const [patientId, setPatientId] = useState("");
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [discount, setDiscount] = useState("0");
  const [discountEnabled, setDiscountEnabled] = useState(false);
  const [discountType, setDiscountType] = useState<"fixed" | "percentage">("fixed");
  const [applyGst, setApplyGst] = useState(false);
  const [finalizingDraft, setFinalizingDraft] = useState(false);
  const [amountPaid, setAmountPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<FormItem[]>([
    { service_id: "", name: "", quantity: 1, unit_price: 0 },
  ]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/clinic-invoices", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load billing data.");

      setInvoices(data.invoices || []);
      setClinic(data.clinic || null);
      setApplyGst(data.clinic?.gst_enabled === true);
      setPatients(data.patients || []);
      setDoctors(data.doctors || []);
      setServices(data.services || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoices.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subtotal = items.reduce(
    (sum, item) => sum + Math.max(0, item.quantity) * Math.max(0, item.unit_price),
    0
  );
  const discountInput = discountEnabled ? Number(discount) : 0;
  const safeDiscount = Math.min(
    subtotal,
    Math.max(0, discountType === "percentage" ? subtotal * discountInput / 100 : discountInput)
  );
  const total = Math.max(0, subtotal - safeDiscount);
  const paid = Math.min(total, Math.max(0, Number(amountPaid) || 0));
  const due = Math.max(0, total - paid);

  // Preview follows the API's GST-inclusive, proportional-discount calculation.
  let remainingPreviewDiscount = safeDiscount;
  let previewTax = 0;
  let previewTaxable = 0;
  items.forEach((item, index) => {
    const gross = Math.round(Math.max(0, item.quantity) * Math.max(0, item.unit_price) * 100) / 100;
    const allocated = index === items.length - 1
      ? remainingPreviewDiscount
      : subtotal > 0 ? Math.round(safeDiscount * gross / subtotal * 100) / 100 : 0;
    remainingPreviewDiscount = Math.round((remainingPreviewDiscount - allocated) * 100) / 100;
    const service = services.find((entry) => entry.id === item.service_id);
    const taxable = applyGst && clinic?.gst_enabled === true &&
      service?.gst_applicable === true && Number(service.gst_rate) > 0;
    const discountedGross = Math.max(0, gross - allocated);
    const base = taxable
      ? Math.round(discountedGross / (1 + Number(service?.gst_rate) / 100) * 100) / 100
      : discountedGross;
    if (taxable) previewTaxable += base;
    if (taxable) previewTax += Math.round((discountedGross - base) * 100) / 100;
  });
  previewTax = Math.round(previewTax * 100) / 100;
  previewTaxable = Math.round(previewTaxable * 100) / 100;

  const stats = useMemo(() => {
    const activeInvoices = invoices.filter((row) => row.invoice_status === "active");
    return {
      bills: activeInvoices.length,
      billed: activeInvoices.reduce((sum, row) => sum + Number(row.total || 0), 0),
      received: activeInvoices.reduce((sum, row) => sum + Number(row.amount_paid || 0), 0),
      due: activeInvoices.reduce((sum, row) => sum + Number(row.amount_due || 0), 0),
    };
  }, [invoices]);

  const filteredInvoices = invoices.filter((invoice) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      invoice.patient_name.toLowerCase().includes(query) ||
      invoiceLabel(invoice.invoice_number).toLowerCase().includes(query) ||
      (invoice.patient_phone || "").includes(query);
    return matchesSearch &&
      (statusFilter === "all" ||
        (statusFilter === "draft" ? invoice.invoice_status === "draft" :
          statusFilter === "void" ? invoice.invoice_status === "void" :
          invoice.invoice_status === "active" && invoice.payment_status === statusFilter));
  });

  function resetForm() {
    setPatientId("");
    setPatientName("");
    setPatientPhone("");
    setDoctorId("");
    setInvoiceDate(today());
    setDiscount("0");
    setDiscountEnabled(false);
    setDiscountType("fixed");
    setApplyGst(clinic?.gst_enabled === true);
    setAmountPaid("0");
    setPaymentMethod("cash");
    setNotes("");
    setItems([{ service_id: "", name: "", quantity: 1, unit_price: 0 }]);
  }

  async function saveGstSettings() {
    if (!clinic) return;
    setSavingGstSettings(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/clinic-gst-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "clinic",
          gst_enabled: clinic.gst_enabled === true,
          gstin: clinic.gstin ?? "",
          gst_registered_name: clinic.gst_registered_name ?? "",
          gst_state_code: clinic.gst_state_code ?? "",
          gst_state_name: clinic.gst_state_name ?? "",
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save GST settings.");
      setSuccess("Billing and GST settings saved successfully.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save GST settings.");
    } finally {
      setSavingGstSettings(false);
    }
  }

  async function saveServiceGst(service: Service) {
    setSavingServiceGst(service.id);
    setError("");
    setSuccess("");
    try {
      const response = await fetch("/api/clinic-gst-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "service",
          service_id: service.id,
          gst_applicable: service.gst_applicable === true,
          gst_rate: Number(service.gst_rate) || 0,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save service GST settings.");
      setSuccess(`${service.service_name} GST settings saved.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save service GST settings.");
    } finally {
      setSavingServiceGst(null);
    }
  }

  function updateItem(index: number, changes: Partial<FormItem>) {
    setItems((current) =>
      current.map((item, i) => i === index ? { ...item, ...changes } : item)
    );
  }

  async function createInvoice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!patientName.trim()) {
      setError("Please enter the patient name.");
      return;
    }
    if (!items.length || items.some((item) => !item.name.trim() || item.quantity <= 0 || item.unit_price < 0)) {
      setError("Please check all invoice items.");
      return;
    }
    if (discountEnabled && (!Number.isFinite(discountInput) || discountInput < 0 ||
      (discountType === "percentage" ? discountInput > 100 : discountInput > subtotal))) {
      setError("Please enter a valid discount.");
      return;
    }
    if (total <= 0) {
      setError("Invoice total must be greater than zero.");
      return;
    }

    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = submitter?.value === "draft" ? "draft" : "active";

    setSaving(true);
    try {
      const response = await fetch("/api/clinic-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: patientId || null,
          patient_name: patientName.trim(),
          patient_phone: patientPhone.trim(),
          doctor_id: doctorId || null,
          invoice_date: invoiceDate,
          items: items.map((item) => ({
            service_id: item.service_id || null,
            name: item.name,
            quantity: item.quantity,
            unit_price: item.unit_price,
          })),
          action,
          discount_type: discountType,
          discount_value: discountEnabled ? discountInput : 0,
          discount: safeDiscount,
          apply_gst: applyGst,
          amount_paid: action === "draft" ? 0 : paid,
          payment_method: action === "draft" ? null : paymentMethod,
          notes,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Invoice could not be created.");

      setSuccess(action === "draft"
        ? `Draft ${invoiceLabel(data.invoice.invoice_number)} saved successfully.`
        : `Invoice ${invoiceLabel(data.invoice.invoice_number)} created successfully.`);
      setShowForm(false);
      resetForm();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create invoice.");
    } finally {
      setSaving(false);
    }
  }

  function printInvoice(invoice: Invoice) {
    if (invoice.invoice_status !== "active") return;
    setSelectedInvoice(invoice);
    setPrintAfterOpen(true);
  }

  function shareWhatsApp(invoice: Invoice) {
    if (invoice.invoice_status !== "active") return;
    if (!invoice.patient_phone) {
      setError("This patient has no phone number saved.");
      return;
    }
    const phone = invoice.patient_phone.replace(/\D/g, "");
    const message = [
      `Invoice: ${invoiceLabel(invoice.invoice_number)}`,
      `Patient: ${invoice.patient_name}`,
      `Total: ${formatCurrency(invoice.total, currency)}`,
      `Paid: ${formatCurrency(invoice.amount_paid, currency)}`,
      `Due: ${formatCurrency(invoice.amount_due, currency)}`,
    ].join("\n");
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank");
  }

  async function finalizeDraft(invoice: Invoice) {
    if (invoice.invoice_status !== "draft") return;
    setFinalizingDraft(true);
    setError("");
    try {
      const response = await fetch("/api/clinic-invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoice_id: invoice.id, amount_paid: 0 }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not finalize this draft.");
      setSelectedInvoice(data.invoice);
      setSuccess(`Invoice ${invoiceLabel(data.invoice.invoice_number)} is now active.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finalize this draft.");
    } finally {
      setFinalizingDraft(false);
    }
  }

  const statCards = [
    { label: "Total Bills", value: stats.bills.toLocaleString("en-IN"), icon: <FileText size={21} />, color: "bg-blue-50 text-blue-700" },
    { label: "Total Billed", value: formatCurrency(stats.billed, currency), icon: <ReceiptText size={21} />, color: "bg-violet-50 text-violet-700" },
    { label: "Amount Received", value: formatCurrency(stats.received, currency), icon: <Wallet size={21} />, color: "bg-emerald-50 text-emerald-700" },
    { label: "Outstanding Due", value: formatCurrency(stats.due, currency), icon: <Clock3 size={21} />, color: "bg-amber-50 text-amber-700" },
  ];

  return (
    <div className="min-h-screen space-y-6 bg-slate-50/70 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-700">
            <ReceiptText size={17} /> Clinic Billing
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Bill Your Customer
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create invoices and manage patient payments in one place.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            onClick={() => { setError(""); setSuccess(""); setShowForm(true); }}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            <Plus size={17} /> Create New Bill
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" /> {error}
          <button onClick={() => setError("")} className="ml-auto"><X size={16} /></button>
        </div>
      )}
      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 size={18} /> {success}
          <button onClick={() => setSuccess("")} className="ml-auto"><X size={16} /></button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-500">{card.label}</p>
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>{card.icon}</span>
            </div>
            <p className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Invoices</h2>
            <p className="mt-1 text-xs text-slate-500">View and manage your clinic invoices.</p>
          </div>
          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
            {filteredInvoices.length} invoices
          </span>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2">
          <label className="relative">
            <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, patient or phone..." className={`${inputClass} pl-10`} />
          </label>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={inputClass}>
            <option value="all">All invoice statuses</option>
            <option value="draft">Draft</option>
            <option value="void">Void</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="due">Due</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Bill No.</th>
                <th className="px-5 py-3.5 font-semibold">Patient</th>
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 text-right font-semibold">Total</th>
                <th className="px-5 py-3.5 text-right font-semibold">Paid</th>
                <th className="px-5 py-3.5 text-right font-semibold">Due</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-5 py-14 text-center text-slate-500"><Loader2 className="mx-auto mb-2 animate-spin" />Loading invoices...</td></tr>
              ) : filteredInvoices.length === 0 ? (
                <tr><td colSpan={8} className="px-5 py-14 text-center">
                  <ReceiptText size={32} className="mx-auto mb-3 text-slate-300" />
                  <p className="font-semibold text-slate-700">No invoices found</p>
                  <p className="mt-1 text-xs text-slate-500">Create your first bill to get started.</p>
                </td></tr>
              ) : filteredInvoices.map((invoice) => (
                <tr key={invoice.id} className="transition hover:bg-slate-50/80">
                  <td className="px-5 py-4 font-bold text-blue-700">{invoiceLabel(invoice.invoice_number)}</td>
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-800">{invoice.patient_name}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{invoice.patient_phone || "No phone"}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-600">{new Date(`${invoice.invoice_date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>
                  <td className="px-5 py-4 text-right font-semibold text-slate-800">{formatCurrency(invoice.total, currency)}</td>
                  <td className="px-5 py-4 text-right font-semibold text-emerald-700">{formatCurrency(invoice.amount_paid, currency)}</td>
                  <td className="px-5 py-4 text-right font-semibold text-amber-700">{formatCurrency(invoice.amount_due, currency)}</td>
                  <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusStyle(invoice.invoice_status === "draft" ? "draft" : invoice.invoice_status === "void" ? "void" : invoice.payment_status)}`}>{invoice.invoice_status === "draft" ? "Draft" : invoice.invoice_status === "void" ? "Void" : invoice.payment_status}</span></td>
                  <td className="px-5 py-4">
                    <div className="flex justify-end gap-1">
                      <button title="View invoice" onClick={() => setSelectedInvoice(invoice)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Eye size={17} /></button>
                      <button title="Print invoice" disabled={invoice.invoice_status !== "active"} onClick={() => printInvoice(invoice)} className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-30"><Printer size={17} /></button>
                      <button title="Share on WhatsApp" disabled={invoice.invoice_status !== "active"} onClick={() => shareWhatsApp(invoice)} className="rounded-lg p-2 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 disabled:cursor-not-allowed disabled:opacity-30"><MessageCircle size={17} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-3 sm:p-6">
          <div className="mx-auto my-4 max-w-4xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div><h2 className="text-xl font-bold text-slate-900">Create New Invoice</h2><p className="mt-1 text-sm text-slate-500">Add patient details and bill items.</p></div>
              <button onClick={() => setShowForm(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X /></button>
            </div>
            <form onSubmit={createInvoice} className="space-y-5 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-semibold text-slate-700">Select patient
                  <select className={`${inputClass} mt-1.5`} value={patientId} onChange={(e) => {
                    const patient = patients.find((p) => p.id === e.target.value);
                    setPatientId(e.target.value);
                    if (patient) { setPatientName(patient.name || ""); setPatientPhone(patient.phone || ""); }
                  }}>
                    <option value="">New / enter manually</option>
                    {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name || "Unnamed patient"} {patient.phone ? `· ${patient.phone}` : ""}</option>)}
                  </select>
                </label>
                <label className="text-sm font-semibold text-slate-700">Invoice date
                  <input type="date" required value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} className={`${inputClass} mt-1.5`} />
                </label>
                <label className="text-sm font-semibold text-slate-700">Patient name
                  <input required maxLength={150} value={patientName} onChange={(e) => { setPatientName(e.target.value); setPatientId(""); }} className={`${inputClass} mt-1.5`} placeholder="Enter patient name" />
                </label>
                <label className="text-sm font-semibold text-slate-700">Phone number
                  <input value={patientPhone} onChange={(e) => setPatientPhone(e.target.value)} className={`${inputClass} mt-1.5`} placeholder="Patient phone number" />
                </label>
                <label className="text-sm font-semibold text-slate-700 sm:col-span-2">Doctor (optional)
                  <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={`${inputClass} mt-1.5`}>
                    <option value="">No doctor selected</option>
                    {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.doctor_name}</option>)}
                  </select>
                </label>
              </div>

              <div className="rounded-xl border border-slate-200">
                <div className="flex items-center justify-between border-b border-slate-100 p-4"><h3 className="font-bold text-slate-800">Bill items</h3><button type="button" onClick={() => setItems((current) => [...current, { service_id: "", name: "", quantity: 1, unit_price: 0 }])} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700"><Plus size={16} /> Add item</button></div>
                <div className="space-y-3 p-4">
                  {items.map((item, index) => (
                    <div key={index} className="grid gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-12">
                      <label className="text-xs font-semibold text-slate-500 sm:col-span-4">Service / Item
                        <select value={item.service_id} onChange={(e) => {
                          const service = services.find((s) => s.id === e.target.value);
                          updateItem(index, service ? { service_id: service.id, name: service.service_name, unit_price: Number(service.price) || 0 } : { service_id: "", name: "", unit_price: 0 });
                        }} className={`${inputClass} mt-1`}>
                          <option value="">Custom item</option>
                          {services.map((service) => <option key={service.id} value={service.id}>{service.service_name}</option>)}
                        </select>
                        <input required value={item.name} onChange={(e) => updateItem(index, { name: e.target.value, service_id: "" })} placeholder="Medicine, test, consultation..." className={`${inputClass} mt-2`} />
                      </label>
                      <label className="text-xs font-semibold text-slate-500 sm:col-span-2">Quantity
                        <input required type="number" min="0.01" step="0.01" value={item.quantity} onChange={(e) => updateItem(index, { quantity: Number(e.target.value) })} className={`${inputClass} mt-1`} />
                      </label>
                      <label className="text-xs font-semibold text-slate-500 sm:col-span-2">Unit price
                        <input required type="number" min="0" step="0.01" value={item.unit_price} onChange={(e) => updateItem(index, { unit_price: Number(e.target.value) })} className={`${inputClass} mt-1`} />
                      </label>
                      <div className="sm:col-span-3"><p className="text-xs font-semibold text-slate-500">Amount</p><p className="mt-3 font-bold text-slate-800">{formatCurrency(item.quantity * item.unit_price, currency)}</p></div>
                      <div className="flex items-end justify-end sm:col-span-1"><button type="button" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((_, i) => i !== index))} className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-30"><X size={17} /></button></div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-4">
                  {clinic && (
                    <div className="space-y-4">
                      <div className="rounded-xl border border-slate-200 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-bold text-slate-800">GST registration</h3>
                            <p className="mt-1 text-xs text-slate-500">These details are shared with your main Billing &amp; GST settings.</p>
                          </div>
                          <button type="button" aria-label="Enable GST on invoices" aria-pressed={clinic.gst_enabled === true}
                            onClick={() => {
                              const enabled = clinic.gst_enabled !== true;
                              setClinic((current) => current ? { ...current, gst_enabled: enabled } : current);
                              setApplyGst(enabled);
                            }}
                            className={`relative h-7 w-12 shrink-0 rounded-full transition ${clinic.gst_enabled === true ? "bg-blue-600" : "bg-slate-300"}`}>
                            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${clinic.gst_enabled === true ? "left-6" : "left-1"}`} />
                          </button>
                        </div>
                        <div className="mt-4 grid gap-3">
                          <label className="text-xs font-semibold text-slate-600">GSTIN
                            <input maxLength={15} value={clinic.gstin ?? ""}
                              onChange={(e) => setClinic((current) => current ? { ...current, gstin: e.target.value.toUpperCase() } : current)}
                              placeholder="15-character GSTIN" className={`${inputClass} mt-1`} />
                          </label>
                          <label className="text-xs font-semibold text-slate-600">Registered business name
                            <input value={clinic.gst_registered_name ?? ""}
                              onChange={(e) => setClinic((current) => current ? { ...current, gst_registered_name: e.target.value } : current)}
                              placeholder="Legal registered name" className={`${inputClass} mt-1`} />
                          </label>
                          <label className="text-xs font-semibold text-slate-600">Clinic registration state
                            <select value={clinic.gst_state_code ?? ""} onChange={(e) => {
                              const state = GST_STATES.find((item) => item[0] === e.target.value);
                              setClinic((current) => current ? {
                                ...current,
                                gst_state_code: state?.[0] ?? "",
                                gst_state_name: state?.[1] ?? "",
                              } : current);
                            }} className={`${inputClass} mt-1`}>
                              <option value="">Select state</option>
                              {GST_STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                            </select>
                          </label>
                          <button type="button" onClick={() => void saveGstSettings()} disabled={savingGstSettings}
                            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                            {savingGstSettings ? <Loader2 size={16} className="animate-spin" /> : <ReceiptText size={16} />}
                            Save GST settings
                          </button>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 p-4">
                        <h3 className="text-sm font-bold text-slate-800">Service-wise GST</h3>
                        <p className="mt-1 text-xs text-slate-500">Choose which clinic services are taxable. Changes also apply in Settings.</p>
                        <div className="mt-3 space-y-3">
                          {services.length === 0 ? (
                            <p className="text-xs text-slate-500">No clinic services found.</p>
                          ) : services.map((service) => (
                            <div key={service.id} className="space-y-2 rounded-lg border border-slate-100 p-3">
                              <div>
                                <p className="text-sm font-semibold text-slate-700">{service.service_name}</p>
                                <p className="text-xs text-slate-500">{formatCurrency(Number(service.price) || 0, currency)}</p>
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <label className="flex items-center gap-2 text-sm text-slate-700">
                                  <input type="checkbox" checked={service.gst_applicable === true}
                                    onChange={(e) => setServices((all) => all.map((item) => item.id === service.id ? { ...item, gst_applicable: e.target.checked } : item))}
                                    className="h-4 w-4 rounded border-slate-300" />
                                  Taxable
                                </label>
                                <select aria-label={`GST rate for ${service.service_name}`} value={service.gst_rate ?? 0}
                                  disabled={!service.gst_applicable}
                                  onChange={(e) => setServices((all) => all.map((item) => item.id === service.id ? { ...item, gst_rate: Number(e.target.value) } : item))}
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-50">
                                  {[0, 5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
                                </select>
                                <button type="button" onClick={() => void saveServiceGst(service)}
                                  disabled={savingServiceGst === service.id}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                                  {savingServiceGst === service.id ? <Loader2 size={14} className="animate-spin" /> : null}
                                  Save
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-bold text-slate-800">Apply GST to this invoice</p>
                            <p className="mt-1 text-xs text-slate-500">GST is included in service prices; enabling it does not increase the total.</p>
                          </div>
                          <button type="button" aria-pressed={applyGst}
                            disabled={clinic.gst_enabled !== true}
                            onClick={() => setApplyGst((value) => !value)}
                            className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${applyGst ? "bg-blue-600" : "bg-slate-300"}`}>
                            <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${applyGst ? "left-6" : "left-1"}`} />
                          </button>
                        </div>
                        {clinic.gst_enabled !== true && <p className="mt-2 text-xs text-amber-700">Enable and save GST registration above to apply GST.</p>}
                        {clinic.gst_enabled === true && !clinic.gst_state_code && <p className="mt-2 text-xs text-amber-700">Select and save your clinic registration state before issuing a taxable invoice.</p>}
                      </div>
                    </div>
                  )}

                  <div className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-800">Discount</p>
                        <p className="mt-1 text-xs text-slate-500">Apply a fixed amount or percentage.</p>
                      </div>
                      <button type="button" aria-pressed={discountEnabled} onClick={() => setDiscountEnabled((value) => !value)}
                        className={`relative h-7 w-12 rounded-full transition ${discountEnabled ? "bg-blue-600" : "bg-slate-300"}`}>
                        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${discountEnabled ? "left-6" : "left-1"}`} />
                      </button>
                    </div>
                    {discountEnabled && (
                      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
                        <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "fixed" | "percentage")} className={inputClass}>
                          <option value="fixed">Fixed ₹</option>
                          <option value="percentage">Percentage %</option>
                        </select>
                        <input type="number" min="0" max={discountType === "percentage" ? 100 : subtotal} step="0.01" value={discount}
                          onChange={(e) => setDiscount(e.target.value)} className={inputClass} placeholder="Discount" />
                      </div>
                    )}
                  </div>
                  <label className="block text-sm font-semibold text-slate-700">Amount received
                    <input type="number" min="0" max={total} step="0.01" value={amountPaid} onChange={(e) => setAmountPaid(e.target.value)} className={`${inputClass} mt-1.5`} />
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">Payment method
                    <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={`${inputClass} mt-1.5`}>
                      <option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option>
                    </select>
                  </label>
                  <label className="block text-sm font-semibold text-slate-700">Notes (optional)
                    <textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} mt-1.5`} />
                  </label>
                </div>
                <div className="h-fit rounded-xl bg-slate-50 p-5">
                  <h3 className="mb-4 font-bold text-slate-800">Invoice summary</h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>{formatCurrency(subtotal, currency)}</span></div>
                    {discountEnabled && <div className="flex justify-between text-slate-600"><span>Discount</span><span>- {formatCurrency(safeDiscount, currency)}</span></div>}
                    {applyGst && clinic?.gst_enabled === true && (
                      <>
                        <div className="flex justify-between text-slate-600"><span>Taxable value</span><span>{formatCurrency(previewTaxable, currency)}</span></div>
                        <div className="flex justify-between text-slate-600"><span>GST included</span><span>{formatCurrency(previewTax, currency)}</span></div>
                      </>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-3 font-extrabold text-slate-900"><span>Total payable</span><span>{formatCurrency(total, currency)}</span></div>
                    <div className="flex justify-between text-emerald-700"><span>Received</span><span>{formatCurrency(paid, currency)}</span></div>
                    <div className="flex justify-between font-bold text-amber-700"><span>Balance due</span><span>{formatCurrency(due, currency)}</span></div>
                  </div>
                  <span className={`mt-4 inline-flex rounded-full px-3 py-1.5 text-xs font-bold capitalize ${statusStyle(due === 0 ? "paid" : paid > 0 ? "partial" : "due")}`}>{due === 0 ? "Paid" : paid > 0 ? "Partial" : "Due"}</span>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" name="action" value="draft" disabled={saving} className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <FileText size={17} />}
                  Save as Draft
                </button>
                <button type="submit" name="action" value="active" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <Plus size={17} />}
                  Bill Your Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/50 p-3 sm:p-6">
          <div className="mx-auto my-6 max-w-2xl rounded-2xl bg-white p-6 shadow-2xl print:my-0 print:max-w-none print:rounded-none print:p-0 print:shadow-none">
            <div className="mb-6 flex items-start justify-between print:hidden">
              <div><h2 className="text-xl font-bold text-slate-900">Invoice details</h2><p className="text-sm text-slate-500">{invoiceLabel(selectedInvoice.invoice_number)}</p></div>
              <button onClick={() => setSelectedInvoice(null)} className="rounded-lg p-2 hover:bg-slate-100"><X /></button>
            </div>
            <div id="invoice-print" className="invoice-paper space-y-6 text-slate-900">
              <div className="flex items-start justify-between gap-5 border-b-2 border-slate-900 pb-5">
                <div className="flex min-w-0 items-center gap-3">
                  {(clinic?.logo_url || clinic?.clinic_logo) && (
                    <img src={clinic.logo_url || clinic.clinic_logo || ""} alt="Clinic logo" className="h-16 w-16 rounded-xl border border-slate-100 object-contain p-1" />
                  )}
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-700">Healthcare & Clinic</p>
                    <h2 className="text-2xl font-extrabold tracking-tight">{clinic?.clinic_name || selectedInvoice.seller_registered_name || "Clinic"}</h2>
                    {selectedInvoice.seller_registered_name && selectedInvoice.seller_registered_name !== clinic?.clinic_name && (
                      <p className="mt-1 text-xs text-slate-500">Registered name: {selectedInvoice.seller_registered_name}</p>
                    )}
                    {selectedInvoice.seller_gstin && <p className="mt-2 text-xs font-semibold text-slate-700">GSTIN: {selectedInvoice.seller_gstin}</p>}
                    {clinic?.gst_state_name && <p className="text-xs text-slate-500">{clinic.gst_state_name}{selectedInvoice.seller_state_code ? ` · State Code: ${selectedInvoice.seller_state_code}` : ""}</p>}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-3xl font-black tracking-widest text-slate-200">INVOICE</p>
                  <p className="mt-1 text-lg font-extrabold">{invoiceLabel(selectedInvoice.invoice_number)}</p>
                  <p className="mt-1 text-xs text-slate-500">Invoice date: {selectedInvoice.invoice_date}</p>
                  <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${statusStyle(selectedInvoice.invoice_status === "draft" ? "draft" : selectedInvoice.invoice_status === "void" ? "void" : selectedInvoice.amount_due <= 0 ? "paid" : selectedInvoice.amount_paid > 0 ? "partial" : "due")}`}>
                    {selectedInvoice.invoice_status === "draft" ? "Draft" : selectedInvoice.invoice_status === "void" ? "Void" : selectedInvoice.amount_due <= 0 ? "Paid" : selectedInvoice.amount_paid > 0 ? "Partially Paid" : "Payment Due"}
                  </span>
                </div>
              </div>

              {selectedInvoice.invoice_status === "void" && (
                <div className="border-2 border-slate-400 bg-slate-100 px-4 py-3 text-center text-sm font-black tracking-[0.3em] text-slate-600">VOID INVOICE</div>
              )}
              {selectedInvoice.invoice_status === "draft" && (
                <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
                  <p className="font-bold text-violet-800">This invoice is a draft</p>
                  <p className="mt-1 text-sm text-violet-700">It is not yet billed to the customer and is excluded from collection totals.</p>
                  <button disabled={finalizingDraft} onClick={() => finalizeDraft(selectedInvoice)}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                    {finalizingDraft ? <Loader2 size={16} className="animate-spin" /> : <ReceiptText size={16} />}
                    Bill Your Customer
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Bill To · Patient</p>
                  <p className="text-base font-bold text-slate-900">{selectedInvoice.patient_name}</p>
                  {selectedInvoice.patient_phone && <p className="mt-1 text-sm text-slate-600">{selectedInvoice.patient_phone}</p>}
                </div>
                <div className="rounded-xl border border-slate-200 p-4">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Consulting Doctor</p>
                  <p className="text-base font-bold text-slate-900">{selectedInvoice.doctor_name || "—"}</p>
                  {selectedInvoice.place_of_supply_state_code && <p className="mt-1 text-xs text-slate-500">Place of supply · State code {selectedInvoice.place_of_supply_state_code}</p>}
                </div>
              </div>

              <div>
                <table className="invoice-items w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="rounded-l-lg px-3 py-3 text-left font-semibold">Description</th>
                      <th className="px-2 py-3 text-center font-semibold">Qty</th>
                      <th className="px-3 py-3 text-right font-semibold">Unit Price</th>
                      <th className="px-3 py-3 text-right font-semibold">GST</th>
                      <th className="rounded-r-lg px-3 py-3 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedInvoice.items || []).map((item, i) => (
                      <tr key={i} className="border-b border-slate-200">
                        <td className="px-3 py-4 font-semibold text-slate-800">{item.name}</td>
                        <td className="px-2 py-4 text-center text-slate-600">{item.quantity}</td>
                        <td className="px-3 py-4 text-right text-slate-600">{formatCurrency(item.unit_price, currency)}</td>
                        <td className="px-3 py-4 text-right text-slate-600">{item.gst_applicable ? <><span className="block font-semibold">{item.gst_rate || 0}%</span><span className="text-xs text-slate-500">{formatCurrency(item.tax_amount || 0, currency)}</span></> : "Exempt / —"}</td>
                        <td className="px-3 py-4 text-right font-bold text-slate-900">{formatCurrency(item.total, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-full max-w-sm space-y-2.5 rounded-xl border border-slate-200 p-4">
                  <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{formatCurrency(selectedInvoice.subtotal, currency)}</span></div>
                  <div className="flex justify-between text-sm text-slate-600"><span>Discount</span><span>− {formatCurrency(selectedInvoice.discount, currency)}</span></div>
                  {((selectedInvoice.total_tax || 0) > 0 || selectedInvoice.gst_treatment === "exempt") && <>
                    <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-medium"><span>{selectedInvoice.gst_treatment === "exempt" ? "GST-exempt value" : "Taxable value"}</span><span>{formatCurrency(selectedInvoice.gst_treatment === "exempt" ? Math.max(0, selectedInvoice.subtotal - selectedInvoice.discount) : (selectedInvoice.taxable_subtotal ?? Math.max(0, selectedInvoice.subtotal - selectedInvoice.discount)), currency)}</span></div>
                    {(selectedInvoice.cgst_amount || 0) > 0 && <div className="flex justify-between text-sm text-slate-600"><span>CGST</span><span>{formatCurrency(selectedInvoice.cgst_amount || 0, currency)}</span></div>}
                    {(selectedInvoice.sgst_amount || 0) > 0 && <div className="flex justify-between text-sm text-slate-600"><span>SGST</span><span>{formatCurrency(selectedInvoice.sgst_amount || 0, currency)}</span></div>}
                    {(selectedInvoice.igst_amount || 0) > 0 && <div className="flex justify-between text-sm text-slate-600"><span>IGST</span><span>{formatCurrency(selectedInvoice.igst_amount || 0, currency)}</span></div>}
                    {(selectedInvoice.total_tax || 0) > 0 && <div className="flex justify-between text-sm font-semibold text-slate-700"><span>Total GST (included)</span><span>{formatCurrency(selectedInvoice.total_tax || 0, currency)}</span></div>}
                    {selectedInvoice.gst_treatment === "exempt" && <p className="text-right text-xs text-slate-500">GST-exempt services</p>}
                  </>}
                  <div className="flex justify-between border-t-2 border-slate-900 pt-3 text-base font-extrabold"><span>Invoice Total</span><span>{formatCurrency(selectedInvoice.total, currency)}</span></div>
                  <div className="flex justify-between text-sm text-emerald-700"><span>Amount Paid</span><span>{formatCurrency(selectedInvoice.amount_paid, currency)}</span></div>
                  <div className="flex justify-between rounded-lg bg-amber-50 px-3 py-2.5 text-sm font-extrabold text-amber-800"><span>Balance Due</span><span>{formatCurrency(selectedInvoice.amount_due, currency)}</span></div>
                </div>
              </div>

              {selectedInvoice.payment_method && <p className="text-xs text-slate-500">Payment method: {selectedInvoice.payment_method.replace("_", " ")}</p>}
              {selectedInvoice.notes && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><span className="font-semibold text-slate-800">Notes: </span>{selectedInvoice.notes}</div>}

              <div className="border-t border-slate-200 pt-5 text-center">
                <p className="text-sm font-semibold text-slate-700">Thank you for choosing us.</p>
                <p className="mt-1 text-[10px] text-slate-400">This is a computer-generated invoice.</p>
                <p className="mt-2 text-[10px] font-semibold tracking-wider text-slate-400">POWERED BY ZIVEXO</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2 print:hidden">
              <button disabled={selectedInvoice.invoice_status !== "active"} onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"><Printer size={16} /> Print / Save PDF</button>
              <button disabled={selectedInvoice.invoice_status !== "active"} onClick={() => shareWhatsApp(selectedInvoice)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"><MessageCircle size={16} /> WhatsApp</button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        @page {
          size: A4;
          margin: 12mm;
        }
        @media print {
          html, body {
            width: 210mm !important;
            min-height: 297mm !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * { visibility: hidden !important; }
          #invoice-print, #invoice-print * { visibility: visible !important; }
          #invoice-print {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #fff !important;
            color: #0f172a !important;
            font-size: 10pt !important;
          }
          #invoice-print .invoice-items thead { display: table-header-group; }
          #invoice-print tr, #invoice-print img {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          #invoice-print .rounded-xl,
          #invoice-print .rounded-lg {
            border-radius: 5px !important;
          }
          #invoice-print .bg-slate-900 {
            background: #0f172a !important;
            color: #fff !important;
          }
        }
      `}</style>
    </div>
  );
}
