import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  attributionFrom,
  bookAuthorByIndex,
  bookCopy,
  booksByAuthor,
  profileCopy,
  scholarlyNotes,
  sourceLegend,
  statusLegend,
  type SourceType,
} from '../data/bookAuthors'
import type { MessageKey } from '../i18n/messages'
import { useLanguage } from '../i18n/useLanguage'
import { BOOKS } from '../scripture/books'

type BookAuthorSheetProps = {
  bookIndex: number
  onClose: () => void
}

export function BookAuthorSheet({ bookIndex, onClose }: BookAuthorSheetProps) {
  return <BookAuthorBody key={bookIndex} bookIndex={bookIndex} onClose={onClose} />
}

function BookAuthorBody({ bookIndex, onClose }: BookAuthorSheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const { language, t } = useLanguage()
  const [index, setIndex] = useState(bookIndex)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    closeRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
    }
  }, [])

  const book = BOOKS[index]
  const entry = book ? bookAuthorByIndex(index) : null
  if (!book || !entry) return null

  const { record, profile } = entry
  const copy = bookCopy(record, language)
  const person = profileCopy(profile, language)
  const attr = attributionFrom(copy.author, record.authorshipStatus)
  const notes = scholarlyNotes({ ...record, note: copy.note }, { ...profile, authorshipNote: person.authorshipNote })
  const showScholarly = record.authorshipStatus === 'disputed' || record.authorshipStatus === 'anonymous'
  const others = booksByAuthor(record.authorId).filter((linked) => linked.bookIndex !== index)
  const bookName = book.names[language]
  const sourceKey: Record<SourceType, MessageKey> = {
    eyewitness: 'sourceEyewitness',
    compiled: 'sourceCompiled',
    mixed: 'sourceMixed',
    unknown: 'sourceUnknown',
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="dialog related-sheet author-sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="related-head">
        <div>
          <p className="author-kicker">{t('aboutThisBook')}</p>
          <h2 id={titleId} className="dialog-title">
            {bookName}
          </h2>
        </div>
        <button ref={closeRef} type="button" className="text-button" onClick={onClose}>
          {t('close')}
        </button>
      </div>
      <div className="related-body">
        {attr.unknown ? <p className="author-unknown">{t('authorUnknown')}</p> : null}
        {attr.headingName ? (
          <p className="author-heading">
            {attr.hedge ? t('authorAttributed', { name: attr.headingName }) : attr.headingName}
          </p>
        ) : null}
        <p className="author-label">{t('authorEra')}</p>
        <p className="author-era">{copy.era}</p>
        {showScholarly ? (
          <details key={index} className="author-scholarly">
            <summary>{t('authorScholarly')}</summary>
            <p className="author-legend">{statusLegend(record.authorshipStatus, language)}</p>
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
            {copy.alternativeTheories.length > 0 ? (
              <>
                <h4 className="author-label">{t('authorTheories')}</h4>
                <ul className="author-theories">
                  {copy.alternativeTheories.map((theory) => (
                    <li key={theory}>{theory}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </details>
        ) : (
          <p className="author-note">{copy.note}</p>
        )}

        <h4 className="author-label">{t('authorOccupation')}</h4>
        <p>{copy.occupation}</p>
        <h4 className="author-label">{t(sourceKey[record.sourceType])}</h4>
        <p className="author-legend">{sourceLegend(record.sourceType, language)}</p>
        <p>{copy.sourceNote}</p>
        <h4 className="author-label">{t('authorWrittenTo')}</h4>
        <p>{copy.audience}</p>
        <h4 className="author-label">{t('authorWhy')}</h4>
        <p>{copy.purpose}</p>
        <h4 className="author-label">{t('authorPlace')}</h4>
        <p>{copy.placeWritten}</p>
        <h4 className="author-label">{t('authorCanon')}</h4>
        <p>{copy.canonConnections}</p>

        <section className="author-profile" aria-label={person.name}>
          <h3 className="author-person">{person.name}</h3>
          {person.era !== copy.era ? <p className="author-meta">{person.era}</p> : null}
          <h4 className="author-label">{t('authorBackground')}</h4>
          <p>{person.background}</p>
          <h4 className="author-label">{t('authorRole')}</h4>
          <p>{person.role}</p>
          <h4 className="author-label">{t('authorKeyEvents')}</h4>
          <p>{person.keyEvents}</p>
          <h4 className="author-label">{t('authorOtherBooks')}</h4>
          {others.length === 0 ? (
            <p className="field-note">{t('authorOnlyBook')}</p>
          ) : (
            <ul className="author-books">
              {others.map((linked) => {
                const linkedBook = BOOKS[linked.bookIndex]
                const linkedName = linkedBook?.names[language] ?? linked.id
                return (
                  <li key={linked.id}>
                    <button type="button" className="text-button" onClick={() => setIndex(linked.bookIndex)}>
                      {linkedName}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </dialog>,
    document.body,
  )
}
