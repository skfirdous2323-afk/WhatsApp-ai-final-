"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { formatCurrency } from "@/lib/currency";
import { ContactForm } from "@/components/contacts/contact-form";
import {
  Search,
  ArrowLeft,
  Plus,
  Users,
  CalendarDays,
  Clock,
  Phone,
  Mail,
  MessageCircle,
  RefreshCw,
  Loader2,
  ChevronRight,
  UserPlus,
  Activity,
  CalendarCheck,
  X,
  Ban,
  Trash2,
  CreditCard,
  CheckCircle2,
  ExternalLink,
  XCircle,
} from "lucide-react";

type Customer = {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  company: string | null;
  created_at: string;
};

type Doctor = {
  id: string;
  doctor_name: string | null;
  specialization?: string | null;
};

type PaymentSubmission = {
  id: string;
  appointment_id: string;
  contact_id: string | null;
  amount: number | null;
  status: string;
  utr: string | null;
  submitted_at: string | null;
  screenshot_url: string | null;
};

type Appointment = {
  id: string;
  rescheduled_at?: string | null;
  contact_id: string | null;
  patient_name: string | null;
  appointment_date: string;
  appointment_time: string;
  status: string;
  doctor_id?: string | null;
  service_id?: string | null;
  amount?: number | null;
  payment_status?: string | null;
  payment_method?: string | null;
  paid_at?: string | null;
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const initials = (name?: string | null) =>
  (name || "Patient")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

const statusClass = (status: string) => {
  const value = status.toLowerCase();
  if (value === "confirmed" || value === "completed")
    return "bg-emerald-50 text-emerald-700";
  if (value === "cancelled" || value === "no-show")
    return "bg-red-50 text-red-600";
  return "bg-amber-50 text-amber-700";
};

export default function CustomerManagementPage() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { accountId, defaultCurrency: authCurrency } = useAuth();
  const defaultCurrency =
    authCurrency === "USD" || !authCurrency ? "INR" : authCurrency;
  const [collectionRange, setCollectionRange] = useState<"today" | "last7" | "month">("today");
  const [currentTime, setCurrentTime] = useState(() => new Date());

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState("all");
  const [selected, setSelected] = useState<Customer | null>(null);
  const [customerDirectoryOpen, setCustomerDirectoryOpen] = useState(false);
  const [customerDirectoryMode, setCustomerDirectoryMode] = useState<"all" | "new">("all");
  const [directorySearch, setDirectorySearch] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "new" | "followup">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingPayments, setPendingPayments] = useState<PaymentSubmission[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentActionId, setPaymentActionId] = useState<string | null>(null);
  const [markPaidLoadingId, setMarkPaidLoadingId] = useState<string | null>(null);
  const [paymentConfirmationAppointment, setPaymentConfirmationAppointment] = useState<Appointment | null>(null);
  const [paymentUtrs, setPaymentUtrs] = useState<Record<string, string>>({});
  const [paymentError, setPaymentError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [appointmentRange, setAppointmentRange] = useState<"all" | "pending" | "pending-action" | "upcoming" | "today" | "last7" | "month" | "completed" | "no-show" | "cancelled" | "rescheduled">("today");
  const [selectedAppointmentIds, setSelectedAppointmentIds] = useState<string[]>([]);
  const [selectionMode, setSelectionMode] = useState(false);
  const [appointmentActionLoading, setAppointmentActionLoading] = useState(false);
  const [appointmentActionError, setAppointmentActionError] = useState("");
  const [appointmentActionMessage, setAppointmentActionMessage] = useState("");
  const [appointmentConfirmation, setAppointmentConfirmation] = useState<{ action: "approve" | "cancel" | "delete" | "complete" | "no-show"; ids: string[] } | null>(null);
  const [rescheduleAppointment, setRescheduleAppointment] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleLoading, setRescheduleLoading] = useState(false);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<string[]>([]);
  const [customerActionLoading, setCustomerActionLoading] = useState(false);
  const [customerActionError, setCustomerActionError] = useState("");
  const [customerActionMessage, setCustomerActionMessage] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in again to view your customers.");
        setCustomers([]);
        setAppointments([]);
        return;
      }

      if (!accountId) {
        setCustomers([]);
        setAppointments([]);
        setError("Your workspace is still loading. Please refresh in a moment.");
        return;
      }

      const { data: contactData, error: contactError } = await supabase
        .from("contacts")
        .select("id, name, phone, email, company, created_at")
        .eq("account_id", accountId)
        .order("created_at", { ascending: false });

      if (contactError) throw contactError;

      const { data: clinic, error: clinicError } = await supabase
        .from("clinics")
        .select("id")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      let appointmentData: Appointment[] = [];
      let doctorData: Doctor[] = [];

      if (!clinicError && clinic?.id) {
        const { data: clinicDoctors, error: doctorError } = await supabase
          .from("clinic_doctors")
          .select("id, doctor_name, specialization")
          .eq("clinic_id", clinic.id)
          .order("created_at", { ascending: false });

        if (doctorError) {
          console.error("Clinic doctors could not be loaded:", doctorError);
        } else {
          doctorData = (clinicDoctors || []) as Doctor[];
        }

        const { data, error: appointmentError } = await supabase
          .from("appointments")
          .select(
            "id, contact_id, patient_name, appointment_date, appointment_time, status, doctor_id, service_id, amount, payment_status, payment_method, rescheduled_at, paid_at"
          )
          .eq("clinic_id", clinic.id)
          .order("appointment_date", { ascending: false });

        if (appointmentError) {
          console.error("Customer appointments could not be loaded:", appointmentError);
        } else {
          appointmentData = (data || []) as Appointment[];
        }
      }

      const loadedCustomers = (contactData || []) as Customer[];
      setCustomers(loadedCustomers);
      setAppointments(appointmentData);
      setDoctors(doctorData);
      setSelected((current) =>
        current
          ? loadedCustomers.find((item) => item.id === current.id) || null
          : null
      );
    } catch (err) {
      console.error("Customer Management load error:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Customers could not be loaded. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase, accountId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCustomerDelete = useCallback(
    async (ids: string[]) => {
      if (!ids.length || customerActionLoading) return;

      const confirmed = window.confirm(
        ids.length === 1
          ? "Permanently delete this customer, their appointments and payment records, and WhatsApp conversations/messages? This cannot be undone."
          : `Permanently delete ${ids.length} selected customers, their appointments and payment records, and WhatsApp conversations/messages? This cannot be undone.`
      );

      if (!confirmed) return;

      setCustomerActionLoading(true);
      setCustomerActionError("");
      setCustomerActionMessage("");

      try {
        const response = await fetch("/api/customers/manage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", ids }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result?.error || "Customers could not be deleted.");
        }

        setSelectedCustomerIds((current) =>
          current.filter((id) => !ids.includes(id))
        );

        await loadData();
        setCustomerActionMessage(
          `${result.deletedCount ?? ids.length} customer(s) and ${result.deletedAppointmentsCount ?? 0} appointment(s) deleted successfully.`
        );
      } catch (err) {
        setCustomerActionError(
          err instanceof Error
            ? err.message
            : "Customers could not be deleted. Please try again."
        );
      } finally {
        setCustomerActionLoading(false);
      }
    },
    [customerActionLoading, loadData]
  );

  const today = new Date(currentTime);
  today.setHours(0, 0, 0, 0);
  const recentBoundary = new Date(today);
  recentBoundary.setDate(recentBoundary.getDate() - 30);

  const customerAppointments = (customerId: string) =>
    appointments
      .filter(
        (appointment) =>
          appointment.contact_id === customerId ||
          (!appointment.contact_id &&
            appointments.filter(
              (item) => item.patient_name === appointment.patient_name
            ).length === 1 &&
            appointment.patient_name?.trim().toLowerCase() ===
              customers
                .find((customer) => customer.id === customerId)
                ?.name?.trim()
                .toLowerCase())
      )
      .sort((a, b) => {
        const first = `${a.appointment_date} ${a.appointment_time || ""}`;
        const second = `${b.appointment_date} ${b.appointment_time || ""}`;
        return second.localeCompare(first);
      });

  const filteredCustomers = customers.filter((customer) => {
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      (customer.name || "").toLowerCase().includes(term) ||
      customer.phone.toLowerCase().includes(term) ||
      (customer.email || "").toLowerCase().includes(term);

    const isNew = new Date(customer.created_at) >= recentBoundary;
    const history = customerAppointments(customer.id);
    const hasFollowup = history.some((appointment) => {
      const date = new Date(appointment.appointment_date);
      return (
        date < today &&
        !["cancelled", "no-show"].includes(appointment.status.toLowerCase())
      );
    });

    return (
      matchesSearch &&
      (filter === "all" ||
        (filter === "new" && isNew) ||
        (filter === "followup" && hasFollowup))
    );
  });

  const newCustomers = customers.filter(
    (customer) => new Date(customer.created_at) >= recentBoundary
  ).length;

  const followups = customers.filter((customer) =>
    customerAppointments(customer.id).some((appointment) => {
      const date = new Date(appointment.appointment_date);
      return (
        date < today &&
        !["cancelled", "no-show"].includes(appointment.status.toLowerCase())
      );
    })
  ).length;

  const selectedAppointments = selected
    ? customerAppointments(selected.id)
    : [];

  const directoryCustomers = customers
    .filter((customer) => {
      const isNew = new Date(customer.created_at) >= recentBoundary;
      const term = directorySearch.trim().toLowerCase();
      const matchesSearch =
        !term ||
        (customer.name || "").toLowerCase().includes(term) ||
        customer.phone.toLowerCase().includes(term) ||
        (customer.email || "").toLowerCase().includes(term);

      return matchesSearch && (customerDirectoryMode === "all" || isNew);
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const completedAppointmentsCount = selectedAppointments.filter(
    (appointment) => appointment.status.trim().toLowerCase() === "completed"
  ).length;

  const paymentEligibleAppointments = selectedAppointments.filter(
    (appointment) =>
      !["cancelled", "canceled", "no-show"].includes(
        appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-")
      )
  );

  const totalPaidAmount = paymentEligibleAppointments.reduce(
    (total, appointment) =>
      appointment.payment_status?.trim().toLowerCase() === "paid"
        ? total + (Number(appointment.amount) || 0)
        : total,
    0
  );

  const pendingPaymentAmount = paymentEligibleAppointments.reduce(
    (total, appointment) =>
      appointment.payment_status?.trim().toLowerCase() !== "paid"
        ? total + (Number(appointment.amount) || 0)
        : total,
    0
  );

  const lastCustomerAppointment = selectedAppointments[0] || null;

  const upcomingAppointments = selectedAppointments.filter((appointment) => {
    const date = new Date(appointment.appointment_date);
    return (
      date >= today &&
      !["cancelled", "no-show"].includes(appointment.status.toLowerCase())
    );
  });

  // Calendar-based appointment ranges use local dates to avoid UTC boundary shifts.
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const last7DaysBoundary = new Date(today);
  last7DaysBoundary.setDate(last7DaysBoundary.getDate() - 6);

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const nextMonthStart = new Date(today.getFullYear(), today.getMonth() + 1, 1);

  const activeAppointment = (appointment: Appointment) =>
    !["cancelled", "no-show"].includes(
      appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-")
    );

  const monthlyReceivedCollection = appointments
    .filter((appointment) => {
      if (
        appointment.payment_status?.trim().toLowerCase() !== "paid" ||
        !appointment.paid_at ||
        !activeAppointment(appointment)
      ) return false;

      const receivedAt = new Date(appointment.paid_at);
      return receivedAt >= monthStart && receivedAt < nextMonthStart;
    })
    .reduce((total, appointment) => total + (Number(appointment.amount) || 0), 0);

  const isConfirmedAppointment = (appointment: Appointment) =>
    appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-") === "confirmed";

  const appointmentDate = (appointment: Appointment) => {
    const [year, month, day] = appointment.appointment_date
      .slice(0, 10)
      .split("-")
      .map(Number);
    return new Date(year, month - 1, day);
  };

  const collectionStartDate = (() => {
    if (collectionRange === "today") return today;
    if (collectionRange === "last7") return last7DaysBoundary;
    return monthStart;
  })();

  const collectionAppointments = appointments.filter((appointment) => {
    const date = appointmentDate(appointment);
    return date >= collectionStartDate && date < tomorrow &&
      activeAppointment(appointment);
  });

  const paidAppointments = collectionAppointments.filter(
    (appointment) => appointment.payment_status?.trim().toLowerCase() === "paid"
  );

  const unpaidAppointments = collectionAppointments.filter(
    (appointment) => appointment.payment_status?.trim().toLowerCase() !== "paid"
  );

  const totalCollection = paidAppointments.reduce(
    (total, appointment) => total + (Number(appointment.amount) || 0), 0
  );

  const pendingCollection = unpaidAppointments.reduce(
    (total, appointment) => total + (Number(appointment.amount) || 0), 0
  );

  const getPaymentMethod = (appointment: Appointment) =>
    (appointment.payment_method || "").trim().toLowerCase().replace(/[\s-]+/g, "_");

  const methodCollection = (method: string) =>
    paidAppointments
      .filter((appointment) => getPaymentMethod(appointment) === method)
      .reduce((total, appointment) => total + (Number(appointment.amount) || 0), 0);

  const recentTransactions = [...paidAppointments]
    .sort((a, b) =>
      `${b.appointment_date} ${b.appointment_time || ""}`.localeCompare(
        `${a.appointment_date} ${a.appointment_time || ""}`
      )
    )
    .slice(0, 8);

  const paymentMethodLabel = (method?: string | null) => {
    const normalized = (method || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    if (normalized === "upi") return "UPI";
    if (normalized === "cash") return "Cash";
    if (normalized === "pay_at_clinic") return "Pay at Clinic";
    return method || "Other";
  };

  const isPendingActionAppointment = (appointment: Appointment) => {
    const status = appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-");

    if (status !== "confirmed") return false;

    const timeMatch = (appointment.appointment_time || "")
      .trim()
      .match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);

    if (!timeMatch) return false;

    const hours = Number(timeMatch[1]);
    const minutes = Number(timeMatch[2]);

    if (hours > 23 || minutes > 59) return false;

    const scheduledDateTime = appointmentDate(appointment);
    scheduledDateTime.setHours(hours, minutes, 0, 0);

    return scheduledDateTime.getTime() < currentTime.getTime();
  };

  const upcomingAppointmentsCount = appointments.filter((appointment) => {
    const date = appointmentDate(appointment);
    return date >= tomorrow && isConfirmedAppointment(appointment);
  }).length;

  const rangeAppointments = appointments.filter((appointment) => {
    if (selectedDoctorId !== "all" && appointment.doctor_id !== selectedDoctorId) {
      return false;
    }
    if (appointmentRange === "all") return true;
    const date = appointmentDate(appointment);
    const status = appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-");

    if (appointmentRange === "pending") {
      return status === "pending";
    }

    if (appointmentRange === "pending-action") {
      return isPendingActionAppointment(appointment);
    }

    if (appointmentRange === "upcoming") {
      return date >= tomorrow && isConfirmedAppointment(appointment);
    }

    if (appointmentRange === "today") {
      return date >= today && date < tomorrow && isConfirmedAppointment(appointment);
    }

    if (appointmentRange === "completed") {
      return status === "completed";
    }

    if (appointmentRange === "no-show") {
      return status === "no-show";
    }

    if (appointmentRange === "cancelled") {
      return status === "cancelled" || status === "canceled";
    }

    if (appointmentRange === "rescheduled") {
      return Boolean(appointment.rescheduled_at);
    }

    return true;
  });

  const allVisibleAppointmentsSelected =
    rangeAppointments.length > 0 &&
    rangeAppointments.every((appointment) => selectedAppointmentIds.includes(appointment.id));

  const toggleAppointmentSelection = (id: string) => {
    setSelectedAppointmentIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
    setAppointmentActionError("");
    setAppointmentActionMessage("");
  };

  const toggleSelectAllAppointments = () => {
    setSelectedAppointmentIds((current) =>
      allVisibleAppointmentsSelected
        ? current.filter((id) => !rangeAppointments.some((appointment) => appointment.id === id))
        : Array.from(new Set([...current, ...rangeAppointments.map((appointment) => appointment.id)]))
    );
    setAppointmentActionError("");
    setAppointmentActionMessage("");
  };

  const handleAppointmentAction = async (
    action: "approve" | "cancel" | "delete" | "complete" | "no-show",
    ids: string[],
    confirmed = false
  ) => {
    if (appointmentActionLoading || ids.length === 0) return;
    if (!confirmed) {
      setAppointmentConfirmation({ action, ids });
      return;
    }
    setAppointmentConfirmation(null);

    setAppointmentActionLoading(true);
    setAppointmentActionError("");
    setAppointmentActionMessage("");
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not update appointments.");
      }
      setSelectedAppointmentIds((current) => current.filter((id) => !ids.includes(id)));
      setAppointmentActionMessage(
        `${result.count} appointment(s) ${
          action === "approve" ? "confirmed"
            : action === "cancel" ? "cancelled"
            : action === "complete" ? "marked completed"
            : action === "no-show" ? "marked not visited"
            : "deleted"
        }. `
      );
      await loadData();
    } catch (error) {
      setAppointmentActionError(
        error instanceof Error ? error.message : "Something went wrong. Please try again."
      );
    } finally {
      setAppointmentActionLoading(false);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleAppointment || !rescheduleDate || !rescheduleTime || rescheduleLoading) {
      return;
    }

    setRescheduleLoading(true);
    setAppointmentActionError("");
    setAppointmentActionMessage("");

    try {
      const response = await fetch("/api/appointments/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          ids: [rescheduleAppointment.id],
          date: rescheduleDate,
          time: rescheduleTime,
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not reschedule this appointment.");
      }

      setRescheduleAppointment(null);
      setRescheduleDate("");
      setRescheduleTime("");
      setAppointmentActionMessage("Appointment rescheduled successfully.");
      await loadData();
    } catch (error) {
      setAppointmentActionError(
        error instanceof Error ? error.message : "Could not reschedule this appointment."
      );
    } finally {
      setRescheduleLoading(false);
    }
  };

  const markAppointmentPaid = async (appointment: Appointment) => {
    if (markPaidLoadingId) return;
    setPaymentError("");
    setPaymentConfirmationAppointment(appointment);
  };

  const confirmAppointmentPaymentReceived = async () => {
    const appointment = paymentConfirmationAppointment;
    if (!appointment || markPaidLoadingId) return;

    setMarkPaidLoadingId(appointment.id);
    setPaymentError("");
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark-paid", ids: [appointment.id] }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Could not mark this payment as paid.");
      }
      setPaymentConfirmationAppointment(null);
      await loadData();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Could not update this payment.");
    } finally {
      setMarkPaidLoadingId(null);
    }
  };

  const loadPendingPayments = useCallback(async () => {
    setPaymentsLoading(true);
    setPaymentError("");
    try {
      const response = await fetch("/api/payments/verification", {
        method: "GET",
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not load pending payments.");
      }
      setPendingPayments(result.payments || []);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Could not load pending payments.");
    } finally {
      setPaymentsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPendingPayments();
  }, [loadPendingPayments]);

  const processPayment = async (payment: PaymentSubmission, action: "approve" | "reject") => {
    let rejectionReason = "";
    if (action === "reject") {
      const reason = window.prompt("Enter the reason for rejecting this payment:");
      if (reason === null) return;
      rejectionReason = reason.trim();
      if (!rejectionReason) {
        window.alert("Please enter a rejection reason.");
        return;
      }
    }

    if (
      action === "approve" &&
      !window.confirm("Have you checked your bank/UPI account and confirmed that the actual payment was received?")
    ) {
      return;
    }

    setPaymentActionId(payment.id);
    setPaymentError("");
    try {
      const response = await fetch("/api/payments/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: payment.id,
          action,
          verifiedReceived: action === "approve",
          utr: paymentUtrs[payment.id] || "",
          rejectionReason,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Payment could not be updated.");
      }
      await loadPendingPayments();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Payment could not be updated.");
    } finally {
      setPaymentActionId(null);
    }
  };

  return (
    <main className="min-h-full bg-slate-50 p-4 text-slate-800 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* ---------- Header ---------- */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-blue-600">
              <Users size={14} />
              <span>CRM</span>
              <ChevronRight size={12} className="text-slate-300" />
              <span className="text-slate-500">Customer Management</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Customer Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your patients, appointments and customer relationships.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => { window.location.href = "/appointments/book"; }}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <CalendarDays size={16} />
              Book Appointment
            </button>
          </div>
        </header>

        {error && (
          <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadData()}
              className="font-semibold underline"
            >
              Try again
            </button>
          </div>
        )}

        {/* ---------- Summary Strip ---------- */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <SummaryCard
            label="Total Customers"
            featured
            value={customers.length}
            detail="All registered customers"
            icon={<Users size={18} />}
            iconClass="bg-blue-50 text-blue-600"
            onClick={() => {
              setCustomerDirectoryMode("all");
              setDirectorySearch("");
              setSelected(null);
              setCustomerDirectoryOpen(true);
            }}
          />
          <SummaryCard
            label="This Month Total Collection"
            featured
            value={formatCurrency(monthlyReceivedCollection, defaultCurrency)}
            detail="Payments actually received this month"
            icon={<CreditCard size={18} />}
            iconClass="bg-emerald-50 text-emerald-600"
            onClick={() => router.push("/payments-received")}
          />
          <SummaryCard
            label="Upcoming Appointments"
            value={upcomingAppointmentsCount}
            detail="Scheduled ahead"
            icon={<CalendarDays size={18} />}
            iconClass="bg-indigo-50 text-indigo-600"
          />
          <SummaryCard
            label="Follow-ups Due"
            value={followups}
            detail="Past visits to follow up"
            icon={<Activity size={18} />}
            iconClass="bg-amber-50 text-amber-600"
          />
        </section>

        {/* ---------- Payment Collection ---------- */}
        <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Payment Collection</h2>
              <p className="mt-1 text-sm text-slate-500">
                Paid and pending appointment payments for your clinic.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                ["today", "Today"],
                ["last7", "Last 7 Days"],
                ["month", "This Month"],
              ] as const).map(([range, label]) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setCollectionRange(range)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    collectionRange === range
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-xs font-medium text-emerald-700">Total Collection</p>
              <p className="mt-2 text-xl font-bold text-emerald-800">
                {formatCurrency(totalCollection, defaultCurrency)}
              </p>
              <p className="mt-1 text-xs text-emerald-700">Paid appointments only</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-xs font-medium text-amber-700">Pending Payments</p>
              <p className="mt-2 text-xl font-bold text-amber-800">
                {formatCurrency(pendingCollection, defaultCurrency)}
              </p>
              <p className="mt-1 text-xs text-amber-700">Unpaid / awaiting verification</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-4">
              <p className="text-xs font-medium text-slate-500">UPI Collection</p>
              <p className="mt-2 text-lg font-bold text-slate-900">
                {formatCurrency(methodCollection("upi"), defaultCurrency)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 p-4">
              <p className="text-xs font-medium text-slate-500">Pay at Clinic</p>
              <p className="mt-2 text-lg font-bold text-slate-900">
                {formatCurrency(methodCollection("pay_at_clinic"), defaultCurrency)}
              </p>
            </div>
          </div>

        </section>

        {/* ---------- Payment Verification ---------- */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard size={19} className="text-blue-600" />
                <h2 className="text-base font-semibold text-slate-900">
                  Payment Verification
                </h2>
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-700">
                  {pendingPayments.length} Pending
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Verify the actual payment in your bank or UPI account before approving.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadPendingPayments()}
              disabled={paymentsLoading}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={paymentsLoading ? "animate-spin" : ""} />
              Refresh Payments
            </button>
          </div>

          <div className="space-y-3 p-5">
            {paymentError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {paymentError}
              </div>
            )}

            {paymentsLoading && pendingPayments.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                <Loader2 size={17} className="animate-spin" />
                Loading pending payments...
              </div>
            ) : pendingPayments.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center">
                <CheckCircle2 size={25} className="mx-auto text-emerald-500" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No pending payments
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  New UPI screenshot submissions will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingPayments.map((payment) => (
                  <article
                    key={payment.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          Appointment #{payment.appointment_id.slice(0, 8).toUpperCase()}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Submitted: {formatDate(payment.submitted_at || payment.id)}
                        </p>
                        <p className="mt-2 text-lg font-bold text-slate-900">
                          {payment.amount != null
                            ? `₹${Number(payment.amount).toLocaleString("en-IN")}`
                            : "Amount not available"}
                        </p>
                        <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                          Pending Verification
                        </span>
                      </div>

                      {payment.screenshot_url ? (
                        <a
                          href={payment.screenshot_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 text-sm font-medium text-blue-700 hover:bg-blue-100"
                        >
                          <ExternalLink size={14} />
                          View Screenshot
                        </a>
                      ) : (
                        <span className="text-xs text-red-600">
                          Screenshot unavailable
                        </span>
                      )}
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
                      <input
                        type="text"
                        value={paymentUtrs[payment.id] || ""}
                        onChange={(event) =>
                          setPaymentUtrs((current) => ({
                            ...current,
                            [payment.id]: event.target.value,
                          }))
                        }
                        maxLength={100}
                        placeholder="UPI UTR / Transaction ID (optional)"
                        className="h-10 min-w-0 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                      <button
                        type="button"
                        onClick={() => void processPayment(payment, "approve")}
                        disabled={paymentActionId === payment.id}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {paymentActionId === payment.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={15} />
                        )}
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => void processPayment(payment, "reject")}
                        disabled={paymentActionId === payment.id}
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle size={15} />
                        Reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ---------- Appointment Overview ---------- */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Appointment Overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Review clinic appointments by date range.
                </p>
              </div>
              <span className="inline-flex items-center self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 sm:self-auto">
                {rangeAppointments.length} appointments
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
              {([
                {
                  id: "pending",
                  label: "Pending",
                  count: appointments.filter((appointment) =>
                    appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-") === "pending"
                  ).length,
                  detail: "Awaiting confirmation",
                },
                {
                  id: "pending-action",
                  label: "Pending Action",
                  count: appointments.filter(isPendingActionAppointment).length,
                  detail: "Needs staff action",
                },
                {
                  id: "upcoming",
                  label: "Upcoming",
                  count: upcomingAppointmentsCount,
                  detail: "Future dates",
                },
                {
                  id: "today",
                  label: "Today",
                  count: appointments.filter((appointment) => {
                    const date = appointmentDate(appointment);
                    return date >= today && date < tomorrow && isConfirmedAppointment(appointment);
                  }).length,
                  detail: "Scheduled today",
                },
                {
                  id: "completed",
                  label: "Completed",
                  count: appointments.filter((appointment) =>
                    appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-") === "completed"
                  ).length,
                  detail: "Consultations done",
                },
                {
                  id: "no-show",
                  label: "Not Visited",
                  count: appointments.filter((appointment) =>
                    appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-") === "no-show"
                  ).length,
                  detail: "Patient no-show",
                },
                {
                  id: "cancelled",
                  label: "Cancelled",
                  count: appointments.filter((appointment) =>
                    ["cancelled", "canceled"].includes(
                      appointment.status.trim().toLowerCase().replace(/[_\s]+/g, "-")
                    )
                  ).length,
                  detail: "Cancelled visits",
                },
                {
                  id: "rescheduled",
                  label: "Rescheduled",
                  count: appointments.filter((appointment) =>
                    Boolean(appointment.rescheduled_at)
                  ).length,
                  detail: "Appointments moved",
                },
              ] as const).map((item) => {
                const isActive = appointmentRange === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setAppointmentRange(item.id);
                      setSelectionMode(false);
                      setSelectedAppointmentIds([]);
                      setAppointmentActionError("");
                      setAppointmentActionMessage("");
                    }}
                    aria-pressed={isActive}
                    className={`rounded-lg border p-3 text-left transition ${
                      isActive
                        ? "border-blue-300 bg-blue-50 ring-2 ring-blue-100"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`truncate text-xs font-semibold ${
                          isActive ? "text-blue-700" : "text-slate-600"
                        }`}
                      >
                        {item.label}
                      </span>
                      <CalendarDays
                        size={14}
                        className={isActive ? "text-blue-600" : "text-slate-400"}
                      />
                    </div>
                    <div className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                      {item.count.toLocaleString("en-IN")}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {item.detail}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label
                htmlFor="appointment-doctor-filter"
                className="text-sm font-medium text-slate-700"
              >
                Select Doctor
              </label>
              <select
                id="appointment-doctor-filter"
                value={selectedDoctorId}
                onChange={(event) => {
                  setSelectedDoctorId(event.target.value);
                  setSelectedAppointmentIds([]);
                  setAppointmentActionError("");
                  setAppointmentActionMessage("");
                }}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50 sm:max-w-xs"
              >
                <option value="all">All Doctors</option>
                {doctors.map((doctor) => (
                  <option key={doctor.id} value={doctor.id}>
                    {doctor.doctor_name || "Unnamed Doctor"}
                    {doctor.specialization ? ` · ${doctor.specialization}` : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Smart Selection Bar */}
          <div className="border-t border-slate-200 bg-slate-50/80 px-3 py-3 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {selectionMode ? (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={allVisibleAppointmentsSelected}
                        onChange={toggleSelectAllAppointments}
                        disabled={rangeAppointments.length === 0 || appointmentActionLoading}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      Select All
                    </label>
                    <span className="text-xs font-medium text-slate-500">
                      {selectedAppointmentIds.length} selected
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedAppointmentIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleAppointmentAction("cancel", selectedAppointmentIds)}
                          disabled={appointmentActionLoading}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-amber-800 shadow-sm transition hover:border-amber-300 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Ban size={13} /> Cancel Selected
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAppointmentAction("delete", selectedAppointmentIds)}
                          disabled={appointmentActionLoading}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {appointmentActionLoading ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Trash2 size={13} />
                          )}
                          Delete Selected
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectionMode(false);
                        setSelectedAppointmentIds([]);
                        setAppointmentActionError("");
                        setAppointmentActionMessage("");
                      }}
                      disabled={appointmentActionLoading}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                    >
                      Done
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectionMode(true)}
                  disabled={rangeAppointments.length === 0}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Users size={14} /> Select
                </button>
              )}
            </div>
            {appointmentActionError && (
              <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {appointmentActionError}
              </p>
            )}
            {appointmentActionMessage && (
              <p role="status" className="mt-3 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                {appointmentActionMessage}
              </p>
            )}
          </div>

          {/* Appointment list */}
          <div className="divide-y divide-slate-100">
            {rangeAppointments.length > 0 ? (
              rangeAppointments.map((appointment) => {
                const normalizedStatus = appointment.status
                  .trim()
                  .toLowerCase()
                  .replace(/[_\s]+/g, "-");
                const normalizedPaymentStatus = (appointment.payment_status || "pending")
                  .trim()
                  .toLowerCase()
                  .replace(/[_\s]+/g, "-");
                const isPaymentPaid = normalizedPaymentStatus === "paid";
                const isPaymentVerificationPending = [
                  "pending-verification",
                  "awaiting-verification",
                ].includes(normalizedPaymentStatus);
                const canMarkPaymentPaid =
                  !isPaymentPaid &&
                  !isPaymentVerificationPending &&
                  !["cancelled", "canceled", "no-show"].includes(normalizedStatus);
                const linkedCustomer = customers.find(
                  (customer) => customer.id === appointment.contact_id
                );

                return (
                  <div
                    key={appointment.id}
                    className={`group flex flex-col gap-2.5 border-l-4 px-3 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3 ${
                      isPaymentPaid
                        ? "border-l-emerald-400 bg-emerald-50/70 hover:bg-emerald-50"
                        : isPaymentVerificationPending
                          ? "border-l-sky-400 bg-sky-50/70 hover:bg-sky-50"
                          : "border-l-amber-400 bg-amber-50/70 hover:bg-amber-50"
                    }` }
                  >
                    <div className="flex min-w-0 items-center gap-2.5 sm:w-[34%] sm:gap-3">
                      {selectionMode && (
                        <input
                          type="checkbox"
                          aria-label={`Select appointment for ${appointment.patient_name?.trim() || "Patient"}`}
                          checked={selectedAppointmentIds.includes(appointment.id)}
                          onChange={() => toggleAppointmentSelection(appointment.id)}
                          disabled={appointmentActionLoading}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                        />
                      )}
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700 ring-1 ring-inset ring-blue-100">
                        {initials(appointment.patient_name).slice(0, 2)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
                          {appointment.patient_name?.trim() || "Patient"}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <Phone size={11} />
                          {linkedCustomer?.phone || "Phone not available"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {formatDate(appointment.appointment_date)}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <Clock size={12} />
                          {appointment.appointment_time || "Time not set"}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2 sm:flex-1 sm:justify-end sm:border-t-0 sm:pt-0">
                      <span
                        className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusClass(appointment.status)}`}
                      >
                        {appointment.status.replace(/[-_]/g, " ")}
                      </span>

                      <div
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          isPaymentPaid
                            ? "bg-emerald-100 text-emerald-800"
                            : isPaymentVerificationPending
                              ? "bg-sky-100 text-sky-800"
                              : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        <CreditCard size={12} />
                        {isPaymentPaid
                          ? "Paid"
                          : isPaymentVerificationPending
                            ? "Pending Verification"
                            : "Payment Pending"}
                        <span className="font-bold">
                          {formatCurrency(Number(appointment.amount) || 0, defaultCurrency)}
                        </span>
                      </div>

                      {canMarkPaymentPaid && (
                        <button
                          type="button"
                          onClick={() => void markAppointmentPaid(appointment)}
                          disabled={markPaidLoadingId !== null}
                          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {markPaidLoadingId === appointment.id ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={12} />
                          )}
                          {markPaidLoadingId === appointment.id ? "Updating..." : "Mark as Paid"}
                        </button>
                      )}

                      {selectionMode && selectedAppointmentIds.includes(appointment.id) && (
                        <>
                      {normalizedStatus === "pending" && (
                        <button
                          type="button"
                          onClick={() => void handleAppointmentAction("approve", [appointment.id])}
                          disabled={appointmentActionLoading}
                          className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Confirm
                        </button>
                      )}
                      {normalizedStatus === "confirmed" && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleAppointmentAction("complete", [appointment.id])}
                            disabled={appointmentActionLoading}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Visited
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAppointmentAction("no-show", [appointment.id])}
                            disabled={appointmentActionLoading}
                            className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            Mark Not Visited
                          </button>
                        </>
                      )}
                      {!["cancelled", "canceled", "no-show", "completed"].includes(normalizedStatus) && (
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleAppointment(appointment);
                            setRescheduleDate(appointment.appointment_date || "");
                            setRescheduleTime((appointment.appointment_time || "").slice(0, 5));
                            setAppointmentActionError("");
                            setAppointmentActionMessage("");
                          }}
                          disabled={appointmentActionLoading || rescheduleLoading}
                          className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <CalendarDays size={12} /> Reschedule
                        </button>
                      )}
                      {!["cancelled", "canceled", "no-show", "completed"].includes(normalizedStatus) && (
                      <button
                        type="button"
                        onClick={() => void handleAppointmentAction("cancel", [appointment.id])}
                        disabled={
                          appointmentActionLoading ||
                          ["cancelled", "no-show", "completed"].includes(normalizedStatus)
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-amber-800 shadow-sm transition hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Ban size={12} /> Cancel
                      </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleAppointmentAction("delete", [appointment.id])}
                        disabled={appointmentActionLoading}
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-2 py-1.5 text-[11px] font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-5 py-12 text-center">
                <CalendarCheck size={28} className="mx-auto text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No appointments in this period
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Appointments will appear here when available.
                </p>
              </div>
            )}
          </div>
        </section>

      </div>

      {rescheduleAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reschedule-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="reschedule-title" className="text-lg font-bold text-slate-900">
                  Reschedule Appointment
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {rescheduleAppointment.patient_name?.trim() || "Patient"}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close reschedule form"
                onClick={() => setRescheduleAppointment(null)}
                disabled={rescheduleLoading}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">New date</span>
                <input
                  type="date"
                  value={rescheduleDate}
                  min={new Date().getFullYear() + "-" + String(new Date().getMonth() + 1).padStart(2, "0") + "-" + String(new Date().getDate()).padStart(2, "0")}
                  onChange={(event) => setRescheduleDate(event.target.value)}
                  disabled={rescheduleLoading}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">New time</span>
                <input
                  type="time"
                  value={rescheduleTime}
                  onChange={(event) => setRescheduleTime(event.target.value)}
                  disabled={rescheduleLoading}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  required
                />
              </label>
              <p className="text-xs text-slate-500">
                The new time will be checked for conflicts with the same doctor.
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleAppointment(null)}
                disabled={rescheduleLoading}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReschedule()}
                disabled={!rescheduleDate || !rescheduleTime || rescheduleLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {rescheduleLoading && <Loader2 size={15} className="animate-spin" />}
                Save Changes
              </button>
            </div>
          </section>
        </div>
      )}

      {appointmentConfirmation && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !appointmentActionLoading) {
              setAppointmentConfirmation(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="appointment-confirm-title"
            aria-describedby="appointment-confirm-description"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="p-6">
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${
                appointmentConfirmation.action === "delete"
                  ? "bg-red-50 text-red-600"
                  : "bg-blue-50 text-blue-600"
              }`}>
                {appointmentConfirmation.action === "delete" ? (
                  <Trash2 size={23} />
                ) : (
                  <CalendarCheck size={23} />
                )}
              </div>

              <h2 id="appointment-confirm-title" className="text-lg font-bold text-slate-900">
                {appointmentConfirmation.action === "delete"
                  ? "Delete Appointment?"
                  : appointmentConfirmation.action === "approve"
                    ? "Confirm Appointment?"
                    : appointmentConfirmation.action === "complete"
                      ? "Mark as Visited?"
                      : appointmentConfirmation.action === "no-show"
                        ? "Mark as Not Visited?"
                        : "Cancel Appointment?"}
              </h2>

              <p id="appointment-confirm-description" className="mt-2 text-sm leading-6 text-slate-600">
                {appointmentConfirmation.action === "delete"
                  ? `Are you sure you want to permanently delete ${appointmentConfirmation.ids.length} appointment${appointmentConfirmation.ids.length === 1 ? "" : "s"}? This action cannot be undone.`
                  : appointmentConfirmation.action === "cancel"
                    ? `Cancel ${appointmentConfirmation.ids.length} appointment${appointmentConfirmation.ids.length === 1 ? "" : "s"}? Their records will remain in history.`
                    : appointmentConfirmation.action === "approve"
                      ? `Confirm ${appointmentConfirmation.ids.length} appointment${appointmentConfirmation.ids.length === 1 ? "" : "s"}?`
                      : appointmentConfirmation.action === "complete"
                        ? `Mark ${appointmentConfirmation.ids.length} appointment${appointmentConfirmation.ids.length === 1 ? "" : "s"} as completed?`
                        : `Mark ${appointmentConfirmation.ids.length} appointment${appointmentConfirmation.ids.length === 1 ? "" : "s"} as not visited?`}
              </p>

              {appointmentConfirmation.action === "delete" && (
                <div className="mt-4 rounded-lg border border-red-100 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-700">
                  Warning: Deleted appointment records cannot be recovered.
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setAppointmentConfirmation(null)}
                disabled={appointmentActionLoading}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const pending = appointmentConfirmation;
                  void handleAppointmentAction(pending.action, pending.ids, true);
                }}
                disabled={appointmentActionLoading}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  appointmentConfirmation.action === "delete"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {appointmentActionLoading && <Loader2 size={15} className="animate-spin" />}
                {appointmentConfirmation.action === "delete"
                  ? "Delete Appointment"
                  : appointmentConfirmation.action === "approve"
                    ? "Confirm Appointment"
                    : appointmentConfirmation.action === "complete"
                      ? "Mark Visited"
                      : appointmentConfirmation.action === "no-show"
                        ? "Mark Not Visited"
                        : "Confirm Cancellation"}
              </button>
            </div>
          </section>
        </div>
      )}

      {customerDirectoryOpen && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-slate-50">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-directory-title"
            className="flex h-full min-h-0 w-full max-w-none flex-col overflow-hidden border-0 bg-slate-50 shadow-none"
          >
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-8">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="customer-directory-title" className="text-lg font-bold text-slate-900 sm:text-xl">
                    Customer Directory
                  </h2>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 ring-1 ring-blue-100">
                    {customers.length} total
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {customerDirectoryMode === "new"
                    ? "Customers joined in the last 30 days"
                    : "All registered customers"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomerDirectoryOpen(false)}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 sm:px-4 sm:text-sm"
              >
                <ArrowLeft size={16} />
                <span className="hidden sm:inline">Back to Dashboard</span>
                <span className="sm:hidden">Back</span>
              </button>
            </header>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[340px_minmax(0,1fr)] lg:overflow-hidden">
              <aside className="flex min-h-[260px] flex-col border-b border-slate-100 lg:min-h-0 lg:border-b-0 lg:border-r">
                <div className="space-y-4 border-b border-slate-100 bg-white p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Your Customers</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Browse and manage your contacts</p>
                    </div>
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600">
                      {directoryCustomers.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerDirectoryMode("all");
                        setDirectorySearch("");
                      }}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                        customerDirectoryMode === "all"
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <span>All Customers</span>
                      <span className={`ml-1 rounded-md px-1.5 py-0.5 text-[10px] ${
                        customerDirectoryMode === "all" ? "bg-white/20 text-white" : "bg-white text-slate-500"
                      }`}>{customers.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerDirectoryMode("new");
                        setDirectorySearch("");
                      }}
                      className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                        customerDirectoryMode === "new"
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <span>New Customers</span>
                      <span className={`ml-1 rounded-md px-1.5 py-0.5 text-[10px] ${
                        customerDirectoryMode === "new" ? "bg-white/20 text-white" : "bg-white text-slate-500"
                      }`}>{customers.filter((customer) => new Date(customer.created_at) >= recentBoundary).length}</span>
                    </button>
                  </div>

                  <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="search"
                      value={directorySearch}
                      onChange={(event) => {
                        setDirectorySearch(event.target.value);
                      }}
                      placeholder="Search name, phone or email..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-50"
                    />
                    {directorySearch && (
                      <button
                        type="button"
                        onClick={() => {
                          setDirectorySearch("");
                        }}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Customer list · {directoryCustomers.length} results
                  </p>
                </div>

                <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
                  {directoryCustomers.length === 0 ? (
                    <div className="px-4 py-10 text-center">
                      <Users size={26} className="mx-auto text-slate-300" />
                      <p className="mt-3 text-sm font-semibold text-slate-600">
                        No customers found
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Try another search.
                      </p>
                    </div>
                  ) : (
                    directoryCustomers.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => setSelected(customer)}
                        className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                          selected?.id === customer.id
                            ? "bg-blue-50 shadow-sm ring-1 ring-blue-200"
                            : "border border-transparent hover:bg-white hover:shadow-sm"
                        }`}
                      >
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold shadow-sm ${
                          selected?.id === customer.id
                            ? "bg-blue-600 text-white"
                            : "bg-gradient-to-br from-blue-50 to-indigo-100 text-blue-700"
                        }`}>
                          {initials(customer.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {customer.name || "Unnamed customer"}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {customer.phone}
                          </p>
                        </div>
                        <ChevronRight size={16} className="shrink-0 text-slate-400" />
                      </button>
                    ))
                  )}
                </div>
              </aside>

              <div className="min-h-0 overflow-y-auto bg-gradient-to-br from-slate-50 via-slate-50 to-blue-50/40 p-4 sm:p-6 lg:p-8">
                {!selected ? (
                  <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
                    <Users size={34} className="text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-600">
                      Select a customer
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Choose a customer from the list to view their profile.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-white via-white to-blue-50 p-5 shadow-sm sm:p-7">
                      <div className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-blue-100/50" />
                      <div className="relative flex flex-wrap items-center gap-4">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-xl font-extrabold text-white shadow-lg shadow-blue-200">
                          {initials(selected.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                              {selected.name || "Unnamed customer"}
                            </h3>
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700 ring-1 ring-emerald-100">
                              Customer
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            Customer since {formatDate(selected.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="relative mt-6 grid gap-3 sm:grid-cols-2">
                        <InfoItem
                          icon={<Phone size={16} />}
                          label="Phone"
                          value={selected.phone || "—"}
                        />
                        <InfoItem
                          icon={<Mail size={16} />}
                          label="Email"
                          value={selected.email || "Not provided"}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                      <div className="rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <p className="text-xs font-semibold text-slate-500">Total Appointments</p>
                        <p className="mt-2 text-2xl font-bold text-slate-900">
                          {selectedAppointments.length}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <p className="text-xs font-semibold text-slate-500">Completed</p>
                        <p className="mt-2 text-2xl font-bold text-emerald-600">
                          {completedAppointmentsCount}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-green-100 bg-gradient-to-br from-white to-green-50/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <p className="text-xs font-semibold text-slate-500">Total Paid</p>
                        <p className="mt-2 break-words text-lg font-bold text-emerald-700">
                          {formatCurrency(totalPaidAmount, defaultCurrency)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50/80 p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <p className="text-xs font-semibold text-slate-500">Pending Payment</p>
                        <p className="mt-2 break-words text-lg font-bold text-amber-600">
                          {formatCurrency(pendingPaymentAmount, defaultCurrency)}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-white to-indigo-50/70 p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-bold uppercase tracking-[0.12em] text-indigo-700">
                          Last Appointment
                        </p>
                        <CalendarCheck size={18} className="text-indigo-500" />
                      </div>
                      {lastCustomerAppointment ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {formatDate(lastCustomerAppointment.appointment_date)}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {lastCustomerAppointment.appointment_time || "Time unavailable"}
                            </p>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(lastCustomerAppointment.status)}`}>
                            {lastCustomerAppointment.status.replace(/[-_]/g, " ")}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-2 text-sm text-slate-400">No appointment history</p>
                      )}
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-5">
                        <h3 className="text-base font-bold text-slate-900">
                          Appointment History
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          All appointments associated with this customer
                        </p>
                      </div>

                      {selectedAppointments.length === 0 ? (
                        <div className="px-4 py-10 text-center">
                          <CalendarDays size={26} className="mx-auto text-slate-300" />
                          <p className="mt-2 text-sm font-medium text-slate-600">
                            No appointments found
                          </p>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {selectedAppointments.map((appointment) => {
                            const doctor = doctors.find(
                              (item) => item.id === appointment.doctor_id
                            );
                            const isPaid =
                              appointment.payment_status?.trim().toLowerCase() === "paid";

                            return (
                              <div
                                key={appointment.id}
                                className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-800">
                                    {formatDate(appointment.appointment_date)}
                                    <span className="ml-2 text-xs font-normal text-slate-500">
                                      {appointment.appointment_time}
                                    </span>
                                  </p>
                                  <p className="mt-1 text-xs text-slate-500">
                                    {doctor?.doctor_name || "Doctor not available"}
                                  </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(appointment.status)}`}>
                                    {appointment.status.replace(/[-_]/g, " ")}
                                  </span>
                                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                    isPaid
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}>
                                    {isPaid ? "Paid" : "Payment Pending"}
                                  </span>
                                  <span className="text-sm font-bold text-slate-800">
                                    {formatCurrency(Number(appointment.amount) || 0, defaultCurrency)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCustomerDelete([selected.id])}
                        disabled={customerActionLoading}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-600 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Trash2 size={16} />
                        {customerActionLoading ? "Deleting..." : "Delete Customer"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      <ContactForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSaved={() => void loadData()}
      />

      {paymentConfirmationAppointment && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !markPaidLoadingId) {
              setPaymentConfirmationAppointment(null);
            }
          }}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="payment-confirm-title"
            aria-describedby="payment-confirm-description"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="p-6">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <CreditCard size={23} />
              </div>
              <h2 id="payment-confirm-title" className="text-lg font-bold text-slate-900">
                Confirm Payment Received
              </h2>
              <p id="payment-confirm-description" className="mt-2 text-sm leading-6 text-slate-600">
                Have you actually received {formatCurrency(Number(paymentConfirmationAppointment.amount) || 0, defaultCurrency)} from {paymentConfirmationAppointment.patient_name || "this patient"}? Only confirm after checking the payment.
              </p>
              {paymentError && (
                <p className="mt-3 text-sm font-medium text-red-600">{paymentError}</p>
              )}
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPaymentConfirmationAppointment(null)}
                disabled={Boolean(markPaidLoadingId)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Not Received Yet
              </button>
              <button
                type="button"
                onClick={() => void confirmAppointmentPaymentReceived()}
                disabled={Boolean(markPaidLoadingId)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {markPaidLoadingId && <Loader2 size={15} className="animate-spin" />}
                Confirm Payment Received
              </button>
            </div>
          </section>
        </div>
      )}

    </main>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
  iconClass,
  onClick,
  featured = false,
}: {
  label: string;
  value: number | string;
  detail: string;
  icon: React.ReactNode;
  iconClass: string;
  onClick?: () => void;
  featured?: boolean;
}) {
  const isNewCustomer = label === "This Month Total Collection";

  const content = featured ? (
    <div className="relative overflow-hidden">
      <div
        className={`pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full ${
          isNewCustomer ? "bg-emerald-100/70" : "bg-blue-100/70"
        }`}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
            {label}
          </p>
          <p className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 sm:text-sm">{detail}</p>
        </div>
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ring-1 ring-white/80 sm:h-14 sm:w-14 ${
            isNewCustomer
              ? "bg-emerald-100 text-emerald-700"
              : "bg-blue-100 text-blue-700"
          }`}
        >
          {icon}
        </div>
      </div>
      <div
        className={`relative mt-5 flex items-center justify-between border-t pt-3 text-xs font-semibold ${
          isNewCustomer
            ? "border-emerald-100 text-emerald-700"
            : "border-blue-100 text-blue-700"
        }`}
      >
        <span>Payments received</span>
        <span>This month</span>
      </div>
    </div>
  ) : (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {typeof value === "number" ? value.toLocaleString("en-IN") : value}
        </p>
        <p className="mt-1 text-[11px] text-slate-400 sm:text-xs">{detail}</p>
      </div>
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${iconClass}`}
      >
        {icon}
      </div>
    </div>
  );

  const className = featured
    ? `w-full rounded-2xl border bg-gradient-to-br p-4 text-left shadow-sm transition duration-200 sm:p-5 ${
        isNewCustomer
          ? "border-emerald-200/80 from-white to-emerald-50/70"
          : "border-blue-200/80 from-white to-blue-50/70"
      }`
    : "w-full rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm sm:p-5";

  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${className} cursor-pointer hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}

function InfoItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
      <div className="mt-0.5 shrink-0 text-blue-600">{icon}</div>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </p>
        <p className="mt-0.5 break-words text-sm font-medium text-slate-800">
          {value}
        </p>
      </div>
    </div>
  );
}
