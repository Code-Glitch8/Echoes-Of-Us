import { CHAPTER_CLUES, CHAPTER_TITLES } from '../data/narrative'
import type { ChapterId } from '../data/types'

export function JournalModal({
  collectedIds,
  onClose,
}: {
  collectedIds: string[]
  onClose: () => void
}) {
  const chapters = [1, 2, 3, 4, 5, 6] as ChapterId[]
  const totalClues = chapters.reduce((acc, ch) => acc + CHAPTER_CLUES[ch].length, 0)

  return (
    <section className="overlay-screen" onClick={onClose}>
      <div className="modal-panel journal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-kicker">MEMORY JOURNAL · {collectedIds.length}/{totalClues}</div>
        <h2>RECOVERED FRAGMENTS</h2>
        <p className="panel-subtitle">Clues found across the six rooms.</p>

        <div className="journal-list">
          {chapters.map((ch) =>
            CHAPTER_CLUES[ch].map((clue) => {
              const found = collectedIds.includes(clue.id)
              return (
                <div key={clue.id} className={found ? 'journal-entry found' : 'journal-entry locked'}>
                  <span className="chapter-code">{CHAPTER_TITLES[ch].code} · {CHAPTER_TITLES[ch].name}</span>
                  <strong>{found ? clue.title : 'Undiscovered Fragment'}</strong>
                  <p>{found ? clue.excerpt : 'Explore this chapter carefully and press E near objects of interest.'}</p>
                </div>
              )
            }),
          )}
        </div>

        <div className="panel-actions">
          <button className="primary-button" onClick={onClose}>CLOSE (J)</button>
        </div>
      </div>
    </section>
  )
}
