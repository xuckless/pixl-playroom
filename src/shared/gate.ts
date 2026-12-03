/**
 * The beta gate: a beta build opens for everyone, with no account, until
 * the release policy ends the beta. Pure, for tests/gate.test.ts;
 * main/gate.ts feeds it and enforces it (the IPC calls a gated window may
 * still make), and the renderer shows it (views/Gate.tsx).
 */

export type GateState =
  /** Nothing in the way. */
  | { kind: 'open' }
  /** The beta is over: update to the released app. */
  | { kind: 'beta-ended' }

export interface GateInput {
  /** A beta build (its version has -beta). */
  betaBuild: boolean
  /** Development and automation skip the gate (PLAYROOM_BETA_GATE=1 brings it back). */
  skip: boolean
  /** policy.json's betaOpen; undefined when it says nothing. */
  betaOpen: boolean | undefined
}

export function gateFor(i: GateInput): GateState {
  return i.betaBuild && !i.skip && i.betaOpen === false ? { kind: 'beta-ended' } : { kind: 'open' }
}

/**
 * What a gated window may still ask the main process: updates, settings,
 * the account and the app's own housekeeping. The library, develop, export
 * and the rest wait for the gate to open.
 */
export function allowedWhileGated(channel: string): boolean {
  return /^(account|licence|updates|prefs|app):/.test(channel)
}
