import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadJsonDocument, saveJsonDocument } from '../lib/jsonDocuments'

const HISTORY_STORAGE_KEY = 'duo_challenge_timer_history'
const TEAM_SLOTS = [
  { key: 'teamA', fallbackName: 'Squadra 1' },
  { key: 'teamB', fallbackName: 'Squadra 2' },
  { key: 'teamC', fallbackName: 'Squadra 3' },
]

function createInitialSelectedTeamIds(availableTeams = []) {
  return Object.fromEntries(
    TEAM_SLOTS.map((slot, index) => [slot.key, availableTeams[index]?.id || ''])
  )
}

function createInitialTeamTimes() {
  return Object.fromEntries(TEAM_SLOTS.map((team) => [team.key, null]))
}

function formatTime(milliseconds) {
  const totalCentiseconds = Math.floor(milliseconds / 10)
  const centiseconds = totalCentiseconds % 100
  const totalSeconds = Math.floor(totalCentiseconds / 100)
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60)

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}:${String(centiseconds).padStart(2, '0')}`
}

function normalizeHistoryEntry(entry, fallbackId) {
  if (typeof entry === 'string') {
    return {
      id: fallbackId,
      matchId: fallbackId,
      value: entry,
    }
  }

  if (
    entry &&
    typeof entry === 'object' &&
    typeof entry.id === 'number' &&
    typeof entry.value === 'string'
  ) {
    return {
      ...entry,
      matchId: typeof entry.matchId === 'number' ? entry.matchId : entry.id,
    }
  }

  return null
}

function parseFormattedTimeToMilliseconds(formattedTime) {
  const match = /^(\d+):(\d{2}):(\d{2})$/.exec(formattedTime)
  if (!match) {
    return Number.POSITIVE_INFINITY
  }

  const [, minutes, seconds, centiseconds] = match
  return (
    Number(minutes) * 60 * 1000 +
    Number(seconds) * 1000 +
    Number(centiseconds) * 10
  )
}

function extractTeamName(entryValue) {
  const separatorIndex = entryValue.lastIndexOf(': ')
  return separatorIndex > -1 ? entryValue.slice(0, separatorIndex) : entryValue
}

function normalizeTeamsData(payload) {
  if (!payload || !Array.isArray(payload.squadre)) {
    throw new Error('Il JSON deve contenere la chiave "squadre".')
  }

  const teamIds = new Set()
  const squadre = payload.squadre.map((team, index) => {
    const id = typeof team.id === 'string' ? team.id.trim() : ''
    const nome = typeof team.nome === 'string' ? team.nome.trim() : ''

    if (!id || !nome) {
      throw new Error(`La squadra ${index + 1} deve avere "id" e "nome".`)
    }

    if (teamIds.has(id)) {
      throw new Error(`L'id "${id}" e duplicato.`)
    }

    if (!Array.isArray(team.partecipanti)) {
      throw new Error(`La squadra "${nome}" deve avere una lista "partecipanti".`)
    }

    teamIds.add(id)

    return {
      id,
      nome,
      partecipanti: team.partecipanti
        .map((participant) =>
          typeof participant === 'string' ? participant.trim() : ''
        )
        .filter(Boolean),
    }
  })

  return { squadre }
}

function formatTeamsJson(availableTeams) {
  return JSON.stringify({ squadre: availableTeams }, null, 2)
}

