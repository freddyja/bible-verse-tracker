/**
 * Every canon book resolves to an author profile, including books with no Study "Then" introduction.
 */
import { existsSync } from 'node:fs'
import {
  attribution,
  attributionFrom,
  authorDataVersion,
  bookAuthor,
  bookCopy,
  bookIndexSet,
  booksByAuthor,
  profileCopy,
  scholarlyNotes,
  sourceLegend,
  statusLegend,
  traditionalName,
  type AuthorshipStatus,
  type SourceType,
} from '../src/data/bookAuthors.ts'
import { filterVerses } from '../src/data/filter.ts'
import type { Verse } from '../src/data/types.ts'
import { BOOKS } from '../src/scripture/books.ts'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

assert(BOOKS.length === 66, 'the Protestant canon has 66 books')

const authorIds = new Set<string>()
for (const book of BOOKS) {
  const entry = bookAuthor(book.id)
  assert(entry, `${book.names.en} (${book.id}) resolves to an author profile`)
  assert(entry.profile.id === entry.record.authorId, `${book.id} profile id matches the book`)
  assert(entry.profile.name.trim().length > 0, `${book.id} profile has a name`)
  assert(booksByAuthor(entry.record.authorId).some((linked) => linked.id === book.id), `${book.id} is listed for its author`)
  authorIds.add(entry.profile.id)
}

assert(authorIds.size === 32, `32 author profiles are used, found ${authorIds.size}`)
assert(bookAuthor('psa')?.record.authorId === 'david-psalmists', 'Psalms resolves even without a Then introduction')
assert(bookAuthor('isa')?.record.authorId === 'isaiah', 'Isaiah resolves even without a Then introduction')
assert(bookAuthor('sng')?.record.book === 'Song of Songs', 'Song of Solomon uses the Song of Songs record')
assert(bookAuthor('sng')?.record.authorId === 'solomon', 'Song of Solomon resolves to Solomon')
assert(!existsSync('public/scripture/study/then/psa.json'), 'Psalms still has no Then introduction to duplicate')
assert(!existsSync('public/scripture/study/then/isa.json'), 'Isaiah still has no Then introduction to duplicate')

const withoutThen = [
  'lev', 'num', 'deu', '1sa', '2sa', '1ki', '2ki', '1ch', '2ch', 'ecc', 'psa', 'isa', 'jer', 'lam', 'ezk', 'dan', 'hos',
  'amo', 'mic', 'hab', 'zec',
]
for (const id of withoutThen) {
  assert(!existsSync(`public/scripture/study/then/${id}.json`), `${id} is one of the books without a Then file`)
  assert(bookAuthor(id), `${id} still has an author profile`)
}

assert(traditionalName('Moses (traditionally)') === 'Moses', 'drops an empty traditionally marker')
assert(traditionalName('Disputed: Paul or a later follower') === 'Paul', 'uses the traditional name from a disputed label')
assert(traditionalName('Anonymous (about Jonah son of Amittai)') === null, 'Jonah names no traditional author')
assert(traditionalName("'The elder' (traditionally John the apostle)") === 'The elder', 'keeps the name the book itself uses')

const ephesians = bookAuthor('eph')
assert(ephesians, 'Ephesians')
const ephAttr = attribution(ephesians.record)
assert(ephAttr.chipName === 'Paul' && ephAttr.hedge && !ephAttr.unknown, 'Ephesians is traditionally attributed to Paul')

const hebrews = bookAuthor('heb')
assert(hebrews, 'Hebrews')
const hebAttr = attribution(hebrews.record)
assert(hebAttr.chipName === null && hebAttr.unknown && hebAttr.hedge && hebAttr.headingName === 'Paul', 'Hebrews stays anonymous, with Paul as the tradition')

const jonah = bookAuthor('jon')
assert(jonah, 'Jonah')
const jonahAttr = attribution(jonah.record)
assert(jonahAttr.chipName === null && jonahAttr.headingName === '' && !jonahAttr.hedge, 'Jonah is author unknown with no traditional name')

const romans = bookAuthor('rom')
assert(romans, 'Romans')
const romansAttr = attribution(romans.record)
assert(!romansAttr.hedge && romansAttr.chipName === 'Paul', 'Romans names Paul without the disputed heading')
const psalmsAttr = attribution(bookAuthor('psa')!.record)
assert(
  psalmsAttr.chipName === 'David and other psalmists',
  'the Psalms chip drops the long list of other psalmists',
)
assert(scholarlyNotes(romans.record, romans.profile).length >= 1, 'Romans keeps its attribution note')

