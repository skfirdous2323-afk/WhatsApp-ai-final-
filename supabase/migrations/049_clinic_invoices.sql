-- ZIVEXO: Clinic-wise customer invoices.
-- Separate from SaaS subscription billing and appointment payments.

CREATE TABLE IF NOT EXISTS public.clinic_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id UUID NOT NULL REFERENCES public.clinics(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_number BIGINT NOT NULL DEFAULT 0,
  patient_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL,
  patient_phone TEXT,
  doctor_id UUID REFERENCES public.clinic_doctors(id) ON DELETE SET NULL,
  doctor_name TEXT,
  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  amount_due NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (amount_due >= 0),
  payment_status TEXT NOT NULL DEFAULT 'due'
    CHECK (payment_status IN ('paid', 'partial', 'due')),
  payment_method TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT clinic_invoices_number_unique UNIQUE (clinic_id, invoice_number),
  CONSTRAINT clinic_invoices_amounts_valid CHECK (
    total > 0
    AND discount <= subtotal
    AND total = subtotal - discount
    AND amount_paid <= total
    AND amount_due = total - amount_paid
  ),
  CONSTRAINT clinic_invoices_status_valid CHECK (
    (payment_status = 'paid' AND amount_due = 0 AND total > 0)
    OR (payment_status = 'partial' AND amount_paid > 0 AND amount_due > 0)
    OR (payment_status = 'due' AND amount_paid = 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_clinic_invoices_clinic_date
  ON public.clinic_invoices (clinic_id, invoice_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_clinic_invoices_patient
  ON public.clinic_invoices (clinic_id, patient_id);

ALTER TABLE public.clinic_invoices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Clinic owners can manage own invoices"
  ON public.clinic_invoices;

CREATE POLICY "Clinic owners can manage own invoices"
  ON public.clinic_invoices
  FOR ALL
  TO authenticated
  USING (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.clinics c
      WHERE c.id = clinic_invoices.clinic_id
        AND c.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.clinics c
      WHERE c.id = clinic_invoices.clinic_id
        AND c.user_id = auth.uid()
    )
  );

-- Serialize invoice numbering per clinic by locking its clinic row.
CREATE OR REPLACE FUNCTION public.assign_clinic_invoice_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM 1
  FROM public.clinics
  WHERE id = NEW.clinic_id
    AND user_id = NEW.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Clinic ownership could not be verified';
  END IF;

  SELECT COALESCE(MAX(invoice_number), 0) + 1
    INTO NEW.invoice_number
  FROM public.clinic_invoices
  WHERE clinic_id = NEW.clinic_id;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.assign_clinic_invoice_number() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_assign_clinic_invoice_number
  ON public.clinic_invoices;

CREATE TRIGGER trg_assign_clinic_invoice_number
  BEFORE INSERT ON public.clinic_invoices
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_clinic_invoice_number();
