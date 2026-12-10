import { useState } from 'react'
import { attribution, bookAuthorByIndex } from '../data/bookAuthors'
import { useLanguage } from '../i18n/useLanguage'
import { BookAuthorSheet } from './BookAuthorSheet'

/** Short author line for the Study “Then” section. The long introduction stays separate. */
export function BookAuthorLead({ bookIndex }: { bookIndex: number }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const entry = bookAuthorByIndex(bookIndex)
  if (!entry) return null
  const attr = attribution(entry.record)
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
