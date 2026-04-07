import { useEffect, useRef, useState } from 'react'

const HISTORY_STORAGE_KEY = 'duo_challenge_timer_history'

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
      value: entry,
    }
  }

  if (
    entry &&
    typeof entry === 'object' &&
    typeof entry.id === 'number' &&
    typeof entry.value === 'string'
  ) {
    return entry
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

function normalizeTeamName(teamName) {
  return teamName.trim().toLowerCase()
}

function TimerPage() {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [history, setHistory] = useState([])
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false)
  const [teamNames, setTeamNames] = useState({
    teamA: 'Team A',
    teamB: 'Team B',
  })
  const [teamTimes, setTeamTimes] = useState({
    teamA: null,
    teamB: null,
  })
  const [entryPendingDeletion, setEntryPendingDeletion] = useState(null)
  const startTimeRef = useRef(0)
  const accumulatedRef = useRef(0)
  const nextHistoryIdRef = useRef(1)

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
    setElapsedMs(0)
    setTeamTimes({
      teamA: null,
      teamB: null,
    })
    startTimeRef.current = Date.now()
    setIsRunning(true)
  }

  const handleNameChange = (teamKey, value) => {
    setTeamNames((prev) => ({
      ...prev,
      [teamKey]: value,
    }))
  }

  const handleStopForTeam = (teamKey) => {
    if (!isRunning || teamTimes[teamKey] !== null) {
      return
    }

    const teamName =
      (teamKey === 'teamA' ? teamNames.teamA : teamNames.teamB).trim() ||
      (teamKey === 'teamA' ? 'Squadra 1' : 'Squadra 2')
    const entryId = nextHistoryIdRef.current
    nextHistoryIdRef.current += 1

    setHistory((previousRuns) => [
      { id: entryId, value: `${teamName}: ${formatTime(elapsedMs)}` },
      ...previousRuns,
    ])

    setTeamTimes((prev) => {
      const next = {
        ...prev,
        [teamKey]: elapsedMs,
      }

      if (next.teamA !== null && next.teamB !== null) {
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

  const sortedHistory = [...history].sort((firstEntry, secondEntry) => {
    const firstSeparatorIndex = firstEntry.value.lastIndexOf(': ')
    const secondSeparatorIndex = secondEntry.value.lastIndexOf(': ')
    const firstTime =
      firstSeparatorIndex > -1 ? firstEntry.value.slice(firstSeparatorIndex + 2) : ''
    const secondTime =
      secondSeparatorIndex > -1 ? secondEntry.value.slice(secondSeparatorIndex + 2) : ''

    return (
      parseFormattedTimeToMilliseconds(firstTime) -
        parseFormattedTimeToMilliseconds(secondTime) || firstEntry.id - secondEntry.id
    )
  })

  const existingTeamNames = new Set(
    history.map((entry) => normalizeTeamName(extractTeamName(entry.value)))
  )
  const hasDuplicateTeamNameInHistory =
    existingTeamNames.has(normalizeTeamName(teamNames.teamA || 'Squadra 1')) ||
    existingTeamNames.has(normalizeTeamName(teamNames.teamB || 'Squadra 2'))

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
                    {teamLabel} ({entry.id})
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
      </aside>

      <section className="timer-main">
        <h1 className="timer-display">{formatTime(elapsedMs)}</h1>
        <button
          className="timer-button"
          type="button"
          onClick={handleStart}
          disabled={hasDuplicateTeamNameInHistory}
        >
          {'Start'}
        </button>
        {!isRunning && hasDuplicateTeamNameInHistory ? (
          <p className="timer-warning">
            Change team names
          </p>
        ) : null}

        <section className="teams-grid">
          <article className="team-card">
            <input
              className="team-name-input"
              type="text"
              value={teamNames.teamA}
              onChange={(event) => handleNameChange('teamA', event.target.value)}
              placeholder="Nome squadra"
            />
            <button
              className="team-stop-button"
              type="button"
              onClick={() => handleStopForTeam('teamA')}
              disabled={!isRunning || teamTimes.teamA !== null}
            >
              Stop
            </button>
            <p className="team-time">
              Time: {teamTimes.teamA === null ? '--:--:--' : formatTime(teamTimes.teamA)}
            </p>
          </article>

          <article className="team-card">
            <input
              className="team-name-input"
              type="text"
              value={teamNames.teamB}
              onChange={(event) => handleNameChange('teamB', event.target.value)}
              placeholder="Nome squadra"
            />
            <button
              className="team-stop-button"
              type="button"
              onClick={() => handleStopForTeam('teamB')}
              disabled={!isRunning || teamTimes.teamB !== null}
            >
              Stop
            </button>
            <p className="team-time">
              Time: {teamTimes.teamB === null ? '--:--:--' : formatTime(teamTimes.teamB)}
            </p>
          </article>
        </section>
      </section>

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
    </main>
  )
}

export default TimerPage
