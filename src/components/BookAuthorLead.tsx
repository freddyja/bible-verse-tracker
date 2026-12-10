import { useState } from 'react'
import { attributionFrom, bookAuthorByIndex, bookCopy } from '../data/bookAuthors'
import { useLanguage } from '../i18n/useLanguage'
import { BookAuthorSheet } from './BookAuthorSheet'

/** Short author line for the Study “Then” section. The long introduction stays separate. */
export function BookAuthorLead({ bookIndex }: { bookIndex: number }) {
  const { language, t } = useLanguage()
  const [open, setOpen] = useState(false)
  const entry = bookAuthorByIndex(bookIndex)
  if (!entry) return null
  const attr = attributionFrom(bookCopy(entry.record, language).author, entry.record.authorshipStatus)
  const line = attr.chipName ? t('authorAttributed', { name: attr.chipName }) : t('authorUnknown')

  return (
    <div className="author-lead">
      <p>{line}</p>
      <button type="button" className="text-button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {t('aboutThisBook')}
      </button>
      {open ? <BookAuthorSheet bookIndex={bookIndex} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}
