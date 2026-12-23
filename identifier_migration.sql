-- ============================================================
-- Migration: Auto-increment formatted identifier codes
--   - public.referrers.referrer_code         -> NA_CLIENT_01
--   - public.referral_requests.request_code  -> NA_REQUEST_01
-- Idempotent: safe to re-run on existing databases.
-- ============================================================

BEGIN;

-- 1. Helper function to format sequence values without truncating >= 100
CREATE OR REPLACE FUNCTION public.format_identifier(prefix TEXT, seq_val BIGINT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT prefix || LPAD(seq_val::text, GREATEST(2, LENGTH(seq_val::text)), '0');
$$;

-- 2. Sequences for auto-incrementing formatted identifiers
CREATE SEQUENCE IF NOT EXISTS public.referrer_code_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

CREATE SEQUENCE IF NOT EXISTS public.request_code_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;

-- 3. Add referrer_code column to public.referrers
ALTER TABLE public.referrers
  ADD COLUMN IF NOT EXISTS referrer_code VARCHAR(50);

-- Backfill existing referrers that do not yet have a referrer_code
WITH max_existing AS (
  SELECT COALESCE(
    MAX(CAST(SUBSTRING(referrer_code FROM '[0-9]+$') AS BIGINT)),
    0
  ) AS base_num
  FROM public.referrers
  WHERE referrer_code ~ '^NA_CLIENT_[0-9]+$'
),
numbered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id ASC) AS rn
  FROM public.referrers
  WHERE referrer_code IS NULL
)
UPDATE public.referrers r
SET referrer_code = public.format_identifier('NA_CLIENT_', m.base_num + n.rn)
FROM numbered n
CROSS JOIN max_existing m
WHERE r.id = n.id;

-- Sync sequence so next insert continues after the highest existing code
SELECT setval(
  'public.referrer_code_seq',
  COALESCE(
    (SELECT MAX(CAST(SUBSTRING(referrer_code FROM '[0-9]+$') AS BIGINT))
     FROM public.referrers
     WHERE referrer_code ~ '^NA_CLIENT_[0-9]+$'),
    0
  ) + 1,
  false
);

-- Enforce DEFAULT, NOT NULL, and UNIQUE on referrer_code
ALTER TABLE public.referrers
  ALTER COLUMN referrer_code
  SET DEFAULT public.format_identifier('NA_CLIENT_', nextval('public.referrer_code_seq'));

ALTER TABLE public.referrers
  ALTER COLUMN referrer_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referrers_referrer_code_key'
      AND conrelid = 'public.referrers'::regclass
  ) THEN
    ALTER TABLE public.referrers
      ADD CONSTRAINT referrers_referrer_code_key UNIQUE (referrer_code);
  END IF;
END $$;

-- 4. Add request_code column to public.referral_requests
ALTER TABLE public.referral_requests
  ADD COLUMN IF NOT EXISTS request_code VARCHAR(50);

-- Backfill existing referral_requests that do not yet have a request_code
WITH max_existing AS (
  SELECT COALESCE(
    MAX(CAST(SUBSTRING(request_code FROM '[0-9]+$') AS BIGINT)),
    0
  ) AS base_num
  FROM public.referral_requests
  WHERE request_code ~ '^NA_REQUEST_[0-9]+$'
),
numbered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY id ASC) AS rn
  FROM public.referral_requests
  WHERE request_code IS NULL
)
UPDATE public.referral_requests rr
SET request_code = public.format_identifier('NA_REQUEST_', m.base_num + n.rn)
FROM numbered n
CROSS JOIN max_existing m
WHERE rr.id = n.id;

-- Sync sequence so next insert continues after the highest existing code
SELECT setval(
  'public.request_code_seq',
  COALESCE(
    (SELECT MAX(CAST(SUBSTRING(request_code FROM '[0-9]+$') AS BIGINT))
     FROM public.referral_requests
     WHERE request_code ~ '^NA_REQUEST_[0-9]+$'),
    0
  ) + 1,
  false
);

-- Enforce DEFAULT, NOT NULL, and UNIQUE on request_code
ALTER TABLE public.referral_requests
  ALTER COLUMN request_code
  SET DEFAULT public.format_identifier('NA_REQUEST_', nextval('public.request_code_seq'));

ALTER TABLE public.referral_requests
  ALTER COLUMN request_code SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'referral_requests_request_code_key'
      AND conrelid = 'public.referral_requests'::regclass
  ) THEN
    ALTER TABLE public.referral_requests
      ADD CONSTRAINT referral_requests_request_code_key UNIQUE (request_code);
  END IF;
END $$;

COMMIT;
