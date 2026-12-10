import type { Language } from '../i18n/messages.ts'
import { BOOKS } from '../scripture/books.ts'
import raw from './bookAuthors.json' with { type: 'json' }

export type AuthorshipStatus = 'traditional' | 'disputed' | 'anonymous'
export type SourceType = 'eyewitness' | 'compiled' | 'mixed' | 'unknown'

export type BookText = {
  bookName?: string
  author: string
  era: string
  note: string
  occupation: string
  sourceNote: string
  audience: string
  purpose: string
  placeWritten: string
  canonConnections: string
  alternativeTheories: string[]
}

export type BookAuthorRecord = BookText & {
  book: string
  testament: string
  authorId: string
  authorshipStatus: AuthorshipStatus
  sourceType: SourceType
  i18n?: Partial<Record<Exclude<Language, 'en'>, BookText>>
}

export type ProfileText = {
  name: string
  era: string
  background: string
  role: string
  keyEvents: string
  authorshipNote: string
}

export type AuthorProfile = ProfileText & {
  id: string
  books: string[]
  i18n?: Partial<Record<Exclude<Language, 'en'>, ProfileText>>
}

export type BookAuthorEntry = {
  record: BookAuthorRecord
  profile: AuthorProfile
}

export type Attribution = {
  /** Person named on a saved-verse chip. Null means the chip says the author is unknown. */
  chipName: string | null
  /** Name used in the sheet heading. Empty when tradition names nobody. */
  headingName: string
  /** Prefix the heading with “Traditionally attributed to”. */
  hedge: boolean
  /** The book itself names no author. */
  unknown: boolean
}

export type LinkedBook = {
  bookIndex: number
  id: string
}

export type AuthorChoice = {
  id: string
  name: string
}

type LegendI18n = {
  statusLegend: Record<AuthorshipStatus, string>
  sourceTypeLegend: Record<SourceType, string>
}

type AuthorFile = {
  schemaVersion: string
  statusLegend: Record<AuthorshipStatus, string>
  sourceTypeLegend: Record<SourceType, string>
  books: BookAuthorRecord[]
  authors: AuthorProfile[]
  i18n?: Partial<Record<Exclude<Language, 'en'>, LegendI18n>>
}

// The source list calls this book Song of Songs. The reader calls it Song of Solomon.
const BOOK_NAME_ALIAS: Record<string, string> = {
  'Song of Solomon': 'Song of Songs',
}

