"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Save, ReceiptText, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SettingsPanelHead } from "./settings-panel-head";

const STATES = [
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

type Service = {
  id: string;
  service_name: string;
  price: number | null;
  gst_applicable: boolean;
  gst_rate: number;
};

type Clinic = {
  gst_enabled: boolean;
  gstin: string | null;
  gst_registered_name: string | null;
  gst_state_code: string | null;
  gst_state_name: string | null;
};

export function BillingGstSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clinic, setClinic] = useState<Clinic>({
    gst_enabled: false, gstin: "", gst_registered_name: "",
    gst_state_code: "", gst_state_name: "",
  });
  const [services, setServices] = useState<Service[]>([]);
  const [savingService, setSavingService] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/clinic-gst-settings");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load settings.");
      setClinic(result.clinic);
      setServices(result.services ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load GST settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveClinic = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/clinic-gst-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "clinic", ...clinic }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save settings.");
      toast.success("Billing and GST settings saved.");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const saveService = async (service: Service) => {
    setSavingService(service.id);
    try {
      const response = await fetch("/api/clinic-gst-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "service", service_id: service.id,
          gst_applicable: service.gst_applicable, gst_rate: service.gst_rate,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save service.");
      toast.success(`${service.service_name} GST settings saved.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save service.");
    } finally {
      setSavingService(null);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      <SettingsPanelHead
        title="Billing & GST"
        description="Configure your clinic billing details and optional GST information."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ReceiptText className="h-5 w-5" /> GST registration</CardTitle>
          <CardDescription>GST is optional. Existing service prices remain GST-inclusive, so enabling GST will not increase invoice totals.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div><Label htmlFor="gst-enabled">Enable GST on invoices</Label><p className="mt-1 text-sm text-muted-foreground">Turn on GST details for applicable services.</p></div>
            <Switch id="gst-enabled" checked={clinic.gst_enabled} onCheckedChange={(checked) => setClinic((v) => ({ ...v, gst_enabled: checked }))} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="gstin">GSTIN</Label><Input id="gstin" maxLength={15} value={clinic.gstin ?? ""} onChange={(e) => setClinic((v) => ({ ...v, gstin: e.target.value.toUpperCase() }))} placeholder="15-character GSTIN" /></div>
            <div className="space-y-2"><Label htmlFor="gst-name">Registered business name</Label><Input id="gst-name" value={clinic.gst_registered_name ?? ""} onChange={(e) => setClinic((v) => ({ ...v, gst_registered_name: e.target.value }))} placeholder="Legal registered name" /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="gst-state">Clinic registration state</Label>
              <select id="gst-state" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={clinic.gst_state_code ?? ""} onChange={(e) => { const state = STATES.find((item) => item[0] === e.target.value); setClinic((v) => ({ ...v, gst_state_code: state?.[0] ?? "", gst_state_name: state?.[1] ?? "" })); }}>
                <option value="">Select state</option>
                {STATES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end"><Button onClick={saveClinic} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save GST settings</Button></div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Percent className="h-5 w-5" /> Service-wise GST</CardTitle><CardDescription>Choose which services are taxable. Exempt services remain GST-free.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          {services.length === 0 ? <p className="text-sm text-muted-foreground">No clinic services found.</p> : services.map((service) => (
            <div key={service.id} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0"><p className="font-medium">{service.service_name}</p><p className="text-sm text-muted-foreground">₹{Number(service.price ?? 0).toFixed(2)}</p></div>
              <div className="flex flex-wrap items-center gap-3">
                <Label className="flex items-center gap-2"><Switch checked={service.gst_applicable} onCheckedChange={(checked) => setServices((all) => all.map((item) => item.id === service.id ? { ...item, gst_applicable: checked } : item))} /> Taxable</Label>
                <select aria-label={`GST rate for ${service.service_name}`} className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={service.gst_rate} disabled={!service.gst_applicable} onChange={(e) => setServices((all) => all.map((item) => item.id === service.id ? { ...item, gst_rate: Number(e.target.value) } : item))}>
                  {[5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}
                </select>
                <Button size="sm" variant="outline" disabled={savingService === service.id} onClick={() => void saveService(service)}>{savingService === service.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
