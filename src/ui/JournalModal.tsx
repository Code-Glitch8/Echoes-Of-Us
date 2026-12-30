import { CHAPTER_CLUES, CHAPTER_TITLES } from '../data/narrative'
import type { ChapterId } from '../data/types'

const ALL_CHAPTERS: readonly ChapterId[] = [1, 2, 3, 4, 5, 6, 7, 8]

export type JournalModalProps = {
  collectedIds: string[]
  onClose: () => void
}

export function JournalModal({ collectedIds, onClose }: JournalModalProps) {
  const collectedSet = new Set(collectedIds)
  const allEntries = ALL_CHAPTERS.flatMap((ch) =>
    (CHAPTER_CLUES[ch] ?? []).map((clue) => ({ chapter: ch, clue })),
  )
  const totalClues = allEntries.length
  const recoveredCount = allEntries.reduce(
    (acc, entry) => (collectedSet.has(entry.clue.id) ? acc + 1 : acc),
    0,
  )

  return (
    <section
      className="overlay-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Memory Journal"
      onClick={onClose}
    >
      <div className="modal-panel journal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-kicker">
          MEMORY JOURNAL · {recoveredCount}/{totalClues}
        </div>
        <h2>RECOVERED FRAGMENTS</h2>
        <p className="panel-subtitle">Fragments recovered across the eight chapters.</p>

        <div className="journal-list">
          {allEntries.map(({ chapter, clue }) => {
            const found = collectedSet.has(clue.id)
            const chapterCode = CHAPTER_TITLES[chapter]?.code ?? `CHAPTER 0${chapter}`
            if (!found) {
              return (
                <div
                  key={clue.id}
                  className="journal-entry locked mystery"
                  aria-label={`${chapterCode} undiscovered fragment`}
                >
                  <div className="journal-mystery-badge" aria-hidden="true">?</div>
                  <div className="journal-entry-body">
                    <span className="chapter-code">{chapterCode}</span>
                    <strong className="mystery-title">???</strong>
                    <p className="mystery-text">??? ??? ???</p>
                  </div>
                </div>
              )
            }
            return (
              <div key={clue.id} className="journal-entry found">
                <div className="journal-entry-body">
                  <span className="chapter-code">
                    {chapterCode} · {CHAPTER_TITLES[chapter]?.name ?? ''}
                  </span>
                  <strong>{clue.title}</strong>
                  <p>{clue.excerpt}</p>
                </div>
              </div>
            )
          })}
        </div>

        <div className="panel-actions">
          <button type="button" className="primary-button" onClick={onClose}>
            CLOSE (J)
          </button>
        </div>
      </div>
    </section>
  )
}
