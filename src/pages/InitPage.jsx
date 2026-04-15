import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadJsonDocument, saveJsonDocument } from '../lib/jsonDocuments'

function normalizePeople(payload) {
  if (!payload || !Array.isArray(payload.people)) {
    return []
  }

  return payload.people
    .map((person) => (typeof person === 'string' ? person.trim() : ''))
    .filter(Boolean)
}

function normalizeTeams(payload) {
  if (!payload || !Array.isArray(payload.squadre)) {
    return []
  }

  return payload.squadre
    .map((team, index) => ({
      id: typeof team.id === 'string' && team.id.trim() ? team.id.trim() : `team-${index + 1}`,
      nome:
        typeof team.nome === 'string' && team.nome.trim()
          ? team.nome.trim()
          : `Squadra ${index + 1}`,
      partecipanti: Array.isArray(team.partecipanti)
        ? team.partecipanti
            .map((participant) =>
              typeof participant === 'string' ? participant.trim() : ''
            )
            .filter(Boolean)
        : [],
    }))
    .filter((team) => team.nome)
}

function shuffle(items) {
  const shuffledItems = [...items]

  for (let index = shuffledItems.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    const currentItem = shuffledItems[index]
    shuffledItems[index] = shuffledItems[randomIndex]
    shuffledItems[randomIndex] = currentItem
  }

  return shuffledItems
}

function buildRandomTeams(people, teamCount, membersPerTeam) {
  const shuffledPeople = shuffle(people)

  return Array.from({ length: teamCount }, (_, index) => {
    const startIndex = index * membersPerTeam
    const partecipanti = shuffledPeople.slice(startIndex, startIndex + membersPerTeam)

    return {
      id: `team-${index + 1}`,
      nome: `Squadra ${index + 1}`,
      partecipanti,
    }
  })
}

