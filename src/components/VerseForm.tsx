import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { getVoiceNote } from '../data/db'
import { LibraryError } from '../data/errors'
import { categoryDisplayName, findCategoryByTypedName } from '../data/categoryLabel'
import { normalizeCategoryName } from '../data/names'
import type { Category, Passage, Verse, VerseDraft, VoiceNoteUpdate } from '../data/types'
import { peekVerse } from '../scripture/api'
import { parseReference } from '../scripture/passages'
import type { ListenController } from '../speech/useListen'
import { useLanguage } from '../i18n/useLanguage'
import { ListenBar } from './ListenBar'
import type { MessageKey } from '../i18n/messages'
import { BookAuthorSheet } from './BookAuthorSheet'
import { ConfirmDialog } from './ConfirmDialog'
import { LexiconNote } from './LexiconPanel'
import { MeaningNote } from './MeaningNote'
import { ParallelPassages } from './ParallelPassages'
import { RelatedVerses } from './RelatedVerses'
import { DictationField } from './DictationField'
import { VoiceNoteControl } from './VoiceNoteControl'
import { releaseDictation, stopDictation } from '../speech/dictation'

type VerseFormProps = {
  verse: Verse | null
  initialReference?: string
  initialText?: string
  verses: readonly Verse[]
  categories: Category[]
  onSave: (draft: VerseDraft, id: string | undefined, voice: VoiceNoteUpdate) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onCreateCategory: (name: string) => Promise<Category>
  onDone: () => void
  onOpenVerse: (verseId: string) => void
  onAddReference: (reference: string, text: string) => void
  onReadPassage: (passage: Passage) => void
  listen: ListenController
}

function errorText(
  caught: unknown,
  t: (key: MessageKey) => string,
  fallback: MessageKey,
): string {
  if (caught instanceof LibraryError) return t(caught.code)
  return t(fallback)
}

