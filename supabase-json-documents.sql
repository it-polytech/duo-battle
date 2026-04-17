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
with check (id in ('people', '1', 'timer-history'));

drop policy if exists "json_documents_update_public" on public.json_documents;
create policy "json_documents_update_public"
on public.json_documents
for update
to anon
using (id in ('people', '1', 'timer-history'))
with check (id in ('people', '1', 'timer-history'));

insert into public.json_documents (id, data)
values
  (
    'people',
    '{
      "people": [
        "Mile Bojanic",
        "Georgi Dimitrov",
        "Leonid Efremov",
        "Miklos Ezias",
        "Petr Finkous",
        "Oleg Gorelov",
        "Radoslav Kopka",
        "Gabriel Nita",
        "Maciej Podsiadlo",
        "Virginijus Ramanauskas",
        "Janis Smits",
        "Franko Tomislav",
        "Wayne Fisher",
        "Michal Wrzosek",
        "Stan Wojcieszczyk",
        "Florian Hau",
        "Cornelia Schmidberger",
        "Radek Valenta",
        "Ioan David",
        "Beata Hajduk",
        "Jorge Morell",
        "Alexandra Höhnlein",
        "Julia Remmele",
        "Nemanja Danilovic",
        "Igor Tyapkir"
      ]
    }'::jsonb
  ),
  (
    '1',
    '{
      "squadre": []
    }'::jsonb
  ),
  (
    'timer-history',
    '{
      "history": []
    }'::jsonb
  )
on conflict (id) do nothing;
