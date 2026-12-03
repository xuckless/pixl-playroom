import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowedWhileGated, gateFor, type GateInput } from '../src/shared/gate'
import { licenceEnforced, licenceState } from '../src/shared/licence'

const base: GateInput = { betaBuild: true, skip: false, betaOpen: undefined }

test('only the policy ending the beta shuts a beta build; no account is asked for', () => {
  const rows: [string, Partial<GateInput>, string][] = [
    ['a beta build, policy silent', {}, 'open'],
    ['a beta build, beta open', { betaOpen: true }, 'open'],
    ['a beta build, beta ended', { betaOpen: false }, 'beta-ended'],
    ['a released build, beta ended', { betaBuild: false, betaOpen: false }, 'open'],
    ['development or automation, beta ended', { skip: true, betaOpen: false }, 'open']
  ]
  for (const [name, over, kind] of rows)
    assert.equal(gateFor({ ...base, ...over }).kind, kind, name)
})

test('a gated window may update, change settings and reach the account, nothing else', () => {
  for (const ch of [
    'account:sign-in',
    'licence:refresh',
    'updates:install',
    'prefs:get',
    'app:gate'
  ])
    assert.equal(allowedWhileGated(ch), true, ch)
  for (const ch of ['library:open-folder', 'develop:open', 'export:start', 'ai:start', 'apps:x'])
    assert.equal(allowedWhileGated(ch), false, ch)
})

test('licences are enforced from 1.0.0 on, never in a beta or a 0.x', () => {
  assert.equal(licenceEnforced('1.0.0'), true)
  assert.equal(licenceEnforced('1.2.3'), true)
  assert.equal(licenceEnforced('2.0.0'), true)
  assert.equal(licenceEnforced('1.0.0-beta.4'), false)
  assert.equal(licenceEnforced('0.9.9'), false)
  assert.equal(licenceEnforced('0.1.1-beta'), false)
  assert.equal(licenceEnforced('nonsense'), false)
})

test('the server’s beta refusals become their own states', () => {
  const input = {
    signedIn: true,
    claims: null,
    expired: false,
    deviceLimit: null,
    betaBuild: true,
    now: 0
  }
  assert.equal(licenceState({ ...input, refusal: 'no_beta' }).kind, 'no-beta')
  assert.equal(licenceState({ ...input, refusal: 'beta_ended' }).kind, 'beta-ended')
  assert.equal(licenceState({ ...input, refusal: null }).kind, 'checking')
})
