create table if not exists public.json_documents (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.json_documents enable row level security;

drop policy if exists "json_documents_select_public" on public.json_documents;
create policy "json_documents_select_public"
on public.json_documents
for select
to anon
using (true);

drop policy if exists "json_documents_insert_public" on public.json_documents;
create policy "json_documents_insert_public"
on public.json_documents
for insert
to anon
with check (id in ('people', '1'));

drop policy if exists "json_documents_update_public" on public.json_documents;
create policy "json_documents_update_public"
on public.json_documents
for update
to anon
using (id in ('people', '1'))
with check (id in ('people', '1'));

insert into public.json_documents (id, data)
values
  (
    'people',
    '{
      "people": [
        "Mario Rossi",
        "Luca Bianchi",
        "Giulia Verdi",
        "Sara Neri",
        "Elena Conti",
        "Marco Galli",
        "Davide Ferri",
        "Anna Riva",
        "Paolo Moretti",
        "Chiara Fontana"
      ]
    }'::jsonb
  ),
  (
    '1',
    '{
      "squadre": [
        {
          "id": "team-1",
          "nome": "Squadra 1",
          "partecipanti": [
            "Mario Rossi",
            "Davide Ferri",
            "Paolo Moretti"
          ]
        },
        {
          "id": "team-2",
          "nome": "Squadra 2",
          "partecipanti": [
            "Chiara Fontana",
            "Luca Bianchi"
          ]
        },
        {
          "id": "team-3",
          "nome": "Squadra 3",
          "partecipanti": [
            "Elena Conti",
            "Sara Neri",
            "Marco Galli"
          ]
        },
        {
          "id": "team-4",
          "nome": "Squadra 4",
          "partecipanti": [
            "Anna Riva",
            "Giulia Verdi",
            "Riccardo Manzato"
          ]
        }
      ]
    }'::jsonb
  )
on conflict (id) do nothing;