const isaiah = bookAuthor('isa')
assert(isaiah, 'Isaiah')
assert(scholarlyNotes(isaiah.record, isaiah.profile).length === 1, 'Isaiah does not repeat the same scholarly sentence')

const paulBooks = bookIndexSet('paul')
const sample: Verse[] = [
  {
    id: 'rom',
    reference: 'Romans 1:1',
    text: 'Paul',
    note: '',
    categoryIds: ['cat-comfort'],
    passage: { bookIndex: BOOKS.findIndex((book) => book.id === 'rom'), chapter: 1, verse: 1 },
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'psa',
    reference: 'Psalm 23:1',
    text: 'shepherd',
    note: '',
    categoryIds: [],
    passage: { bookIndex: BOOKS.findIndex((book) => book.id === 'psa'), chapter: 23, verse: 1 },
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'free',
    reference: 'a line I wrote',
    text: 'Paul',
    note: '',
    categoryIds: [],
    createdAt: 0,
    updatedAt: 0,
  },
]
const byPaul = filterVerses(sample, '', null, paulBooks)
assert(byPaul.length === 1 && byPaul[0]?.id === 'rom', 'author filter keeps only books by that author')
assert(filterVerses(sample, 'shepherd', null, null).length === 1, 'search still works when no author is selected')

assert(authorDataVersion() === '1.3', 'author data is schema 1.3')

const sourceTypes = new Set<SourceType>(['eyewitness', 'compiled', 'mixed', 'unknown'])
const bookFields = [
  'author',
  'era',
  'note',
  'occupation',
  'sourceNote',
  'audience',
  'purpose',
  'placeWritten',
  'canonConnections',
] as const
const profileFields = ['name', 'era', 'background', 'role', 'keyEvents', 'authorshipNote'] as const

for (const book of BOOKS) {
  const entry = bookAuthor(book.id)
  assert(entry, book.id)
  const record = entry.record
  assert(sourceTypes.has(record.sourceType), `${book.id} has a source type`)
  for (const field of bookFields) {
    assert(record[field].trim().length > 0, `${book.id} ${field} is present`)
  }
  const disputed = record.authorshipStatus === 'disputed' || record.authorshipStatus === 'anonymous'
  assert(disputed === record.alternativeTheories.length > 0, `${book.id} theories match its status`)
  for (const language of ['es', 'pt'] as const) {
    const copy = bookCopy(record, language)
    assert(copy.bookName && copy.bookName.trim().length > 0, `${book.id} ${language} book name`)
    for (const field of bookFields) {
      assert(copy[field].trim().length > 0, `${book.id} ${language} ${field}`)
    }
    if (disputed) {
      assert(copy.alternativeTheories.length === record.alternativeTheories.length, `${book.id} ${language} theories`)
      for (const theory of copy.alternativeTheories) assert(theory.trim().length > 0, `${book.id} ${language} theory text`)
    } else {
      assert(copy.alternativeTheories.length === 0, `${book.id} ${language} has no theories`)
    }
    const person = profileCopy(entry.profile, language)
    for (const field of profileFields) {
      assert(person[field].trim().length > 0, `${entry.profile.id} ${language} ${field}`)
    }
  }
  for (const status of ['traditional', 'disputed', 'anonymous'] as AuthorshipStatus[]) {
    assert(statusLegend(status, 'es').trim().length > 0, `es status legend ${status}`)
    assert(statusLegend(status, 'pt').trim().length > 0, `pt status legend ${status}`)
  }
  assert(sourceLegend(record.sourceType, 'es').trim().length > 0, `${book.id} es source legend`)
  assert(sourceLegend(record.sourceType, 'pt').trim().length > 0, `${book.id} pt source legend`)
}

const spanishEphesians = bookAuthor('eph')
assert(spanishEphesians, 'Ephesians')
const spanishAttr = attributionFrom(bookCopy(spanishEphesians.record, 'es').author, spanishEphesians.record.authorshipStatus)
assert(spanishAttr.chipName === 'Pablo' && spanishAttr.hedge, 'Spanish Ephesians names Pablo')

const portugueseHebrews = bookAuthor('heb')
assert(portugueseHebrews, 'Hebrews')
const portugueseAttr = attributionFrom(
  bookCopy(portugueseHebrews.record, 'pt').author,
  portugueseHebrews.record.authorshipStatus,
)
assert(
  portugueseAttr.unknown && portugueseAttr.hedge && portugueseAttr.headingName === 'Paulo',
  'Portuguese Hebrews stays anonymous and names Paulo',
)

console.log('author checks passed')