function TimerPage() {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [history, setHistory] = useState([])
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false)
  const [availableTeams, setAvailableTeams] = useState([])
  const [selectedTeamIds, setSelectedTeamIds] = useState(createInitialSelectedTeamIds)
  const [teamTimes, setTeamTimes] = useState(createInitialTeamTimes)
  const [entryPendingDeletion, setEntryPendingDeletion] = useState(null)
  const [isClearHistoryPending, setIsClearHistoryPending] = useState(false)
  const [isTeamsEditorOpen, setIsTeamsEditorOpen] = useState(false)
  const [teamsEditorValue, setTeamsEditorValue] = useState(
    formatTeamsJson([])
  )
  const [teamsEditorError, setTeamsEditorError] = useState('')
  const [teamsLoadError, setTeamsLoadError] = useState('')
  const [isLoadingTeams, setIsLoadingTeams] = useState(true)
  const [isSavingTeams, setIsSavingTeams] = useState(false)
  const startTimeRef = useRef(0)
  const accumulatedRef = useRef(0)
  const nextHistoryIdRef = useRef(1)
  const nextMatchIdRef = useRef(1)
  const currentMatchIdRef = useRef(null)

  useEffect(() => {
    let isCancelled = false

    async function loadRemoteTeams() {
      setIsLoadingTeams(true)
      setTeamsLoadError('')

      try {
        const remoteTeams = await loadJsonDocument('1')
        const normalizedTeams = normalizeTeamsData(remoteTeams)

        if (isCancelled) {
          return
        }

        setAvailableTeams(normalizedTeams.squadre)
        setSelectedTeamIds(createInitialSelectedTeamIds(normalizedTeams.squadre))
        setTeamsEditorValue(formatTeamsJson(normalizedTeams.squadre))
      } catch (error) {
        if (!isCancelled) {
          setTeamsLoadError(
            error instanceof Error
              ? error.message
              : 'Impossibile caricare le squadre da Supabase.'
          )
        }
      } finally {
        if (!isCancelled) {
          setIsLoadingTeams(false)
        }
      }
    }

    loadRemoteTeams()

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    const rawHistory = window.localStorage.getItem(HISTORY_STORAGE_KEY)
    if (!rawHistory) {
      setHasLoadedHistory(true)
      return
    }

    try {
      const parsed = JSON.parse(rawHistory)
      if (Array.isArray(parsed)) {
        const normalizedHistory = parsed
          .map((item, index) => normalizeHistoryEntry(item, index + 1))
          .filter(Boolean)

        setHistory(normalizedHistory)
        nextHistoryIdRef.current =
          normalizedHistory.reduce((maxId, item) => Math.max(maxId, item.id), 0) + 1
        nextMatchIdRef.current =
          normalizedHistory.reduce(
            (maxId, item) => Math.max(maxId, item.matchId),
            0
          ) + 1
      }
    } catch {
      setHistory([])
    }
    setHasLoadedHistory(true)
  }, [])

  useEffect(() => {
    if (!hasLoadedHistory) {
      return
    }
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history))
  }, [history, hasLoadedHistory])

  useEffect(() => {
    if (!isRunning) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      const now = Date.now()
      setElapsedMs(accumulatedRef.current + (now - startTimeRef.current))
    }, 10)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [isRunning])

  const handleStart = () => {
    accumulatedRef.current = 0
    currentMatchIdRef.current = nextMatchIdRef.current
    nextMatchIdRef.current += 1
    setElapsedMs(0)
    setTeamTimes(createInitialTeamTimes())
    startTimeRef.current = Date.now()
    setIsRunning(true)
  }

  const handleTeamSelection = (teamKey, value) => {
    setSelectedTeamIds((prev) => ({
      ...prev,
      [teamKey]: value,
    }))
  }

  const getSelectedTeam = (teamKey) =>
    availableTeams.find((team) => team.id === selectedTeamIds[teamKey])

  const handleOpenTeamsEditor = () => {
    setTeamsEditorValue(formatTeamsJson(availableTeams))
    setTeamsEditorError('')
    setIsTeamsEditorOpen(true)
  }

  const handleCancelTeamsEditor = () => {
    setIsTeamsEditorOpen(false)
    setTeamsEditorError('')
  }

  const handleSaveTeamsEditor = async () => {
    try {
      const normalizedTeams = normalizeTeamsData(JSON.parse(teamsEditorValue))
      setIsSavingTeams(true)
      await saveJsonDocument('1', normalizedTeams)

      setAvailableTeams(normalizedTeams.squadre)
      setSelectedTeamIds(createInitialSelectedTeamIds(normalizedTeams.squadre))
      setTeamsEditorValue(formatTeamsJson(normalizedTeams.squadre))
      setTeamsLoadError('')
      setTeamsEditorError('')
      setIsTeamsEditorOpen(false)
    } catch (error) {
      setTeamsEditorError(
        error instanceof Error ? error.message : 'JSON non valido.'
      )
    } finally {
      setIsSavingTeams(false)
    }
  }

  const handleStopForTeam = (teamKey) => {
    const selectedTeam = getSelectedTeam(teamKey)

    if (!isRunning || teamTimes[teamKey] !== null || !selectedTeam) {
      return
    }

    const entryId = nextHistoryIdRef.current
    const matchId = currentMatchIdRef.current || nextMatchIdRef.current
    nextHistoryIdRef.current += 1

    setHistory((previousRuns) => [
      { id: entryId, matchId, value: `${selectedTeam.nome}: ${formatTime(elapsedMs)}` },
      ...previousRuns,
    ])

    setTeamTimes((prev) => {
      const next = {
        ...prev,
        [teamKey]: elapsedMs,
      }

      const activeSlots = TEAM_SLOTS.filter((team) => selectedTeamIds[team.key])

      if (activeSlots.every((team) => next[team.key] !== null)) {
        accumulatedRef.current = elapsedMs
        setIsRunning(false)
      }

      return next
    })
  }

  const handleRequestDeleteEntry = (entry) => {
    setEntryPendingDeletion(entry)
  }

  const handleCancelDeleteEntry = () => {
    setEntryPendingDeletion(null)
  }

  const handleConfirmDeleteEntry = () => {
    if (!entryPendingDeletion) {
      return
    }

    setHistory((previousRuns) =>
      previousRuns.filter((entry) => entry.id !== entryPendingDeletion.id)
    )
    setEntryPendingDeletion(null)
  }

  const handleRequestClearHistory = () => {
    setIsClearHistoryPending(true)
  }

  const handleCancelClearHistory = () => {
    setIsClearHistoryPending(false)
  }

  const handleConfirmClearHistory = () => {
    setHistory([])
    nextHistoryIdRef.current = 1
    nextMatchIdRef.current = 1
    currentMatchIdRef.current = null
    setIsClearHistoryPending(false)
  }

  const sortedHistory = [...history].sort((firstEntry, secondEntry) => {
    const firstSeparatorIndex = firstEntry.value.lastIndexOf(': ')
    const secondSeparatorIndex = secondEntry.value.lastIndexOf(': ')
    const firstTime =
      firstSeparatorIndex > -1 ? firstEntry.value.slice(firstSeparatorIndex + 2) : ''
    const secondTime =
      secondSeparatorIndex > -1 ? secondEntry.value.slice(secondSeparatorIndex + 2) : ''

    return (
      parseFormattedTimeToMilliseconds(firstTime) -
        parseFormattedTimeToMilliseconds(secondTime) ||
      firstEntry.matchId - secondEntry.matchId ||
      firstEntry.id - secondEntry.id
    )
  })

  const getDisplayedTeamTime = (teamKey) => {
    if (!selectedTeamIds[teamKey]) {
      return 0
    }

    return teamTimes[teamKey] === null ? elapsedMs : teamTimes[teamKey]
  }
  const selectedTeamIdsInUse = Object.values(selectedTeamIds).filter(Boolean)
  const hasDuplicateSelectedTeam =
    new Set(selectedTeamIdsInUse).size !== selectedTeamIdsInUse.length
  const hasSelectedTeam = selectedTeamIdsInUse.length > 0
  const cannotStart = hasDuplicateSelectedTeam || !hasSelectedTeam

  return (
    <main className="page timer-layout">
      <aside className="history-panel">
        <ul className="history-list">
          {sortedHistory.map((entry, index) => {
            const separatorIndex = entry.value.lastIndexOf(': ')
            const teamLabel = extractTeamName(entry.value)
            const timeLabel =
              separatorIndex > -1 ? entry.value.slice(separatorIndex + 2) : ''

            return (
              <li className="history-line-item" key={`${entry.id}-${index}`}>
                <div className="history-entry-content">
                  <span className="history-rank">{index + 1}.</span>{' '}
                  <span className="history-team">
                    {teamLabel} ({entry.matchId})
                  </span>
                  {': '}
                  <strong className="history-time">{timeLabel}</strong>
                </div>
                <button
                  className="history-delete-button"
                  type="button"
                  onClick={() => handleRequestDeleteEntry(entry)}
                  aria-label={`Elimina ${teamLabel}`}
                >
                  X
                </button>
              </li>
            )
          })}
        </ul>
        <button
          className="history-clear-button"
          type="button"
          onClick={handleRequestClearHistory}
          disabled={history.length === 0}
        >
          Clear ranking
        </button>
      </aside>

      <section className="timer-main">
        <button
          className="timer-button"
          type="button"
          onClick={handleStart}
          disabled={isLoadingTeams || cannotStart}
          aria-label="Start"
        >
          ▶
        </button>
        {teamsLoadError ? (
          <p className="timer-warning">{teamsLoadError}</p>
        ) : null}
        {!isRunning && cannotStart ? (
          <p className="timer-warning">
            {isLoadingTeams
              ? 'Loading teams'
              : hasDuplicateSelectedTeam
                ? 'Change team selection'
                : 'Select a team'}
          </p>
        ) : null}

        <section className="teams-grid">
          {TEAM_SLOTS.map((slot) => {
            const selectedTeam = getSelectedTeam(slot.key)

            return (
              <article className={`team-card team-card-${slot.key}`} key={slot.key}>
                <select
                  className="team-select"
                  value={selectedTeamIds[slot.key]}
                  onChange={(event) => handleTeamSelection(slot.key, event.target.value)}
                  disabled={isLoadingTeams || isRunning}
                  aria-label="Scegli squadra"
                >
                  <option value="">-</option>
                  {availableTeams.map((team) => {
                    const isSelectedInAnotherSlot = TEAM_SLOTS.some(
                      (otherSlot) =>
                        otherSlot.key !== slot.key &&
                        selectedTeamIds[otherSlot.key] === team.id
                    )

                    return (
                      <option
                        key={team.id}
                        value={team.id}
                        disabled={isSelectedInAnotherSlot}
                      >
                        {team.nome}
                      </option>
                    )
                  })}
                </select>
                <ul className="team-participants" aria-hidden={!selectedTeam}>
                  {selectedTeam
                    ? selectedTeam.partecipanti.map((participant) => (
                        <li key={participant}>{participant}</li>
                      ))
                    : null}
                </ul>
                <p className="team-time">{formatTime(getDisplayedTeamTime(slot.key))}</p>
                <button
                  className="team-stop-button"
                  type="button"
                  onClick={() => handleStopForTeam(slot.key)}
                  disabled={!isRunning || teamTimes[slot.key] !== null || !selectedTeam}
                  aria-label={`Stop ${selectedTeam?.nome || slot.fallbackName}`}
                >
                  ■
                </button>
              </article>
            )
          })}
        </section>
      </section>

      <div className="corner-actions">
        <button
          className="corner-action"
          type="button"
          onClick={handleOpenTeamsEditor}
          disabled={isLoadingTeams || isRunning}
        >
          Edit teams
        </button>
        <Link className="corner-action" to="/init">
          INIT
        </Link>
      </div>

      {entryPendingDeletion ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-entry-title"
          >
            <h2 className="confirm-modal-title" id="delete-entry-title">
              Delete
            </h2>
            <p className="confirm-modal-text">
              Delete {extractTeamName(entryPendingDeletion.value)} (
              {entryPendingDeletion.id})?
            </p>
            <div className="confirm-modal-actions">
              <button
                className="confirm-modal-button confirm-modal-button-secondary"
                type="button"
                onClick={handleCancelDeleteEntry}
              >
                Cancel
              </button>
              <button
                className="confirm-modal-button confirm-modal-button-danger"
                type="button"
                onClick={handleConfirmDeleteEntry}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isClearHistoryPending ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-history-title"
          >
            <h2 className="confirm-modal-title" id="clear-history-title">
              Clear ranking
            </h2>
            <p className="confirm-modal-text">
              Delete all ranking rows?
            </p>
            <div className="confirm-modal-actions">
              <button
                className="confirm-modal-button confirm-modal-button-secondary"
                type="button"
                onClick={handleCancelClearHistory}
              >
                Cancel
              </button>
              <button
                className="confirm-modal-button confirm-modal-button-danger"
                type="button"
                onClick={handleConfirmClearHistory}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isTeamsEditorOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="confirm-modal teams-editor-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="teams-editor-title"
          >
            <h2 className="confirm-modal-title" id="teams-editor-title">
              Edit teams
            </h2>
            <textarea
              className="teams-editor-textarea"
              value={teamsEditorValue}
              onChange={(event) => setTeamsEditorValue(event.target.value)}
              spellCheck="false"
            />
            {teamsEditorError ? (
              <p className="teams-editor-error">{teamsEditorError}</p>
            ) : null}
            <div className="confirm-modal-actions">
              <button
                className="confirm-modal-button confirm-modal-button-secondary"
                type="button"
                onClick={handleCancelTeamsEditor}
              >
                Cancel
              </button>
              <button
                className="confirm-modal-button confirm-modal-button-primary"
                type="button"
                onClick={handleSaveTeamsEditor}
                disabled={isSavingTeams}
              >
                {isSavingTeams ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

export default TimerPage
