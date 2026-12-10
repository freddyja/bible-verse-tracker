import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { attribution, bookAuthorByIndex, booksByAuthor, scholarlyNotes } from '../data/bookAuthors'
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
  const attr = attribution(record)
  const notes = scholarlyNotes(record, profile)
  const showScholarly = record.authorshipStatus === 'disputed' || record.authorshipStatus === 'anonymous'
  const others = booksByAuthor(record.authorId).filter((linked) => linked.bookIndex !== index)
  const bookName = book.names[language]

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
        {language !== 'en' ? <p className="field-note">{t('meaningEnglish')}</p> : null}
        {attr.unknown ? <p className="author-unknown">{t('authorUnknown')}</p> : null}
        {attr.headingName ? (
          <p className="author-heading" lang={attr.hedge ? undefined : 'en'}>
            {attr.hedge ? t('authorAttributed', { name: attr.headingName }) : attr.headingName}
          </p>
        ) : null}
        <p className="author-label">{t('authorEra')}</p>
        <p className="author-era" lang="en">
          {record.era}
        </p>
        {showScholarly ? (
          <details key={index} className="author-scholarly">
            <summary>{t('authorScholarly')}</summary>
            <div lang="en">
              {notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          </details>
        ) : (
          <p className="author-note" lang="en">
            {record.note}
          </p>
        )}

        <section className="author-profile" aria-label={profile.name}>
          <h3 className="author-person" lang="en">
            {profile.name}
          </h3>
          {profile.era !== record.era ? (
            <p className="author-meta" lang="en">
              {profile.era}
            </p>
          ) : null}
          <h4 className="author-label">{t('authorBackground')}</h4>
          <p lang="en">{profile.background}</p>
          <h4 className="author-label">{t('authorRole')}</h4>
          <p lang="en">{profile.role}</p>
          <h4 className="author-label">{t('authorKeyEvents')}</h4>
          <p lang="en">{profile.keyEvents}</p>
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
