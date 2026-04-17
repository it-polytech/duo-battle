import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { loadJsonDocument, saveJsonDocument } from '../lib/jsonDocuments'

const HISTORY_DOCUMENT_ID = 'timer-history'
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
  return Object.fromEntries(
    TEAM_SLOTS.map((team) => [
      team.key,
      {
        elapsedMs: 0,
        isRunning: false,
        matchId: null,
        startedAt: null,
      },
    ])
  )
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

function normalizeManualTime(value) {
  const trimmedValue = value.trim()
  const match = /^(\d+):(\d{2}):(\d{2})$/.exec(trimmedValue)
  if (!match) {
    return null
  }

  const [, minutes, seconds, centiseconds] = match
  if (Number(seconds) > 59 || Number(centiseconds) > 99) {
    return null
  }

  return `${String(Number(minutes)).padStart(2, '0')}:${seconds}:${centiseconds}`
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

function normalizeHistoryData(payload) {
  const rawHistory = Array.isArray(payload) ? payload : payload?.history

  if (!Array.isArray(rawHistory)) {
    return []
  }

  return rawHistory
    .map((item, index) => normalizeHistoryEntry(item, index + 1))
    .filter(Boolean)
}

function TimerPage() {
  const [history, setHistory] = useState([])
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false)
  const [availableTeams, setAvailableTeams] = useState([])
  const [selectedTeamIds, setSelectedTeamIds] = useState(createInitialSelectedTeamIds)
  const [teamTimers, setTeamTimers] = useState(createInitialTeamTimes)
  const [entryPendingDeletion, setEntryPendingDeletion] = useState(null)
  const [entryPendingEdit, setEntryPendingEdit] = useState(null)
  const [editedTimeValue, setEditedTimeValue] = useState('')
  const [editTimeError, setEditTimeError] = useState('')
  const [isClearHistoryPending, setIsClearHistoryPending] = useState(false)
  const [teamsLoadError, setTeamsLoadError] = useState('')
  const [historyLoadError, setHistoryLoadError] = useState('')
  const [historySaveError, setHistorySaveError] = useState('')
  const [isLoadingTeams, setIsLoadingTeams] = useState(true)
  const nextHistoryIdRef = useRef(1)
  const nextMatchIdRef = useRef(1)
  const hasRunningTimer = Object.values(teamTimers).some((timer) => timer.isRunning)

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
    let isCancelled = false

    async function loadRemoteHistory() {
      setHistoryLoadError('')

      try {
        const remoteHistory = await loadJsonDocument(HISTORY_DOCUMENT_ID)
        const normalizedHistory = normalizeHistoryData(remoteHistory)

        if (isCancelled) {
          return
        }

        setHistory(normalizedHistory)
        nextHistoryIdRef.current =
          normalizedHistory.reduce((maxId, item) => Math.max(maxId, item.id), 0) + 1
        nextMatchIdRef.current =
          normalizedHistory.reduce(
            (maxId, item) => Math.max(maxId, item.matchId),
            0
          ) + 1
        setHasLoadedHistory(true)
      } catch (error) {
        if (!isCancelled) {
          setHistory([])
          setHistoryLoadError(
            error instanceof Error
              ? error.message
              : 'Impossibile caricare la classifica da Supabase.'
          )
          setHasLoadedHistory(true)
        }
      }
    }

    loadRemoteHistory()

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    if (!hasLoadedHistory) {
      return
    }

    let isCancelled = false

    async function saveRemoteHistory() {
      try {
        await saveJsonDocument(HISTORY_DOCUMENT_ID, { history })
        if (!isCancelled) {
          setHistorySaveError('')
        }
      } catch (error) {
        if (!isCancelled) {
          setHistorySaveError(
            error instanceof Error
              ? error.message
              : 'Impossibile salvare la classifica su Supabase.'
          )
        }
      }
    }

    saveRemoteHistory()

    return () => {
      isCancelled = true
    }
  }, [history, hasLoadedHistory])

  useEffect(() => {
    if (!hasRunningTimer) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      const now = Date.now()
      setTeamTimers((previousTimers) =>
        Object.fromEntries(
          Object.entries(previousTimers).map(([teamKey, timer]) => [
            teamKey,
            timer.isRunning && timer.startedAt
              ? {
                  ...timer,
                  elapsedMs: now - timer.startedAt,
                }
              : timer,
          ])
        )
      )
    }, 10)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [hasRunningTimer])

  const handleStartForTeam = (teamKey) => {
    const selectedTeam = getSelectedTeam(teamKey)
    const timer = teamTimers[teamKey]

    if (
      !selectedTeam ||
      timer?.isRunning ||
      hasDuplicateSelectedTeam ||
      hasRecordedTimeForTeam(selectedTeam)
    ) {
      return
    }

    const matchId = nextMatchIdRef.current
    nextMatchIdRef.current += 1

    setTeamTimers((previousTimers) => ({
      ...previousTimers,
      [teamKey]: {
        elapsedMs: 0,
        isRunning: true,
        matchId,
        startedAt: Date.now(),
      },
    }))
  }

  const handleStartAllTeams = () => {
    if (!canStartAllTeams) {
      return
    }

    const now = Date.now()
    const nextTimers = {}

    TEAM_SLOTS.forEach((slot) => {
      nextTimers[slot.key] = {
        elapsedMs: 0,
        isRunning: true,
        matchId: nextMatchIdRef.current,
        startedAt: now,
      }
      nextMatchIdRef.current += 1
    })

    setTeamTimers((previousTimers) => ({
      ...previousTimers,
      ...nextTimers,
    }))
  }

  const handleTeamSelection = (teamKey, value) => {
    setSelectedTeamIds((prev) => ({
      ...prev,
      [teamKey]: value,
    }))
    setTeamTimers((previousTimers) => ({
      ...previousTimers,
      [teamKey]: {
        elapsedMs: 0,
        isRunning: false,
        matchId: null,
        startedAt: null,
      },
    }))
  }

  const getSelectedTeam = (teamKey) =>
    availableTeams.find((team) => team.id === selectedTeamIds[teamKey])

  const handleStopForTeam = (teamKey) => {
    const selectedTeam = getSelectedTeam(teamKey)
    const timer = teamTimers[teamKey]

    if (!timer?.isRunning || !selectedTeam) {
      return
    }

    const elapsedMs = timer.startedAt ? Date.now() - timer.startedAt : timer.elapsedMs
    const entryId = nextHistoryIdRef.current
    const matchId = timer.matchId || nextMatchIdRef.current
    nextHistoryIdRef.current += 1

    setHistory((previousRuns) => [
      { id: entryId, matchId, value: `${selectedTeam.nome}: ${formatTime(elapsedMs)}` },
      ...previousRuns,
    ])

    setTeamTimers((previousTimers) => ({
      ...previousTimers,
      [teamKey]: {
        ...previousTimers[teamKey],
        elapsedMs,
        isRunning: false,
        startedAt: null,
      },
    }))
  }

  const handleRequestDeleteEntry = (entry) => {
    setEntryPendingDeletion(entry)
  }

  const handleRequestEditEntry = (entry) => {
    const separatorIndex = entry.value.lastIndexOf(': ')
    setEntryPendingEdit(entry)
    setEditedTimeValue(separatorIndex > -1 ? entry.value.slice(separatorIndex + 2) : '')
    setEditTimeError('')
  }

  const handleCancelEditEntry = () => {
    setEntryPendingEdit(null)
    setEditedTimeValue('')
    setEditTimeError('')
  }

  const handleConfirmEditEntry = () => {
    if (!entryPendingEdit) {
      return
    }

    const normalizedTime = normalizeManualTime(editedTimeValue)
    if (!normalizedTime) {
      setEditTimeError('Use MM:SS:CC')
      return
    }

    const teamName = extractTeamName(entryPendingEdit.value)
    setHistory((previousRuns) =>
      previousRuns.map((entry) =>
        entry.id === entryPendingEdit.id
          ? {
              ...entry,
              value: `${teamName}: ${normalizedTime}`,
            }
          : entry
      )
    )
    setEntryPendingEdit(null)
    setEditedTimeValue('')
    setEditTimeError('')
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

    return teamTimers[teamKey]?.elapsedMs || 0
  }
  const hasRecordedTimeForTeam = (team) =>
    Boolean(team) &&
    history.some((entry) => extractTeamName(entry.value) === team.nome)
  const getRecordedTimeForTeam = (team) => {
    if (!team) {
      return ''
    }

    const entry = history.find((historyEntry) => extractTeamName(historyEntry.value) === team.nome)
    const separatorIndex = entry?.value.lastIndexOf(': ') ?? -1
    return separatorIndex > -1 ? entry.value.slice(separatorIndex + 2) : ''
  }
  const selectedTeamIdsInUse = Object.values(selectedTeamIds).filter(Boolean)
  const hasDuplicateSelectedTeam =
    new Set(selectedTeamIdsInUse).size !== selectedTeamIdsInUse.length
  const hasSelectedTeam = selectedTeamIdsInUse.length > 0
  const canStartAllTeams =
    !isLoadingTeams &&
    !hasDuplicateSelectedTeam &&
    !hasRunningTimer &&
    TEAM_SLOTS.every((slot) => {
      const selectedTeam = getSelectedTeam(slot.key)
      const timer = teamTimers[slot.key]
      return selectedTeam && !timer?.isRunning && !hasRecordedTimeForTeam(selectedTeam)
    })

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
                  <span className="history-team">{teamLabel}</span>
                  {': '}
                  <strong className="history-time">{timeLabel}</strong>
                </div>
                <div className="history-entry-actions">
                  <button
                    className="history-edit-button"
                    type="button"
                    onClick={() => handleRequestEditEntry(entry)}
                    aria-label={`Edit ${teamLabel}`}
                  >
                    Edit
                  </button>
                  <button
                    className="history-delete-button"
                    type="button"
                    onClick={() => handleRequestDeleteEntry(entry)}
                    aria-label={`Elimina ${teamLabel}`}
                  >
                    X
                  </button>
                </div>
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
          className="timer-start-all-button"
          type="button"
          onClick={handleStartAllTeams}
          disabled={!canStartAllTeams}
        >
          Start all
        </button>
        {teamsLoadError ? (
          <p className="timer-warning">{teamsLoadError}</p>
        ) : null}
        {historyLoadError || historySaveError ? (
          <p className="timer-warning">{historyLoadError || historySaveError}</p>
        ) : null}
        {!hasRunningTimer && (!hasSelectedTeam || hasDuplicateSelectedTeam || isLoadingTeams) ? (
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
            const timer = teamTimers[slot.key]
            const hasRecordedTime = hasRecordedTimeForTeam(selectedTeam)

            return (
              <article className={`team-card team-card-${slot.key}`} key={slot.key}>
                <select
                  className="team-select"
                  value={selectedTeamIds[slot.key]}
                  onChange={(event) => handleTeamSelection(slot.key, event.target.value)}
                  disabled={isLoadingTeams || timer?.isRunning}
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
                <div className="team-timer-actions">
                  <button
                    className="team-start-button"
                    type="button"
                    onClick={() => handleStartForTeam(slot.key)}
                    disabled={
                      isLoadingTeams ||
                      !selectedTeam ||
                      timer?.isRunning ||
                      hasDuplicateSelectedTeam ||
                      hasRecordedTime
                    }
                    aria-label={`Start ${selectedTeam?.nome || slot.fallbackName}`}
                  >
                    ▶
                  </button>
                  <button
                    className="team-stop-button"
                    type="button"
                    onClick={() => handleStopForTeam(slot.key)}
                    disabled={!timer?.isRunning || !selectedTeam}
                    aria-label={`Stop ${selectedTeam?.nome || slot.fallbackName}`}
                  >
                    ■
                  </button>
                </div>
              </article>
            )
          })}
        </section>
      </section>

      <aside className="teams-summary-panel">
        <h2 className="teams-summary-title">Teams</h2>
        <div className="teams-summary-list">
          {isLoadingTeams ? (
            <p className="teams-summary-empty">Loading teams</p>
          ) : availableTeams.length > 0 ? (
            availableTeams.map((team, index) => {
              const recordedTime = getRecordedTimeForTeam(team)

              return (
                <article className="teams-summary-card" key={team.id}>
                  <h3 className="teams-summary-team-name">
                    <span>
                      {index + 1}. {team.nome}
                    </span>
                    {recordedTime ? (
                      <span className="teams-summary-time">{recordedTime}</span>
                    ) : null}
                  </h3>
                  <ul className="teams-summary-members">
                    {team.partecipanti.map((participant) => (
                      <li key={`${team.id}-${participant}`}>{participant}</li>
                    ))}
                  </ul>
                </article>
              )
            })
          ) : (
            <p className="teams-summary-empty">No teams</p>
          )}
        </div>
      </aside>

      <div className="corner-actions">
        <Link className="corner-action" to="/print">
          PRINT
        </Link>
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

      {entryPendingEdit ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-entry-title"
          >
            <h2 className="confirm-modal-title" id="edit-entry-title">
              Edit time
            </h2>
            <p className="confirm-modal-text">
              {extractTeamName(entryPendingEdit.value)}
            </p>
            <input
              className="time-edit-input"
              type="text"
              value={editedTimeValue}
              onChange={(event) => {
                setEditedTimeValue(event.target.value)
                setEditTimeError('')
              }}
              placeholder="MM:SS:CC"
              inputMode="numeric"
              autoFocus
            />
            {editTimeError ? (
              <p className="teams-editor-error">{editTimeError}</p>
            ) : null}
            <div className="confirm-modal-actions">
              <button
                className="confirm-modal-button confirm-modal-button-secondary"
                type="button"
                onClick={handleCancelEditEntry}
              >
                Cancel
              </button>
              <button
                className="confirm-modal-button confirm-modal-button-primary"
                type="button"
                onClick={handleConfirmEditEntry}
              >
                Save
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

    </main>
  )
}

export default TimerPage