export function VerseForm({
  verse,
  initialReference,
  initialText,
  verses,
  categories,
  onSave,
  onDelete,
  onCreateCategory,
  onDone,
  onOpenVerse,
  onAddReference,
  onReadPassage,
  listen,
}: VerseFormProps) {
  const { versionId, t } = useLanguage()
  const label = (category: Category) => categoryDisplayName(category, t)
  const [reference, setReference] = useState(verse?.reference ?? initialReference ?? '')
  const [text, setText] = useState(verse?.text ?? initialText ?? '')
  const [note, setNote] = useState(verse?.note ?? '')
  const [categoryIds, setCategoryIds] = useState<string[]>(verse?.categoryIds ?? [])
  const [newCategory, setNewCategory] = useState('')
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null)
  const [voiceTouched, setVoiceTouched] = useState(false)
  const [voiceReady, setVoiceReady] = useState(verse === null)
  const [recording, setRecording] = useState(false)
  const [dictating, setDictating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [relatedOpen, setRelatedOpen] = useState(false)
  const [parallelOpen, setParallelOpen] = useState(false)
  const [meaningOpen, setMeaningOpen] = useState(false)
  const [lexiconOpen, setLexiconOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  const verseId = verse?.id
  const shelfKeep = {
    text,
    saved: verse,
    verses,
    draft: {
      note,
      categoryIds,
      voiceBlob,
      voiceReady,
      voiceDirty: voiceTouched,
    },
    categories,
    onSave,
    onCreateCategory,
    onRecordingChange: (next: boolean) => {
      if (next) {
        listen.stop()
        stopDictation({ discard: true })
      }
    },
    onDictateStart: () => listen.stop(),
    onKept: onDone,
  }
  useEffect(() => {
    if (!verseId) return
    let cancelled = false
    getVoiceNote(verseId)
      .then((record) => {
        if (cancelled) return
        setVoiceBlob(record?.blob ?? null)
        setVoiceReady(true)
      })
      .catch(() => {
        if (!cancelled) setVoiceReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [verseId])

  function toggleCategory(id: string) {
    setCategoryIds((current) =>
      current.includes(id) ? current.filter((categoryId) => categoryId !== id) : [...current, id],
    )
  }

  async function handleCreateCategory() {
    const name = normalizeCategoryName(newCategory)
    if (!name) {
      setError(t('categoryNameRequired'))
      return
    }
    const existing = findCategoryByTypedName(categories, name)
    if (existing) {
      setCategoryIds((current) => (current.includes(existing.id) ? current : [...current, existing.id]))
      setNewCategory('')
      setError(null)
      return
    }

    setBusy(true)
    try {
      const created = await onCreateCategory(name)
      setCategoryIds((current) => [...current, created.id])
      setNewCategory('')
      setError(null)
    } catch (caught) {
      setError(errorText(caught, t, 'couldNotAddCategory'))
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reference.trim()) {
      setError(t('referenceRequired'))
      return
    }
    if (!text.trim()) {
      setError(t('textRequired'))
      return
    }
    stopDictation()
    if (recording) {
      setError(t('stopThenSave'))
      return
    }

    const voice: VoiceNoteUpdate = !voiceTouched
      ? { kind: 'keep' }
      : voiceBlob
        ? { kind: 'replace', blob: voiceBlob }
        : { kind: 'remove' }

    const parsed = parseReference(reference)
    setBusy(true)
    try {
      await onSave(
        {
          reference,
          text,
          note,
          categoryIds,
          ...(parsed ? { passage: parsed } : {}),
        },
        verse?.id,
        voice,
      )
      onDone()
    } catch (caught) {
      setError(errorText(caught, t, 'couldNotSave'))
      setBusy(false)
    }
  }

  const aboutPassage = aboutOpen ? parseReference(reference) : null

  async function handleDelete() {
    if (!verse) return
    setBusy(true)
    try {
      await onDelete(verse.id)
      onDone()
    } catch {
      setError(t('couldNotDeleteVerse'))
      setBusy(false)
      setConfirmingDelete(false)
    }
  }

  return (
    <form className="editor" onSubmit={(event) => void handleSubmit(event)}>
      <label className="field">
        <span className="label">{t('reference')}</span>
        <input
          value={reference}
          onChange={(event) => setReference(event.target.value)}
          placeholder={t('referencePlaceholder')}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          required
          autoFocus
        />
      </label>

      <DictationField
        label={t('verse')}
        value={text}
        onChange={setText}
        placeholder={t('versePlaceholder')}
        rows={6}
        required
        disabled={busy || recording}
        onListeningChange={(next) => {
          setDictating(next)
          if (next) listen.stop()
        }}
      />

      <ListenBar
        listen={listen}
        statusText={null}
        canVerse={text.trim().length > 0}
        canChapter={parseReference(reference) !== null}
        canContinue={parseReference(reference) !== null}
        note={t('listenSeparate')}
        onVerse={() => {
          releaseDictation()
          const parsed = parseReference(reference)
          const canonical = parsed
            ? peekVerse(versionId, parsed.bookIndex, parsed.chapter, parsed.verse)?.trim()
            : null
          if (parsed && canonical && canonical === text.trim()) {
            listen.start('verse', parsed, canonical)
            return
          }
          listen.speakText(text)
        }}
        onChapter={() => {
          releaseDictation()
          const parsed = parseReference(reference)
          if (!parsed) return
          listen.start(
            'chapter',
            parsed,
            peekVerse(versionId, parsed.bookIndex, parsed.chapter, parsed.verse) ?? undefined,
          )
        }}
        onContinue={() => {
          releaseDictation()
          const parsed = parseReference(reference)
          if (!parsed) return
          listen.start(
            'continue',
            parsed,
            peekVerse(versionId, parsed.bookIndex, parsed.chapter, parsed.verse) ?? undefined,
          )
        }}
      />

      <button
        type="button"
        className="button button-related button-block"
        aria-haspopup="dialog"
        onClick={() => setParallelOpen(true)}
      >
        {t('parallelPassages')}
      </button>
      <button
        type="button"
        className="button button-related button-block"
        aria-haspopup="dialog"
        onClick={() => setLexiconOpen(true)}
      >
        {t('lexicon')}
      </button>
      <button
        type="button"
        className="button button-related button-block"
        aria-haspopup="dialog"
        onClick={() => setMeaningOpen(true)}
      >
        {t('meaning')}
      </button>
      <button
        type="button"
        className="button button-related button-block"
        aria-haspopup="dialog"
        onClick={() => setRelatedOpen(true)}
      >
        {t('relatedVerses')}
      </button>
      {parseReference(reference) ? (
        <button
          type="button"
          className="text-button"
          onClick={() => {
            const next = parseReference(reference)
            if (next) onReadPassage(next)
          }}
        >
          {t('readInScripture')}
        </button>
      ) : null}
      {parseReference(reference) ? (
        <button type="button" className="text-button author-entry" aria-haspopup="dialog" onClick={() => setAboutOpen(true)}>
          {t('aboutThisBook')}
        </button>
      ) : null}

      <DictationField
        label={
          <>
            {t('why')} <span className="hint">{t('optional')}</span>
          </>
        }
        textareaClassName="note-input"
        value={note}
        onChange={setNote}
        placeholder={t('notePlaceholder')}
        rows={3}
        disabled={busy || recording}
        onListeningChange={(next) => {
          setDictating(next)
          if (next) listen.stop()
        }}
      />

      {voiceReady ? (
        <VoiceNoteControl
          blob={voiceBlob}
          disabled={busy || dictating}
          onChange={(next) => {
            setVoiceBlob(next)
            setVoiceTouched(true)
          }}
          onRecordingChange={(next) => {
            setRecording(next)
            if (next) {
              listen.stop()
              stopDictation({ discard: true })
            }
          }}
        />
      ) : (
        <p className="field-note">{t('openingVoice')}</p>
      )}

      <fieldset className="field">
        <legend className="label">{t('categoriesLegend')}</legend>
        {categories.length === 0 ? (
          <p className="field-note">{t('noCategoriesHint')}</p>
        ) : (
          <div className="check-list">
            {categories.map((category) => (
              <label key={category.id} className="check-row">
                <input
                  type="checkbox"
                  checked={categoryIds.includes(category.id)}
                  onChange={() => toggleCategory(category.id)}
                />
                <span>{label(category)}</span>
              </label>
            ))}
          </div>
        )}

        <div className="inline-add">
          <label className="sr-only" htmlFor="new-category">
            {t('newCategory')}
          </label>
          <input
            id="new-category"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return
              event.preventDefault()
              void handleCreateCategory()
            }}
            placeholder={t('newCategory')}
            autoComplete="off"
          />
          <button
            type="button"
            className="button button-ghost"
            disabled={busy}
            onClick={() => void handleCreateCategory()}
          >
            {t('add')}
          </button>
        </div>
      </fieldset>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="button button-block" disabled={busy || !voiceReady || recording}>
        {t('saveVerse')}
      </button>
      {recording ? <p className="field-note">{t('stopThenSave')}</p> : null}

      {verse ? (
        <button
          type="button"
          className="button button-danger button-block"
          disabled={busy}
          onClick={() => setConfirmingDelete(true)}
        >
          {t('deleteVerse')}
        </button>
      ) : null}

      {confirmingDelete ? (
        <ConfirmDialog
          title={t('deleteTitle')}
          message={t('deleteMessage')}
          confirmLabel={t('deleteConfirm')}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => void handleDelete()}
        />
      ) : null}

      {parallelOpen ? (
        <ParallelPassages
          reference={reference}
          locked={recording}
          keep={shelfKeep}
          onClose={() => setParallelOpen(false)}
          onReadPassage={onReadPassage}
        />
      ) : null}

      {lexiconOpen ? (
        <LexiconNote reference={reference} locked={recording} keep={shelfKeep} onClose={() => setLexiconOpen(false)} />
      ) : null}

      {meaningOpen ? (
        <MeaningNote reference={reference} locked={recording} keep={shelfKeep} onClose={() => setMeaningOpen(false)} />
      ) : null}

      {aboutPassage ? (
        <BookAuthorSheet bookIndex={aboutPassage.bookIndex} onClose={() => setAboutOpen(false)} />
      ) : null}

      {relatedOpen ? (
        <RelatedVerses
          reference={reference}
          categoryIds={categoryIds}
          verses={verses}
          currentId={verse?.id ?? null}
          locked={recording}
          keep={shelfKeep}
          onClose={() => setRelatedOpen(false)}
          onOpenVerse={onOpenVerse}
          onAddReference={onAddReference}
        />
      ) : null}
    </form>
  )
}
