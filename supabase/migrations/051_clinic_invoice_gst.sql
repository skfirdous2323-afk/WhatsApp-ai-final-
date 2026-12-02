-- ZIVEXO: Optional GST support for clinic invoices.
-- Existing invoice totals remain unchanged; GST is stored as a breakdown.

ALTER TABLE public.clinics
  ADD COLUMN IF NOT EXISTS gst_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gstin TEXT,
  ADD COLUMN IF NOT EXISTS gst_registered_name TEXT,
  ADD COLUMN IF NOT EXISTS gst_state_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_state_name TEXT;

ALTER TABLE public.clinic_services
  ADD COLUMN IF NOT EXISTS gst_applicable BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0;

ALTER TABLE public.clinic_invoices
  ADD COLUMN IF NOT EXISTS taxable_subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS seller_gstin TEXT,
  ADD COLUMN IF NOT EXISTS seller_registered_name TEXT,
  ADD COLUMN IF NOT EXISTS seller_state_code TEXT,
  ADD COLUMN IF NOT EXISTS place_of_supply_state_code TEXT,
  ADD COLUMN IF NOT EXISTS gst_treatment TEXT NOT NULL DEFAULT 'none';

-- Preserve historical invoices: their existing totals are treated as non-GST amounts.
UPDATE public.clinic_invoices
SET taxable_subtotal = GREATEST(COALESCE(subtotal, 0) - COALESCE(discount, 0), 0)
WHERE taxable_subtotal = 0
  AND COALESCE(total_tax, 0) = 0;

ALTER TABLE public.clinic_services
  DROP CONSTRAINT IF EXISTS clinic_services_gst_rate_check;

ALTER TABLE public.clinic_services
  ADD CONSTRAINT clinic_services_gst_rate_check
  CHECK (gst_rate IN (0, 5, 12, 18, 28));

ALTER TABLE public.clinic_invoices
  DROP CONSTRAINT IF EXISTS clinic_invoices_gst_amounts_check;

ALTER TABLE public.clinic_invoices
  ADD CONSTRAINT clinic_invoices_gst_amounts_check
  CHECK (
    taxable_subtotal >= 0
    AND total_tax >= 0
    AND cgst_amount >= 0
    AND sgst_amount >= 0
    AND igst_amount >= 0
  );

ALTER TABLE public.clinic_invoices
  DROP CONSTRAINT IF EXISTS clinic_invoices_gst_treatment_check;

ALTER TABLE public.clinic_invoices
  ADD CONSTRAINT clinic_invoices_gst_treatment_check
  CHECK (gst_treatment IN ('none', 'exempt', 'intra_state', 'inter_state'));
