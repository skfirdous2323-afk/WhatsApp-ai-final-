-- ZIVEXO: Allow invoices to be saved as drafts.
-- Existing active/void invoices and appointment invoice automation remain unchanged.

ALTER TABLE public.clinic_invoices
  DROP CONSTRAINT IF EXISTS clinic_invoices_invoice_status_valid;

ALTER TABLE public.clinic_invoices
  ADD CONSTRAINT clinic_invoices_invoice_status_valid
  CHECK (invoice_status IN ('draft', 'active', 'void'));

-- Draft invoices must not be counted as collected payments.
-- Draft rows retain payment_status='due', amount_paid=0 and amount_due=total.
