/**
 * The beta gate in the main process (shared/gate.ts decides): what the
 * window shows, told to it on `app:gate-changed`, and what IPC a gated
 * window may still make (ipc.ts refuses the rest). No account is asked for:
 * only the policy ending the beta shuts it. A development build skips it,
 * unpacked or hidden for automation (build.ts); PLAYROOM_BETA_GATE=1 brings
 * it back to try it out. A release build never skips it.
 */
import { app, BrowserWindow } from 'electron'
import log from 'electron-log/main'
import { allowedWhileGated, gateFor, type GateState } from '../shared/gate'
import { DEV_BUILD, HIDDEN } from './build'
import { IPC } from '../shared/ipc'
import { onPolicy, policy } from './policy'

const betaBuild = app.getVersion().includes('-beta')
// A development build only (build.ts): a release's gate is never skipped,
// however it is started.
const skip = DEV_BUILD && (!app.isPackaged || HIDDEN) && process.env['PLAYROOM_BETA_GATE'] !== '1'

let shown: GateState = { kind: 'open' }

export function gate(): GateState {
  return gateFor({ betaBuild, skip, betaOpen: policy().betaOpen })
}

/** Whether a gated window's call on `channel` is refused. */
export function gateRefuses(channel: string): boolean {
  return gate().kind !== 'open' && !allowedWhileGated(channel)
}

/** After the policy has started. */
export function startGate(): void {
  shown = gate()
  onPolicy(() => {
    const next = gate()
    if (next.kind === shown.kind) return
    log.info(`gate: ${shown.kind} → ${next.kind}`)
    shown = next
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) win.webContents.send(IPC.app.gateChanged, next)
    }
  })
}
