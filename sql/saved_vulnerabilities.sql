-- Run in the Supabase SQL Editor to create the table used by /api/saved

create table if not exists saved_vulnerabilities (
  id bigint generated always as identity primary key,
  cve_id text not null unique,
  description text,
  severity text,
  published timestamptz,
  note text,
  created_at timestamptz not null default now()
);

-- RLS with no policies blocks public access; the server uses the secret key, which bypasses RLS
alter table saved_vulnerabilities enable row level security;

-- Gives the server's role (secret key) access to the table
grant select, insert, delete on table saved_vulnerabilities to service_role;
grant usage, select on sequence saved_vulnerabilities_id_seq to service_role;
