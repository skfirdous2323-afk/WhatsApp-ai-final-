-- ZIVEXO: Add GST snapshots to automatically generated appointment invoices.
-- Existing invoice totals and appointment payment synchronization remain unchanged.
-- Place of supply defaults to the clinic's registered state for these invoices.

-- Link clinic invoices to appointments and create invoices only on new confirmation.
ALTER TABLE public.clinic_invoices
  ADD COLUMN IF NOT EXISTS appointment_id UUID
    REFERENCES public.appointments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS invoice_status TEXT NOT NULL DEFAULT 'active';

ALTER TABLE public.clinic_invoices
  DROP CONSTRAINT IF EXISTS clinic_invoices_invoice_status_valid;

ALTER TABLE public.clinic_invoices
  ADD CONSTRAINT clinic_invoices_invoice_status_valid
  CHECK (invoice_status IN ('active', 'void'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_clinic_invoices_appointment_unique
  ON public.clinic_invoices (appointment_id)
  WHERE appointment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.sync_appointment_clinic_invoice()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_patient_id UUID;
  v_doctor_name TEXT;
  v_service_name TEXT;
  v_invoice_date DATE;
  v_amount NUMERIC(12,2);
  v_gst_enabled BOOLEAN := FALSE;
  v_gstin TEXT;
  v_registered_name TEXT;
  v_state_code TEXT;
  v_gst_applicable BOOLEAN := FALSE;
  v_gst_rate NUMERIC(5,2) := 0;
  v_taxable_amount NUMERIC(12,2);
  v_tax_amount NUMERIC(12,2) := 0;
  v_cgst_amount NUMERIC(12,2) := 0;
  v_sgst_amount NUMERIC(12,2) := 0;
  v_gst_treatment TEXT := 'none';
BEGIN
  -- Create an invoice only when a pending appointment becomes confirmed.
  IF LOWER(COALESCE(OLD.status, '')) = 'pending'
     AND LOWER(COALESCE(NEW.status, '')) = 'confirmed' THEN

    v_amount := ROUND(COALESCE(NEW.amount, 0)::NUMERIC, 2);

    IF v_amount > 0 THEN
      IF NEW.contact_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
        SELECT c.id INTO v_patient_id
        FROM public.contacts c
        WHERE c.id = NEW.contact_id::UUID
          AND c.user_id = NEW.user_id;
      END IF;

      SELECT
        COALESCE(c.gst_enabled, FALSE),
        c.gstin,
        c.gst_registered_name,
        c.gst_state_code
      INTO
        v_gst_enabled,
        v_gstin,
        v_registered_name,
        v_state_code
      FROM public.clinics c
      WHERE c.id = NEW.clinic_id
        AND c.user_id = NEW.user_id;

      SELECT d.doctor_name INTO v_doctor_name
      FROM public.clinic_doctors d
      WHERE d.id = NEW.doctor_id
        AND d.clinic_id = NEW.clinic_id;

      SELECT
        s.service_name,
        COALESCE(s.gst_applicable, FALSE),
        COALESCE(s.gst_rate, 0)
      INTO
        v_service_name,
        v_gst_applicable,
        v_gst_rate
      FROM public.clinic_services s
      WHERE s.id = NEW.service_id
        AND s.clinic_id = NEW.clinic_id;

      v_invoice_date := CURRENT_DATE;
      IF NEW.appointment_date ~ '^\d{4}-\d{2}-\d{2}$' THEN
        BEGIN
          v_invoice_date := NEW.appointment_date::DATE;
        EXCEPTION WHEN OTHERS THEN
          v_invoice_date := CURRENT_DATE;
        END;
      END IF;

      v_taxable_amount := v_amount;

      IF v_gst_enabled AND v_gst_applicable AND v_gst_rate > 0
         AND v_state_code IS NOT NULL THEN
        v_taxable_amount := ROUND(
          v_amount / (1 + v_gst_rate / 100),
          2
        );
        v_tax_amount := ROUND(v_amount - v_taxable_amount, 2);
        v_cgst_amount := ROUND(v_tax_amount / 2, 2);
        v_sgst_amount := v_tax_amount - v_cgst_amount;
        v_gst_treatment := 'intra_state';
      ELSIF v_gst_enabled AND v_gst_applicable AND v_gst_rate = 0 THEN
        v_gst_treatment := 'exempt';
      END IF;

      INSERT INTO public.clinic_invoices (
        clinic_id, user_id, appointment_id, patient_id,
        patient_name, patient_phone, doctor_id, doctor_name,
        invoice_date, items, subtotal, discount, total,
        amount_paid, amount_due, payment_status, payment_method, notes,
        taxable_subtotal, total_tax,
        cgst_rate, cgst_amount, sgst_rate, sgst_amount,
        igst_rate, igst_amount,
        seller_gstin, seller_registered_name, seller_state_code,
        place_of_supply_state_code, gst_treatment
      )
      VALUES (
        NEW.clinic_id,
        NEW.user_id,
        NEW.id,
        v_patient_id,
        COALESCE(NULLIF(BTRIM(NEW.patient_name), ''), 'Patient'),
        NULLIF(BTRIM(NEW.patient_phone), ''),
        NEW.doctor_id,
        v_doctor_name,
        v_invoice_date,
        jsonb_build_array(jsonb_build_object(
          'service_id', NEW.service_id,
          'name', COALESCE(v_service_name, 'Appointment'),
          'quantity', 1,
          'unit_price', v_amount,
          'total', v_amount,
          'gst_applicable', (v_gst_enabled AND v_gst_applicable),
          'gst_rate', CASE WHEN v_gst_enabled AND v_gst_applicable THEN v_gst_rate ELSE 0 END,
          'taxable_amount', v_taxable_amount,
          'tax_amount', v_tax_amount,
          'cgst_amount', v_cgst_amount,
          'sgst_amount', v_sgst_amount,
          'igst_amount', 0
        )),
        v_amount,
        0,
        v_amount,
        CASE WHEN LOWER(COALESCE(NEW.payment_status, '')) = 'paid' THEN v_amount ELSE 0 END,
        CASE WHEN LOWER(COALESCE(NEW.payment_status, '')) = 'paid' THEN 0 ELSE v_amount END,
        CASE WHEN LOWER(COALESCE(NEW.payment_status, '')) = 'paid' THEN 'paid' ELSE 'due' END,
        NEW.payment_method,
        'Automatically created from confirmed appointment.',
        v_taxable_amount,
        v_tax_amount,
        CASE WHEN v_gst_treatment = 'intra_state' THEN v_gst_rate / 2 ELSE 0 END,
        v_cgst_amount,
        CASE WHEN v_gst_treatment = 'intra_state' THEN v_gst_rate / 2 ELSE 0 END,
        v_sgst_amount,
        0,
        0,
        CASE WHEN v_gst_enabled THEN v_gstin ELSE NULL END,
        CASE WHEN v_gst_enabled THEN v_registered_name ELSE NULL END,
        CASE WHEN v_gst_enabled THEN v_state_code ELSE NULL END,
        CASE WHEN v_gst_enabled THEN v_state_code ELSE NULL END,
        v_gst_treatment
      )
      ON CONFLICT (appointment_id) WHERE appointment_id IS NOT NULL
      DO NOTHING;
    END IF;
  END IF;

  -- Sync an existing invoice when the appointment payment is marked paid.
  IF LOWER(COALESCE(NEW.payment_status, '')) = 'paid'
     AND LOWER(COALESCE(OLD.payment_status, '')) <> 'paid' THEN
    UPDATE public.clinic_invoices
    SET amount_paid = total,
        amount_due = 0,
        payment_status = 'paid',
        payment_method = COALESCE(NEW.payment_method, payment_method),
        updated_at = NOW()
    WHERE appointment_id = NEW.id
      AND invoice_status = 'active';
  END IF;

  -- Void unpaid invoices on cancellation; retain paid invoices for refund handling.
  IF LOWER(COALESCE(NEW.status, '')) IN ('cancelled', 'canceled')
     AND LOWER(COALESCE(OLD.status, '')) NOT IN ('cancelled', 'canceled') THEN
    UPDATE public.clinic_invoices
    SET invoice_status = 'void',
        updated_at = NOW()
    WHERE appointment_id = NEW.id
      AND payment_status <> 'paid'
      AND invoice_status = 'active';
  END IF;

  -- Keep the same active invoice date in sync after appointment rescheduling.
  IF NEW.appointment_date IS DISTINCT FROM OLD.appointment_date THEN
    BEGIN
      IF NEW.appointment_date ~ '^\d{4}-\d{2}-\d{2}$' THEN
        UPDATE public.clinic_invoices
        SET invoice_date = NEW.appointment_date::DATE,
            updated_at = NOW()
        WHERE appointment_id = NEW.id
          AND invoice_status = 'active';
      END IF;
    EXCEPTION
      WHEN invalid_datetime_format OR datetime_field_overflow THEN
        NULL;
    END;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_appointment_clinic_invoice() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_sync_appointment_clinic_invoice
  ON public.appointments;

CREATE TRIGGER trg_sync_appointment_clinic_invoice
AFTER UPDATE OF status, payment_status, appointment_date ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.sync_appointment_clinic_invoice();
