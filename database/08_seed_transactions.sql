-- ============================================================
-- EMS SEED TRANSACTIONS FOR POSTGRESQL (ems_transaction DB)
-- Administrative Office Completed Transactions
-- ============================================================

INSERT INTO transactions (
    id,
    service_id,
    office_id,
    assigned_to,
    created_by,
    time_in,
    time_out,
    status,
    documentary_status,
    processing_time_seconds,
    sla_target_seconds,
    sla_status,
    is_sla_breached,
    client_name,
    remarks,
    is_locked,
    created_at,
    updated_at
)
SELECT
    '33000000-0000-0000-0000-000000000001'::uuid,
    s.id,
    '00000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '2026-08-08 09:00:00+00'::timestamptz,
    '2026-08-08 09:10:00+00'::timestamptz,
    'completed'::transaction_status,
    'complete'::documentary_status,
    600,
    900,
    'compliant'::sla_status,
    FALSE,
    'Marcelo H. Del Pilar',
    'Projector released',
    TRUE,
    '2026-08-08 09:00:00+00'::timestamptz,
    '2026-08-08 09:10:00+00'::timestamptz
FROM services s
WHERE s.office_id = '00000000-0000-0000-0000-000000000001' AND s.name LIKE 'Campus Equipment%'
LIMIT 1
ON CONFLICT (id) DO NOTHING;

INSERT INTO transactions (
    id,
    service_id,
    office_id,
    assigned_to,
    created_by,
    time_in,
    time_out,
    status,
    documentary_status,
    processing_time_seconds,
    sla_target_seconds,
    sla_status,
    is_sla_breached,
    client_name,
    remarks,
    is_locked,
    created_at,
    updated_at
)
SELECT
    '33000000-0000-0000-0000-000000000002'::uuid,
    s.id,
    '00000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '2026-08-14 14:00:00+00'::timestamptz,
    '2026-08-14 14:08:00+00'::timestamptz,
    'completed'::transaction_status,
    'complete'::documentary_status,
    480,
    720,
    'compliant'::sla_status,
    FALSE,
    'Gregoria de Jesus',
    'AVR 1 Reserved',
    TRUE,
    '2026-08-14 14:00:00+00'::timestamptz,
    '2026-08-14 14:08:00+00'::timestamptz
FROM services s
WHERE s.office_id = '00000000-0000-0000-0000-000000000001' AND s.name LIKE 'Facility Reservation%'
LIMIT 1
ON CONFLICT (id) DO NOTHING;

INSERT INTO transactions (
    id,
    service_id,
    office_id,
    assigned_to,
    created_by,
    time_in,
    time_out,
    status,
    documentary_status,
    processing_time_seconds,
    sla_target_seconds,
    sla_status,
    is_sla_breached,
    client_name,
    remarks,
    is_locked,
    created_at,
    updated_at
)
SELECT
    '33000000-0000-0000-0000-000000000003'::uuid,
    s.id,
    '00000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '22000000-0000-0000-0000-000000000001'::uuid,
    '2026-09-05 08:00:00+00'::timestamptz,
    '2026-09-06 10:00:00+00'::timestamptz,
    'completed'::transaction_status,
    'complete'::documentary_status,
    36000,
    64200,
    'compliant'::sla_status,
    FALSE,
    'Juan Luna Enterprise',
    'Verification response dispatched',
    TRUE,
    '2026-09-05 08:00:00+00'::timestamptz,
    '2026-09-06 10:00:00+00'::timestamptz
FROM services s
WHERE s.office_id = '00000000-0000-0000-0000-000000000001' AND s.name LIKE 'Academic Verification%'
LIMIT 1
ON CONFLICT (id) DO NOTHING;
