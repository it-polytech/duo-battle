import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadJsonDocument } from '../lib/jsonDocuments'

function normalizeTeamsData(payload) {
  if (!payload || !Array.isArray(payload.squadre)) {
    throw new Error('Il JSON deve contenere la chiave "squadre".')
  }

  return payload.squadre
    .map((team, index) => {
      const id = typeof team.id === 'string' ? team.id.trim() : ''
      const nome = typeof team.nome === 'string' ? team.nome.trim() : ''

      if (!id || !nome) {
        throw new Error(`La squadra ${index + 1} deve avere "id" e "nome".`)
      }

      return {
        id,
        nome,
        partecipanti: Array.isArray(team.partecipanti)
          ? team.partecipanti
              .map((participant) =>
                typeof participant === 'string' ? participant.trim() : ''
              )
              .filter(Boolean)
          : [],
      }
    })
    .filter((team) => team.nome)
}

function PrintPage() {
  const [teams, setTeams] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let isCancelled = false

    async function loadTeams() {
      setIsLoading(true)
      setLoadError('')

      try {
        const remoteTeams = await loadJsonDocument('1')
        const normalizedTeams = normalizeTeamsData(remoteTeams)

        if (!isCancelled) {
          setTeams(normalizedTeams)
        }
      } catch (error) {
        if (!isCancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Impossibile caricare le squadre da Supabase.'
          )
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    loadTeams()

    return () => {
      isCancelled = true
    }
  }, [])

  return (
    <main className="print-page">
      <header className="print-actions">
        <Link className="back-link" to="/timer">
          Timer
        </Link>
        <Link className="back-link" to="/init">
          Init
        </Link>
        <button className="action-button" type="button" onClick={() => window.print()}>
          Print
        </button>
      </header>

      <section className="print-sheet">
        <h1 className="print-title">Teams</h1>

        {isLoading ? (
          <p className="print-message">Loading teams</p>
        ) : loadError ? (
          <p className="print-message print-message-error">{loadError}</p>
        ) : teams.length > 0 ? (
          <div className="print-teams-grid">
            {teams.map((team, index) => (
              <article className="print-team-card" key={team.id}>
                <h2 className="print-team-name">
                  {index + 1}. {team.nome}
                </h2>
                <ul className="print-members-list">
                  {team.partecipanti.map((participant) => (
                    <li key={`${team.id}-${participant}`}>{participant}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        ) : (
          <p className="print-message">No teams</p>
        )}
      </section>
    </main>
  )
}

export default PrintPage
