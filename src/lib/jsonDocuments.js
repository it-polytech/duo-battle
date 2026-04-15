const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
const TABLE_NAME = 'json_documents'

export const isRemoteJsonStoreConfigured = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY
)

function assertRemoteJsonStoreConfigured() {
  if (!isRemoteJsonStoreConfigured) {
    throw new Error('Supabase non e configurato.')
  }
}

function getSupabaseHeaders() {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
  }
}

function getTableUrl(query = '') {
  const baseUrl = SUPABASE_URL.replace(/\/$/, '')
  return `${baseUrl}/rest/v1/${TABLE_NAME}${query}`
}

export async function loadJsonDocument(id) {
  assertRemoteJsonStoreConfigured()

  const response = await fetch(
    getTableUrl(`?id=eq.${encodeURIComponent(id)}&select=data`),
    {
      headers: getSupabaseHeaders(),
    }
  )

  if (!response.ok) {
    throw new Error(`Impossibile caricare "${id}" da Supabase.`)
  }

  const rows = await response.json()
  if (!rows[0]?.data) {
    throw new Error(`Documento "${id}" non trovato su Supabase.`)
  }

  return rows[0].data
}

export async function saveJsonDocument(id, data) {
  assertRemoteJsonStoreConfigured()

  const response = await fetch(getTableUrl('?on_conflict=id'), {
    method: 'POST',
    headers: {
      ...getSupabaseHeaders(),
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      id,
      data,
      updated_at: new Date().toISOString(),
    }),
  })

  if (!response.ok) {
    throw new Error(`Impossibile salvare "${id}" su Supabase.`)
  }

  return data
}
