-- Papelera de archivos del paciente (src/data/documents.ts): al borrar un archivo no se borra la fila, se le pone
-- «deleted_at». Así su clave (doc_key) sigue en la base, cifrada como todo, y el archivo se puede recuperar durante 30
-- días; después se borra de verdad (de aquí y del servidor), como antes. Se sincroniza: lo ve todo el equipo.
-- Sube la versión de la base: un dispositivo sin actualizar dejaría de ver los archivos de la papelera como borrados.
alter table documents add column deleted_at text;

drop trigger sync_documents_update;
create trigger sync_documents_update after update on documents
when (select applying from sync_state) = 0
  and (old.id is not new.id or old.patient_id is not new.patient_id or old.episode_id is not new.episode_id or old.name is not new.name or old.mime is not new.mime or old.size is not new.size or old.doc_key is not new.doc_key or old.source is not new.source or old.form_id is not new.form_id or old.created_at is not new.created_at or old.uploaded_at is not new.uploaded_at or old.deleted_at is not new.deleted_at)
begin
  insert into sync_changes (tbl, pk, op, at, device) values ('documents', new.id, 'upsert', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), (select device from sync_state))
    on conflict (tbl, pk) do update set op = excluded.op, at = excluded.at, device = excluded.device;
  update sync_state set changes = changes + 1;
end;

drop trigger sync_fields_documents;
create trigger sync_fields_documents after update on documents
when (select applying from sync_state) = 0
begin
  insert into sync_fields (tbl, pk, field, at, device)
    select 'documents', new.id, f, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), (select device from sync_state) from (
      select 'patient_id' as f where old.patient_id is not new.patient_id
      union all select 'episode_id' where old.episode_id is not new.episode_id
      union all select 'name' where old.name is not new.name
      union all select 'mime' where old.mime is not new.mime
      union all select 'size' where old.size is not new.size
      union all select 'doc_key' where old.doc_key is not new.doc_key
      union all select 'source' where old.source is not new.source
      union all select 'form_id' where old.form_id is not new.form_id
      union all select 'created_at' where old.created_at is not new.created_at
      union all select 'uploaded_at' where old.uploaded_at is not new.uploaded_at
      union all select 'deleted_at' where old.deleted_at is not new.deleted_at
    ) where true
    on conflict (tbl, pk, field) do update set at = excluded.at, device = excluded.device;
end;
