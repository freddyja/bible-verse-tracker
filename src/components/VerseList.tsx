import { useState } from 'react'
import { attributionFrom, bookAuthorByIndex, bookCopy, type AuthorChoice } from '../data/bookAuthors'
import { categoryDisplayName } from '../data/categoryLabel'
import type { Category, Verse } from '../data/types'
import { useLanguage } from '../i18n/useLanguage'
import { BookAuthorSheet } from './BookAuthorSheet'

type VerseListProps = {
  verses: Verse[]
  categories: Category[]
  authors: readonly AuthorChoice[]
  voiceNoteIds: readonly string[]
  totalCount: number
  query: string
  categoryId: string | null
  authorId: string | null
  onQueryChange: (query: string) => void
  onCategoryChange: (categoryId: string | null) => void
  onAuthorChange: (authorId: string | null) => void
  onOpenVerse: (verseId: string) => void
}

function VerseAuthorChip({ bookIndex }: { bookIndex: number }) {
  const { language, showAuthors, t } = useLanguage()
  const [open, setOpen] = useState(false)
  if (!showAuthors) return null
  const entry = bookAuthorByIndex(bookIndex)
  if (!entry) return null
  const attr = attributionFrom(bookCopy(entry.record, language).author, entry.record.authorshipStatus)
  const label = attr.chipName ? t('authorAttributed', { name: attr.chipName }) : t('authorUnknown')
  return (
    <div className="card-author">
      <button type="button" className="author-chip" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? <BookAuthorSheet bookIndex={bookIndex} onClose={() => setOpen(false)} /> : null}
    </div>
  )
}

export function VerseList({
  verses,
  categories,
  authors,
  voiceNoteIds,
  totalCount,
  query,
  categoryId,
  authorId,
  onQueryChange,
  onCategoryChange,
  onAuthorChange,
  onOpenVerse,
}: VerseListProps) {
  const { t } = useLanguage()
  const label = (category: Category) => categoryDisplayName(category, t)
  const activeCategory = categories.find((category) => category.id === categoryId) ?? null
  const activeAuthor = authors.find((author) => author.id === authorId) ?? null
  const categoriesById = new Map(categories.map((category) => [category.id, category]))
  const voices = new Set(voiceNoteIds)
  const trimmedQuery = query.trim()

  let emptyMessage = t('emptyNone')
  if (totalCount > 0 && activeCategory && activeAuthor && trimmedQuery) {
    emptyMessage = t('emptySearchCategoryAuthor', {
      category: label(activeCategory),
      author: activeAuthor.name,
      query: trimmedQuery,
    })
  } else if (totalCount > 0 && activeCategory && activeAuthor) {
    emptyMessage = t('emptyCategoryAuthor', { category: label(activeCategory), author: activeAuthor.name })
  } else if (totalCount > 0 && activeAuthor && trimmedQuery) {
    emptyMessage = t('emptySearchAuthor', { author: activeAuthor.name, query: trimmedQuery })
  } else if (totalCount > 0 && activeAuthor) {
    emptyMessage = t('emptyAuthor', { author: activeAuthor.name })
  } else if (totalCount > 0 && activeCategory && trimmedQuery) {
    emptyMessage = t('emptySearchCategory', { name: label(activeCategory), query: trimmedQuery })
  } else if (totalCount > 0 && trimmedQuery) {
    emptyMessage = t('emptySearch', { query: trimmedQuery })
  } else if (totalCount > 0 && activeCategory) {
    emptyMessage = t('emptyCategory', { name: label(activeCategory) })
  }

  return (
    <div className="list-screen">
      <label className="search">
        <span className="sr-only">{t('searchLabel')}</span>
        <input
          type="search"
          value={query}
          placeholder={t('searchPlaceholder')}
          onChange={(event) => onQueryChange(event.target.value)}
          enterKeyHint="search"
        />
      </label>

      <div className="chips" role="group" aria-label={t('filterLabel')}>
        <button
          type="button"
          className="chip"
          aria-pressed={categoryId === null}
          onClick={() => onCategoryChange(null)}
        >
          {t('all')}
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className="chip"
            aria-pressed={category.id === categoryId}
          onClick={() => onCategoryChange(category.id)}
        >
            {label(category)}
        </button>
        ))}
      </div>

      {authors.length > 0 ? (
        <div className="author-filter">
          <p className="filter-label" id="author-filter-label">
            {t('filterByAuthor')}
          </p>
          <div className="chips" role="group" aria-labelledby="author-filter-label">
            <button type="button" className="chip" aria-pressed={authorId === null} onClick={() => onAuthorChange(null)}>
              {t('all')}
            </button>
            {authors.map((author) => (
              <button
                key={author.id}
                type="button"
                className="chip"
                lang="en"
                aria-pressed={author.id === authorId}
                onClick={() => onAuthorChange(author.id)}
              >
                {author.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="count" aria-live="polite">
        {verses.length === 1 ? t('countOne') : t('countMany', { count: verses.length })}
      </p>

      {verses.length === 0 ? (
        <p className="empty">{emptyMessage}</p>
      ) : (
        <ul className="verse-list">
          {verses.map((verse) => {
            const verseCategories = verse.categoryIds.flatMap((id) => {
              const category = categoriesById.get(id)
              return category ? [category] : []
            })
            const hasVoice = voices.has(verse.id)
            return (
              <li key={verse.id}>
                <article className="verse-card">
                  <button type="button" className="verse-open" onClick={() => onOpenVerse(verse.id)}>
                    <span className="reference">{verse.reference}</span>
                    <span className="verse-text">{verse.text}</span>
                    {verse.note ? <span className="note">{verse.note}</span> : null}
                  </button>
                  {verse.passage ? <VerseAuthorChip bookIndex={verse.passage.bookIndex} /> : null}
                  {verseCategories.length > 0 || hasVoice ? (
                    <div className="card-pills">
                      {hasVoice ? <span className="pill pill-static">{t('voicePill')}</span> : null}
                      {verseCategories.map((category) => (
                        <button
                          key={category.id}
                          type="button"
                          className="pill"
                          onClick={() => onCategoryChange(category.id)}
                        >
                          {label(category)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
