import { useLanguage } from '../i18n/useLanguage'

export function AuthorInfoToggle({ hint = false }: { hint?: boolean }) {
  const { showAuthors, setShowAuthors, t } = useLanguage()
  return (
    <label className="setting-toggle">
      <input type="checkbox" checked={showAuthors} onChange={(event) => setShowAuthors(event.target.checked)} />
      <span className="red-letter-copy">
        <span>{t('showAuthorInfo')}</span>
        {hint ? <span className="setting-help">{t('showAuthorInfoHelp')}</span> : null}
      </span>
    </label>
  )
}