const ANON_NAMED = /^(?:Anonymous|Anónimo|Anônimo)\s*\((?:traditionally|tradicionalmente)\s+([^)]+)\)\s*$/i
const ANON = /^(?:Anonymous|Anónimo|Anônimo)\b/i
const DISPUTED = /^(?:Disputed|Discutido):\s*(.+)$/i
const TRADITIONALLY_EMPTY = /\s*\((?:traditionally|tradicionalmente)\)/gi
const TRADITIONALLY_NAMED = /\s*\((?:traditionally|tradicionalmente)\s+[^)]+\)/gi
const OR_ANONYMOUS = /\s*\((?:or anonymous|o anónimo|ou anônimo)[\s\S]*$/i
const OR_SPLIT = /\s+(?:or|ou|o)\s+/i

const data = raw as AuthorFile

function tidy(value: string): string {
  return value.replace(/^[«»'"\s]+|[«»'"\s]+$/g, '').replace(/\s+/g, ' ').trim()
}

/** Chip copy stays short. The sheet keeps the fuller attribution. */
function shortChipName(name: string): string {
  return tidy(name.replace(/\s*\([^)]*\)/g, ''))
}

/** The traditional name, without status labels such as “Disputed:” or “(traditionally)”. */
export function traditionalName(author: string): string | null {
  const trimmed = author.trim()
  const anonNamed = trimmed.match(ANON_NAMED)
  if (anonNamed) return tidy(anonNamed[1]) || null
  if (ANON.test(trimmed)) return null
  const disputed = trimmed.match(DISPUTED)
  if (disputed) {
    const head = disputed[1].split(OR_SPLIT)[0] ?? ''
    return tidy(head) || null
  }
  const stripped = tidy(trimmed.replace(TRADITIONALLY_EMPTY, '').replace(TRADITIONALLY_NAMED, '').replace(OR_ANONYMOUS, ''))
  return stripped || null
}

export function attributionFrom(author: string, status: AuthorshipStatus): Attribution {
  const name = traditionalName(author)
  if (status === 'anonymous') {
    return {
      chipName: null,
      headingName: name ?? '',
      hedge: name !== null,
      unknown: true,
    }
  }
  return {
    chipName: name ? shortChipName(name) : null,
    headingName: name ?? author,
    hedge: status === 'disputed',
    unknown: false,
  }
}

export function attribution(record: BookAuthorRecord): Attribution {
  return attributionFrom(record.author, record.authorshipStatus)
}

function pickText(language: Language, english: string, translated?: string): string {
  if (language === 'en') return english
  const value = translated?.trim()
  return value || english
}

function pickList(language: Language, english: readonly string[], translated?: readonly string[]): string[] {
  if (language === 'en' || !translated || translated.length === 0) return [...english]
  return english.map((item, index) => translated[index]?.trim() || item)
}

export function bookCopy(record: BookAuthorRecord, language: Language): BookText {
  const translated = language === 'en' ? undefined : record.i18n?.[language]
  return {
    bookName: pickText(language, record.book, translated?.bookName),
    author: pickText(language, record.author, translated?.author),
    era: pickText(language, record.era, translated?.era),
    note: pickText(language, record.note, translated?.note),
    occupation: pickText(language, record.occupation, translated?.occupation),
    sourceNote: pickText(language, record.sourceNote, translated?.sourceNote),
    audience: pickText(language, record.audience, translated?.audience),
    purpose: pickText(language, record.purpose, translated?.purpose),
    placeWritten: pickText(language, record.placeWritten, translated?.placeWritten),
    canonConnections: pickText(language, record.canonConnections, translated?.canonConnections),
    alternativeTheories: pickList(language, record.alternativeTheories, translated?.alternativeTheories),
  }
}

export function profileCopy(profile: AuthorProfile, language: Language): ProfileText {
  const translated = language === 'en' ? undefined : profile.i18n?.[language]
  return {
    name: pickText(language, profile.name, translated?.name),
    era: pickText(language, profile.era, translated?.era),
    background: pickText(language, profile.background, translated?.background),
    role: pickText(language, profile.role, translated?.role),
    keyEvents: pickText(language, profile.keyEvents, translated?.keyEvents),
    authorshipNote: pickText(language, profile.authorshipNote, translated?.authorshipNote),
  }
}

export function statusLegend(status: AuthorshipStatus, language: Language): string {
  const translated = language === 'en' ? undefined : data.i18n?.[language]?.statusLegend?.[status]
  return pickText(language, data.statusLegend[status], translated)
}

export function sourceLegend(source: SourceType, language: Language): string {
  const translated = language === 'en' ? undefined : data.i18n?.[language]?.sourceTypeLegend?.[source]
  return pickText(language, data.sourceTypeLegend[source], translated)
}

export function authorDataVersion(): string {
  return data.schemaVersion
}

/** Book note, plus the author note when it says something the book note does not. */
export function scholarlyNotes(record: BookAuthorRecord, profile: AuthorProfile): string[] {
  const bookNote = record.note.trim()
  const extra = profile.authorshipNote.trim()
  if (!bookNote) return extra ? [extra] : []
  if (!extra || extra === bookNote || bookNote.includes(extra) || extra.includes(bookNote)) return [bookNote]
  const bookLead = bookNote.split(/(?<=[.!?])\s/)[0] ?? bookNote
  const extraLead = extra.split(/(?<=[.!?])\s/)[0] ?? extra
  if (bookLead === extraLead) return [bookNote]
  return [bookNote, extra]
}

/** Shorter label for filter chips. Drops a trailing parenthetical. */
export function profileLabel(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
}

const profiles = new Map<string, AuthorProfile>()
for (const profile of data.authors) profiles.set(profile.id, profile)

const byEnglishName = new Map<string, BookAuthorRecord>()
for (const record of data.books) byEnglishName.set(record.book, record)

const byBookId = new Map<string, BookAuthorEntry>()
const booksForAuthor = new Map<string, LinkedBook[]>()

BOOKS.forEach((book, bookIndex) => {
  const record = byEnglishName.get(BOOK_NAME_ALIAS[book.names.en] ?? book.names.en)
  if (!record) return
  const profile = profiles.get(record.authorId)
  if (!profile) return
  byBookId.set(book.id, { record, profile })
  const linked = booksForAuthor.get(record.authorId) ?? []
  linked.push({ bookIndex, id: book.id })
  booksForAuthor.set(record.authorId, linked)
})

export function bookAuthor(bookId: string): BookAuthorEntry | null {
  return byBookId.get(bookId) ?? null
}

export function bookAuthorByIndex(bookIndex: number): BookAuthorEntry | null {
  const book = BOOKS[bookIndex]
  if (!book) return null
  return bookAuthor(book.id)
}

export function booksByAuthor(authorId: string): readonly LinkedBook[] {
  return booksForAuthor.get(authorId) ?? []
}

export function bookIndexSet(authorId: string): ReadonlySet<number> {
  const indexes = new Set<number>()
  for (const book of booksByAuthor(authorId)) indexes.add(book.bookIndex)
  return indexes
}

export function authorsForVerses(
  verses: readonly { passage?: { bookIndex: number } | undefined }[],
  language: Language = 'en',
): AuthorChoice[] {
  const firstBook = new Map<string, number>()
  for (const verse of verses) {
    const bookIndex = verse.passage?.bookIndex
    if (bookIndex === undefined) continue
    const entry = bookAuthorByIndex(bookIndex)
    if (!entry) continue
    const previous = firstBook.get(entry.record.authorId)
    if (previous === undefined || bookIndex < previous) firstBook.set(entry.record.authorId, bookIndex)
  }
  const choices: AuthorChoice[] = []
  for (const [id] of [...firstBook.entries()].sort((left, right) => left[1] - right[1])) {
    const profile = profiles.get(id)
    if (!profile) continue
    choices.push({ id, name: profileLabel(profileCopy(profile, language).name) })
  }
  return choices
}
