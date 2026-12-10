import { useState } from 'react'
import { BOOKS } from '../scripture/books'
import { useLanguage } from '../i18n/useLanguage'
import { BookAuthorSheet } from './BookAuthorSheet'
import { ReadChrome } from './ReadChrome'

type ChapterPickerProps = {
  bookIndex: number
  onOpenBook: (bookIndex: number) => void
  onOpenChapter: (chapter: number) => void
}

export function ChapterPicker({ bookIndex, onOpenBook, onOpenChapter }: ChapterPickerProps) {
  const { t } = useLanguage()
  const [aboutOpen, setAboutOpen] = useState(false)
  const book = BOOKS[bookIndex]
  const chapters = Array.from({ length: book.chapters }, (_, index) => index + 1)

  return (
    <section>
      <ReadChrome bookIndex={bookIndex} chapter={null} onChangeBook={onOpenBook} onChangeChapter={onOpenChapter} />
      <button
        type="button"
        className="button button-ghost button-block author-chapter-entry"
        aria-haspopup="dialog"
        onClick={() => setAboutOpen(true)}
      >
        {t('aboutThisBook')}
      </button>
      <h2 className="related-heading">{t('chapters')}</h2>
      <div className="chapter-grid">
        {chapters.map((chapter) => (
          <button key={chapter} type="button" className="chapter-link" onClick={() => onOpenChapter(chapter)}>
            {chapter}
          </button>
        ))}
      </div>
      {aboutOpen ? <BookAuthorSheet bookIndex={bookIndex} onClose={() => setAboutOpen(false)} /> : null}
    </section>
  )
}
