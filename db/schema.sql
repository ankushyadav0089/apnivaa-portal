-- QR Payment & Document Upload portal schema
-- Safe to run repeatedly. Run with: npm run db:init

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS submissions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id             text NOT NULL UNIQUE,
  access_token_hash     text NOT NULL,
  full_name             text NOT NULL,
  mobile                varchar(10) NOT NULL,
  email                 text,
  utr_number            text NOT NULL UNIQUE,
  amount_paise          integer NOT NULL DEFAULT 99900 CHECK (amount_paise = 99900),
  payment_status        text NOT NULL DEFAULT 'unverified'
                          CHECK (payment_status IN ('unverified', 'verified', 'rejected')),
  documents_status      text NOT NULL DEFAULT 'pending'
                          CHECK (documents_status IN ('pending', 'received')),
  payment_proof_key     text NOT NULL,
  payment_proof_name    text NOT NULL,
  payment_proof_mime    text NOT NULL,
  payment_proof_size    integer NOT NULL CHECK (payment_proof_size > 0),
  ip_hash               text,
  user_agent            text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  verified_at           timestamptz,
  verification_note     text
);

CREATE TABLE IF NOT EXISTS documents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id  uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  original_name  text NOT NULL,
  storage_key    text NOT NULL UNIQUE,
  mime_type      text NOT NULL,
  size_bytes     integer NOT NULL CHECK (size_bytes > 0),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS documents_submission_id_idx
  ON documents (submission_id);

CREATE INDEX IF NOT EXISTS submissions_created_at_idx
  ON submissions (created_at DESC);

-- Keep updated_at accurate without any admin application code.
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS submissions_set_updated_at ON submissions;
CREATE TRIGGER submissions_set_updated_at
  BEFORE UPDATE ON submissions
  FOR EACH ROW
  EXECUTE FUNCTION set_updated_at();
