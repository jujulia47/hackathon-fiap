-- B4-2, item 0: the order of the audit log without the clock.
-- created_at comes from now(), and the clock of the server can go back a few seconds (NTP, the
-- Hyper-V time sync of WSL2 and Docker Desktop: see ADR-018, B3-4). Ordering by created_at then puts
-- a later entry before an earlier one. seq is an identity: each insert takes the next number, so it
-- orders the entries as they were written. Existing rows get their numbers when the column is added.
alter table public.audit_log add column seq bigint generated always as identity;

alter table public.audit_log add constraint audit_log_seq_key unique (seq);

-- The screens read the log of a family newest first (the alerts center, B4-2).
create index audit_log_family_seq_idx on public.audit_log (family_id, seq desc);