function InitPage() {
  const [people, setPeople] = useState([])
  const [newPersonName, setNewPersonName] = useState('')
  const [teams, setTeams] = useState([])
  const [teamCount, setTeamCount] = useState(3)
  const [membersPerTeam, setMembersPerTeam] = useState(2)
  const [statusMessage, setStatusMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isCancelled = false

    async function loadRemoteData() {
      setIsLoading(true)
      setStatusMessage('Loading from Supabase...')

      try {
        const [remotePeople, remoteTeams] = await Promise.all([
          loadJsonDocument('people'),
          loadJsonDocument('1'),
        ])

        if (isCancelled) {
          return
        }

        const parsedPeople = normalizePeople(remotePeople)
        const parsedTeams = normalizeTeams(remoteTeams)

        setPeople(parsedPeople)
        setTeams(parsedTeams)
        setStatusMessage('')
      } catch (error) {
        if (!isCancelled) {
          setStatusMessage(
            error instanceof Error
              ? error.message
              : 'Impossibile caricare i dati da Supabase'
          )
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    loadRemoteData()

    return () => {
      isCancelled = true
    }
  }, [])

  const handlePersonChange = (personIndex, value) => {
    setPeople((previousPeople) =>
      previousPeople.map((person, index) => (index === personIndex ? value : person))
    )
  }

  const handleRemovePerson = (personIndex) => {
    setPeople((previousPeople) =>
      previousPeople.filter((_, index) => index !== personIndex)
    )
  }

  const handleAddPerson = () => {
    const trimmedName = newPersonName.trim()
    if (!trimmedName) {
      return
    }

    setPeople((previousPeople) => [...previousPeople, trimmedName])
    setNewPersonName('')
  }

  const handleGenerateTeams = () => {
    const cleanPeople = people.map((person) => person.trim()).filter(Boolean)
    const nextTeams = buildRandomTeams(cleanPeople, teamCount, membersPerTeam)
    setTeams(nextTeams)
    setStatusMessage('Teams generated')
  }

  const handleTeamNameChange = (teamId, value) => {
    setTeams((previousTeams) =>
      previousTeams.map((team) =>
        team.id === teamId
          ? {
              ...team,
              nome: value,
            }
          : team
      )
    )
  }

  const handleTeamParticipantChange = (teamId, participantIndex, value) => {
    setTeams((previousTeams) =>
      previousTeams.map((team) =>
        team.id === teamId
          ? {
              ...team,
              partecipanti: team.partecipanti.map((participant, index) =>
                index === participantIndex ? value : participant
              ),
            }
          : team
      )
    )
  }

  const handleRemoveTeamParticipant = (teamId, participantIndex) => {
    setTeams((previousTeams) =>
      previousTeams.map((team) =>
        team.id === teamId
          ? {
              ...team,
              partecipanti: team.partecipanti.filter(
                (_, index) => index !== participantIndex
              ),
            }
          : team
      )
    )
  }

  const handleAddParticipantToTeam = (teamId) => {
    setTeams((previousTeams) =>
      previousTeams.map((team) =>
        team.id === teamId
          ? {
              ...team,
              partecipanti: [...team.partecipanti, ''],
            }
          : team
      )
    )
  }

  const handleSave = async () => {
    const cleanPeople = people.map((person) => person.trim()).filter(Boolean)
    const cleanTeams = teams
      .map((team, index) => ({
        id: team.id || `team-${index + 1}`,
        nome: team.nome.trim() || `Squadra ${index + 1}`,
        partecipanti: team.partecipanti
          .map((participant) => participant.trim())
          .filter(Boolean),
      }))
      .filter((team) => team.nome)

    setPeople(cleanPeople)
    setTeams(cleanTeams)
    setIsSaving(true)
    setStatusMessage('Saving...')

    try {
      await Promise.all([
        saveJsonDocument('people', { people: cleanPeople }),
        saveJsonDocument('1', { squadre: cleanTeams }),
      ])
      setStatusMessage('Saved on Supabase')
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : 'Impossibile salvare su Supabase'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleClearSavedTeams = () => {
    setTeams([])
    setStatusMessage('Teams cleared. Save to update Supabase.')
  }

  const assignedPeopleCounts = teams.reduce((counts, team) => {
    team.partecipanti.forEach((participant) => {
      const trimmedParticipant = participant.trim()
      if (!trimmedParticipant) {
        return
      }

      counts.set(trimmedParticipant, (counts.get(trimmedParticipant) || 0) + 1)
    })

    return counts
  }, new Map())
  const unusedPeopleIndexes = new Set()
  const unusedPeople = people.reduce((unused, person, index) => {
    const trimmedPerson = person.trim()
    if (!trimmedPerson) {
      return unused
    }

    const assignedCount = assignedPeopleCounts.get(trimmedPerson) || 0
    if (assignedCount > 0) {
      assignedPeopleCounts.set(trimmedPerson, assignedCount - 1)
      return unused
    }

    unusedPeopleIndexes.add(index)
    return [...unused, trimmedPerson]
  }, [])

  return (
    <main className="page init-page">
      <header className="init-header">
        <div>
          <h1 className="init-title">INIT</h1>
          <p className="init-subtitle">Build teams from the people list</p>
        </div>
        <Link className="init-back-link" to="/timer">
          Back
        </Link>
      </header>

      <section className="init-layout">
        <aside className="init-panel">
          <h2 className="init-section-title">People</h2>
          <div className="people-list">
            {people.map((person, index) => (
              <div
                className={`person-row ${
                  unusedPeopleIndexes.has(index) ? 'person-row-unused' : ''
                }`}
                key={`${person}-${index}`}
              >
                <input
                  className="init-input"
                  type="text"
                  value={person}
                  onChange={(event) => handlePersonChange(index, event.target.value)}
                  aria-label={`Participant ${index + 1}`}
                />
                <button
                  className="init-icon-button"
                  type="button"
                  onClick={() => handleRemovePerson(index)}
                  aria-label={`Remove ${person || `participant ${index + 1}`}`}
                >
                  X
                </button>
              </div>
            ))}
          </div>
          <div className="person-add-row">
            <input
              className="init-input"
              type="text"
              value={newPersonName}
              onChange={(event) => setNewPersonName(event.target.value)}
              placeholder="New participant"
            />
            <button className="init-button" type="button" onClick={handleAddPerson}>
              Add
            </button>
          </div>
        </aside>

        <section className="init-panel init-main-panel">
          <h2 className="init-section-title">Teams</h2>
          <div className="init-controls">
            <label className="init-label">
              Teams
              <input
                className="init-number-input"
                type="number"
                min="1"
                max="24"
                value={teamCount}
                onChange={(event) =>
                  setTeamCount(Math.max(1, Number(event.target.value) || 1))
                }
              />
            </label>
            <label className="init-label">
              Members
              <input
                className="init-number-input"
                type="number"
                min="1"
                max="12"
                value={membersPerTeam}
                onChange={(event) =>
                  setMembersPerTeam(Math.max(1, Number(event.target.value) || 1))
                }
              />
            </label>
            <button className="init-button" type="button" onClick={handleGenerateTeams}>
              Random
            </button>
            <button
              className="init-button init-button-primary"
              type="button"
              onClick={handleSave}
              disabled={isLoading || isSaving}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
            <button
              className="init-button init-button-danger"
              type="button"
              onClick={handleClearSavedTeams}
            >
              Clear teams
            </button>
          </div>

          {unusedPeople.length > 0 ? (
            <div className="init-unused-panel">
              <p className="init-note">People out</p>
              <div className="init-unused-list">
                {unusedPeople.map((person, index) => (
                  <span className="init-unused-person" key={`${person}-${index}`}>
                    {person}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
          {statusMessage ? <p className="init-status">{statusMessage}</p> : null}

          <div className="init-teams-grid">
            {teams.map((team) => (
              <article className="init-team-card" key={team.id}>
                <input
                  className="init-team-name"
                  type="text"
                  value={team.nome}
                  onChange={(event) => handleTeamNameChange(team.id, event.target.value)}
                  aria-label="Team name"
                />
                <div className="init-team-members">
                  {team.partecipanti.map((participant, index) => (
                    <div className="person-row" key={`${team.id}-${index}`}>
                      <input
                        className="init-input"
                        type="text"
                        value={participant}
                        onChange={(event) =>
                          handleTeamParticipantChange(
                            team.id,
                            index,
                            event.target.value
                          )
                        }
                        aria-label={`${team.nome} participant ${index + 1}`}
                      />
                      <button
                        className="init-icon-button"
                        type="button"
                        onClick={() => handleRemoveTeamParticipant(team.id, index)}
                        aria-label="Remove participant"
                      >
                        X
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className="init-link-button"
                  type="button"
                  onClick={() => handleAddParticipantToTeam(team.id)}
                >
                  Add participant
                </button>
              </article>
            ))}
          </div>
        </section>
      </section>
    </main>
  )
}

export default InitPage
