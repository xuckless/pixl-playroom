/**
 * Screens that stand in front of the whole window until something is done:
 * an update the release policy requires (policy.json's floor), and the beta
 * gate (a beta build after the beta has ended; shared/gate.ts). While
 * one shows, the app's keyboard shortcuts go nowhere; the menu (Quit) still
 * works, and main refuses the library, develop and export calls anyway.
 */
import { useEffect, useState, type ReactNode } from 'react'
import type { GateState } from '../../../shared/gate'
import type { Prefs, UpdateState } from '../../../shared/ipc'
import { downloadUrl } from '../../../shared/policy'
import { api } from '../lib/api'
import { t } from '../lib/i18n'

function GateScreen({
  title,
  children,
  actions
}: {
  title: string
  children: ReactNode
  actions: ReactNode
}): React.JSX.Element {
  useEffect(() => {
    // Shortcuts listen on window: stop them here, before they get there.
    const swallow = (e: KeyboardEvent): void => e.stopPropagation()
    window.addEventListener('keydown', swallow, true)
    return () => window.removeEventListener('keydown', swallow, true)
  }, [])
  return (
    <div className="gate" role="alertdialog" aria-modal="true" aria-labelledby="gate-title">
      <div className="gate-card">
        <h1 id="gate-title">{title}</h1>
        {children}
        <div className="gate-actions">{actions}</div>
      </div>
    </div>
  )
}

function progressLine(s: UpdateState): string | null {
  switch (s.phase) {
    case 'checking':
      return t('Looking for the update…')
    case 'available':
      return t('Version {{version}} found; downloading…', { version: s.version })
    case 'downloading':
      return s.version
        ? t('Downloading {{version}}… {{percent}}%', {
            version: s.version,
            percent: Math.round(s.progress?.percent ?? 0)
          })
        : t('Downloading the update… {{percent}}%', {
            percent: Math.round(s.progress?.percent ?? 0)
          })
    case 'downloaded':
      return t('Version {{version}} is ready.', { version: s.version })
    case 'not-available':
      return t('No update reached this copy yet. Try again shortly, or download it.')
    case 'error':
      return t('Couldn’t update: {{error}}', { error: s.error ?? t('unknown error') })
    default:
      return null
  }
}

/** The release policy's floor: this version must update before it goes on. */
export function UpdateRequiredGate(): React.JSX.Element | null {
  const [state, setState] = useState<UpdateState | null>(null)
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  useEffect(() => {
    void api.updates.getState().then(setState)
    void api.prefs.get().then(setPrefs)
    return api.updates.onState(setState)
  }, [])
  if (!state?.required) return null
  const line = progressLine(state)
  const ready = state.phase === 'downloaded'
  const stuck = state.phase === 'error' || state.phase === 'not-available'
  return (
    <GateScreen
      title={t('Update required')}
      actions={
        <>
          {ready ? (
            <button className="primary" onClick={() => void api.updates.install()}>
              {t('Restart to update')}
            </button>
          ) : (
            <button
              disabled={state.phase === 'checking' || state.phase === 'downloading'}
              onClick={() => void api.updates.check()}
            >
              {t('Try again')}
            </button>
          )}
          {prefs && (
            <a
              className={stuck ? 'gate-link strong' : 'gate-link'}
              href={downloadUrl(prefs.platform, prefs.arch, state.channel)}
              target="_blank"
              rel="noreferrer"
            >
              {t('Download it instead')}
            </a>
          )}
        </>
      }
    >
      <p>
        {t(
          'This version of Pixl Playroom ({{current}}) needs updating before you go on: version {{min}} or later. Your photos and edits are kept as they are.',
          { current: state.currentVersion, min: state.required.minVersion }
        )}
      </p>
      {state.required.message && <p className="gate-note">{state.required.message}</p>}
      {line && (
        <p className="gate-status" role="status" aria-live="polite">
          {line}
        </p>
      )}
      {state.phase === 'downloading' && (
        <div className="gate-bar" aria-hidden="true">
          <span style={{ width: `${Math.round(state.progress?.percent ?? 0)}%` }} />
        </div>
      )}
    </GateScreen>
  )
}

function UpdateProgress({ state }: { state: UpdateState }): React.JSX.Element | null {
  const line = progressLine(state)
  return (
    <>
      {line && (
        <p className="gate-status" role="status" aria-live="polite">
          {line}
        </p>
      )}
      {state.phase === 'downloading' && (
        <div className="gate-bar" aria-hidden="true">
          <span style={{ width: `${Math.round(state.progress?.percent ?? 0)}%` }} />
        </div>
      )}
    </>
  )
}

/** A beta build after the policy ended the beta: update to the released app. */
export function BetaGate({ gate }: { gate: GateState | null }): React.JSX.Element | null {
  const [update, setUpdate] = useState<UpdateState | null>(null)
  const [prefs, setPrefs] = useState<Prefs | null>(null)
  useEffect(() => {
    void api.updates.getState().then(setUpdate)
    void api.prefs.get().then(setPrefs)
    return api.updates.onState(setUpdate)
  }, [])
  if (gate?.kind !== 'beta-ended') return null
  return (
    <GateScreen
      title={t('The beta has ended')}
      actions={
        <>
          {update?.phase === 'downloaded' ? (
            <button className="primary" onClick={() => void api.updates.install()}>
              {t('Restart to update')}
            </button>
          ) : (
            <button
              disabled={update?.phase === 'checking' || update?.phase === 'downloading'}
              onClick={() => void api.updates.check()}
            >
              {t('Look for the update')}
            </button>
          )}
          {prefs && (
            <a
              className="gate-link"
              href={downloadUrl(prefs.platform, prefs.arch, 'latest')}
              target="_blank"
              rel="noreferrer"
            >
              {t('Download Pixl Playroom')}
            </a>
          )}
        </>
      }
    >
      <p>
        {t(
          'Thank you for testing. Pixl Playroom is out: update to the released version to keep going. Your photos and edits are kept as they are, and your tester discount is on your PIXL account.'
        )}
      </p>
      {update && <UpdateProgress state={update} />}
    </GateScreen>
  )
}
