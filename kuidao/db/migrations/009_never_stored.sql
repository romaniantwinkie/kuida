-- Cercana stops holding Social Security cards, bank details, proof of residency or work permit, and W-9s.
-- Any already uploaded are removed. Each file's key lives only in its database row, so deleting the row
-- leaves the file on disk unreadable; storage_purge lists those files so `node scripts/admin.mjs purge-files`
-- can remove them too. Every caregiver affected gets an audit entry.

create table storage_purge (
  storage_key text primary key,
  reason      text not null,
  queued_at   timestamptz not null default now()
);

with gone as (
  delete from caregiver_documents
  where doc_key in ('ssn_card', 'bank_info', 'work_authorization', 'w9')
  returning user_id, doc_key, storage_key
), queued as (
  insert into storage_purge (storage_key, reason)
  select storage_key, 'never-stored' from gone
  on conflict do nothing
)
insert into audit_log (user_id, action, detail)
select user_id, 'documents.purged', jsonb_build_object('docs', jsonb_agg(doc_key order by doc_key), 'reason', 'Cercana no longer stores these documents')
from gone group by user_id;

delete from document_shares   where doc_key in ('ssn_card', 'bank_info', 'work_authorization', 'w9');
delete from document_requests where doc_key in ('ssn_card', 'bank_info', 'work_authorization', 'w9');
delete from agency_documents  where key     in ('ssn_card', 'bank_info', 'work_authorization', 'w9');
