/** Every renderer-facing handler. Results are `{ ok: true, ... }` or `{ ok: false, error }`; nothing throws across the bridge. */
import { pipeline } from './pipeline'
import type { VersionReason } from '../shared/versions'
import { effective, keepWrittenOn } from '../shared/edits'
import {
  DISPLAY_SETTING_KEY,
  displayHdr,
  setDisplayDetected,
  setDisplaySetting
} from './hdrdisplay'
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import log from 'electron-log/main'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'fs/promises'
import { basename, join } from 'path'
import { cpus } from 'os'
import { pathToFileURL } from 'url'
import type { RawColour } from '../shared/rawcolour'
import { is } from '@electron-toolkit/utils'
import type { ExportSettings } from '../shared/export'
import {
  IPC,
  type AppError,
  type Collection,
  type CrashConsent,
  type BatchResult,
  type ErrorReport,
  type ExportPreset,
  type HistoryLog,
  type LibrarySource,
  type LookThumbRequest,
  type LutProfile,
  type MetaPatch,
  type MetaTextPatch,
  type Preset,
  type ProofBrowsed,
  type RegionRequest,
  type ScopesRequest,
  type Prefs,
  type Snapshot,
  type UpdateChannel,
  type ViewState
} from '../shared/ipc'
import { convertWb, type WbContext } from '../shared/wbconvert'
import { LicenceError } from '../shared/licence'
import { applyGroups, NAFNET_DENOISE, newId, type Recipe, type RecipeGroup } from '../shared/recipe'
import type { LensFrame } from '../shared/lensframe'
import { applyLook } from '../shared/looks/apply'
import { resolveLook } from '../shared/looks/catalog'
import { planeRef } from './planeref'
import { equivalentFocal } from '../shared/upright'
import { orientedFrame } from '../shared/compile'
import { cropAtAspect } from '../shared/crop'
import { ensureProxies } from './proxy'
import { DEV_BUILD } from './build'
import { BACKGROUND_THREADS, IMAGE_EXTENSIONS } from './source'
import type { IndexClient } from './indexer/client'
import { IndexError } from './indexer/client'
import type { PlaneStore } from './planestore'
import { renderScale, restart } from './display'
import { EngineError, type EngineClient } from './engine/client'
import { autoWbBatch } from './autowb'
import {
  autoToneBatch,
  lookBatch,
  nudgeBatch,
  QuickPreviews,
  recipeStamps,
  type QuickHelpers
} from './quickdevelop'
import { quickDeltaOf, type QuickDelta } from '../shared/quickdevelop'
import {
  batchTagOf,
  commitBatch,
  currentRecipes,
  stepRefsOf,
  undoBatch,
  type BatchChange
} from './batchcommit'
import { crashConsent, reportRendererError, sendProblemReport, setCrashConsent } from './crash'
import { freeDevice, licence, refreshLicence, requireLicence, startTrial } from './licence'
import {
  PARTS_MODEL,
  PHRASE_MODELS,
  SCENE_MODEL,
  type AiCapabilities,
  type AiStartRequest
} from '../shared/ai'
import { FACE_DETECTOR, FACE_LANDMARKER } from '../shared/faceparts'
import type { HeavyModel } from '../shared/heavy'
import type { AiSwitchStore } from './ai/switches'
import type { BrainStore } from './ai/brain'
import type { Namer } from './ai/namer'
import type { PlaneFinder } from './ai/found'
import type { CullMeasurer } from './cull'
import type { Previews } from './previews'
import { readNames } from '../shared/naming'
import { benchmarkSam3 } from './ai/sam3bench'
import { immediateLayers, previewLayers, smartReadiness } from '../shared/looks/smart'
import type { LookRunRequest, PickAnswer } from '../shared/looks/run'
import { LookRuns } from './looks/runner'
import { editPhotoRecipe } from './ai/apply'
import { answerPixlCpu, pixlCpuPending } from './ai/pixlcpu'
import type { ProblemInput } from '../shared/crash'
import { importProfiles, type LensProfileStore, type LensShot } from './lensprofiles'
import type { LensProfile } from '../shared/lens'
import type { GuideLine } from '../shared/upright'
import {
  removeSpot,
  strokeOver,
  type P as SpotPoint,
  type RetouchSpot,
  type SpotRefine
} from '../shared/retouch'
import { grey8 } from './pngio'
import type { PixelStep } from '../shared/pixels'
import { enhanceAvailability, enhanceRates, makeEnhancePreview } from './enhance'
import type { EnhanceSettings } from '../shared/enhance'
import { readWatermark } from './watermark'
import type { AiJobs } from './ai/jobs'
import { modelName, type ModelStore } from './ai/models'
import { PIXL_ENHANCE } from '../shared/pixlenhance'
import type { Exporter } from './exporter'
import { keyOf, parseKey } from './keys'
import type { OriginalEmbedder } from './project/embed'
import type { Library } from './library'
import { MAIN_DIR } from './dirs'
import { appPage } from './guard'
import { gate, gateRefuses } from './gate'
import { openTopMenu, popupMenu, setMenuSpec, topMenus } from './menu'
import { languageState, setLanguage } from './i18n'
import { isLanguageSetting, t, type LanguageSetting } from '../shared/i18n'
import { normaliseProof } from '../shared/proof'
import { chooseProfile, proofProfiles, readProfile } from './iccprofiles'
import type { CopyOptions } from './indexer/service'
import type { MenuBarSpec, MenuNode } from '../shared/appmenu'
import { accountStatus, cancelSignIn, signIn, signOut } from './account'
import { AccountError } from './account/api'
import { OAuthError } from './account/oauth'
import { takeOpens } from './open'
import { SAM_MODEL, type SelectService } from './select/service'
import { boxAround, type PromptSourceAsk, type SelectDecode } from '../shared/prompt'
import { paths, scriptedHome } from './paths'
import { locationRoot } from './project/locate'
import {
  LOCATION_SETTING,
  LOCATIONS_ASKED,
  locationOf,
  type LocationKind,
  type LocationsInfo
} from '../shared/locations'
import type { DevelopSessions } from './render'
import { readSettings } from './settings'
import { checkForUpdates, installUpdate, setUpdateChannel, updateState } from './updater'
import { notesSeen, whatsNew } from './whatsnew'

function toAppError(err: unknown): AppError {
  if (err instanceof EngineError)
    return { message: err.userMessage, code: err.code, field: err.field }
  if (err instanceof IndexError) return { message: err.message, code: err.code }
  if (err instanceof LicenceError) return { message: err.message, code: err.code }
  if (err instanceof OAuthError) return { message: err.message, code: err.code }
  if (err instanceof AccountError) return { message: err.message, code: err.code }
  return { message: err instanceof Error ? err.message : String(err), code: 'Error' }
}

/** The window's own page (src/main/app.ts loads it); no other frame may call in. */
const isAppPage = appPage(
  pathToFileURL(join(MAIN_DIR, '../renderer/index.html')).href,
  DEV_BUILD && is.dev ? process.env['ELECTRON_RENDERER_URL'] : undefined
)

/**
 * The profiling script's IPC trace (scripts/perf.mjs, `PLAYROOM_IPC_TRACE=1`):
 * each call's channel, time and payload sizes, on `globalThis` where the
 * script reads it. Off, nothing is recorded.
 */
const TRACE = process.env.PLAYROOM_IPC_TRACE === '1'
type TraceRow = { channel: string; ms: number; inBytes: number; outBytes: number }
function sizeOf(v: unknown): number {
  if (v === undefined || v === null) return 0
  if (ArrayBuffer.isView(v)) return v.byteLength
  try {
    return JSON.stringify(v)?.length ?? 0
  } catch {
    return 0
  }
}
function trace(row: TraceRow): void {
  const g = globalThis as { __playroomIpcTrace?: TraceRow[] }
  ;(g.__playroomIpcTrace ??= []).push(row)
}

function handle<A extends unknown[], R>(channel: string, fn: (...args: A) => Promise<R> | R): void {
  ipcMain.handle(channel, async (e, ...args: unknown[]) => {
    if (!TRACE) return answer(channel, fn, e, args)
    const t0 = performance.now()
    const out = await answer(channel, fn, e, args)
    trace({ channel, ms: performance.now() - t0, inBytes: sizeOf(args), outBytes: sizeOf(out) })
    return out
  })
}

async function answer<A extends unknown[], R>(
  channel: string,
  fn: (...args: A) => Promise<R> | R,
  e: Electron.IpcMainInvokeEvent,
  args: unknown[]
): Promise<unknown> {
  if (!isAppPage(e.senderFrame?.url)) {
    log.warn(`ipc: refused ${channel} from ${e.senderFrame?.url ?? 'a closed frame'}`)
    return { ok: false, error: { message: t('Not allowed.'), code: 'Forbidden' } }
  }
  // Once the beta has ended, the gate holds everything but updates, settings and the account.
  if (gateRefuses(channel)) {
    return {
      ok: false,
      error: {
        message: t('The beta has ended: update Pixl Playroom to keep going.'),
        code: 'Gated'
      }
    }
  }
  try {
    const value = await fn(...(args as A))
    return { ok: true, value }
  } catch (err) {
    return { ok: false, error: toAppError(err) }
  }
}

async function wbContext(library: Library, key: string): Promise<WbContext> {
  const row = await library.photoRow(key)
  const isRaw = row.is_raw === 1
  const info = isRaw ? await library.probe(row) : null
  return { isRaw, asShot: info?.as_shot_white ?? null }
}

export interface Services {
  index: IndexClient
  /** Carries each project's original inside it (project/embed.ts). */
  embedder: OriginalEmbedder
  planes: PlaneStore
  library: Library
  sessions: DevelopSessions
  exporter: Exporter
  ai: AiJobs
  engine: EngineClient
  bgEngine: EngineClient
  /** AI jobs' engine (started when first needed). */
  aiEngine: EngineClient
  models: ModelStore
  lenses: LensProfileStore
  /** Select by clicks, a box or strokes (SAM 2.1), on its own engine host. */
  select: SelectService
  /** The killswitch and the heavy models' switches (shared/heavy.ts). */
  switches: AiSwitchStore
  /** Gemma, the local assistant. */
  brain: BrainStore
  /** What the open photo holds, found with no brain: the found chips. */
  finder: PlaneFinder
  /** Gemma's names for the library's photos. */
  namer: Namer
  /** Cull signals and suggestions. */
  cull: CullMeasurer
  /** The Library's screen previews and 1:1 pictures. */
  previews: Previews
}

/** What AI can do with the killswitch thrown: nothing a model does, and why. */
function aiOff(): AiCapabilities {
  const why = t('AI models are off: turn them on in Settings → AI models')
  return {
    enhance: false,
    segment: false,
    denoise: false,
    prompt: false,
    smart: smartReadiness({
      models: true,
      subjectModel: true,
      drunetModel: true,
      enhance: true,
      off: true,
      engine: { sky: true, people: true, sam2: true, detector: false, nafnet: false }
    }),
    finders: { click: false, text: false, parts: false, 'sky-model': false },
    get: {},
    why: { enhance: why, segment: why, denoise: why, prompt: why }
  }
}

/** A photo's base frame (upright, before the user's turns): the open session's, else its proxies'. */
async function baseFrame(s: Services, key: string): Promise<{ width: number; height: number }> {
  if (s.sessions.liveRecipe(key)) {
    const shot = await s.sessions.lensShot(key)
    return { width: shot.width, height: shot.height }
  }
  const row = await s.library.photoRow(key)
  const px = await ensureProxies(s.bgEngine, row, await s.library.probe(row), BACKGROUND_THREADS)
  return { width: px.frameWidth, height: px.frameHeight }
}

/** A photo that is not open, as lens matching needs it: probed, with its camera. */
async function lensShotOf(s: Services, key: string): Promise<LensShot> {
  const row = await s.library.photoRow(key)
  const info = await s.library.probe(row)
  const item = await s.library.item(key)
  return {
    lens: info.lens ?? null,
    camera: item ? { make: item.camera.make, model: item.camera.model } : null,
    // Only the frame's shape matters, and a RAW's developed frame keeps it.
    width: info.width,
    height: info.height
  }
}

/**
 * Ask before looking in folders only a file names (`IndexService.foldersToAsk`):
 * the folders the user allows, none when they decline. Nothing to ask, nothing asked.
 */
async function askToLook(folders: string[], what: 'project' | 'collections'): Promise<string[]> {
  if (folders.length === 0) return []
  const opts: Electron.MessageBoxOptions = {
    type: 'question',
    buttons: [t('Look in them'), t('Not now')],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
    message:
      what === 'project'
        ? t('This project names folders Playroom has not opened')
        : t('This collections file names folders Playroom has not opened'),
    detail: `${folders.join('\n')}\n\n${t(
      'Playroom looks in them for the photos only if you say so. A file someone else made can name any folder.'
    )}`
  }
  const w = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
  const { response } = w ? await dialog.showMessageBox(w, opts) : await dialog.showMessageBox(opts)
  log.info(`folders a ${what} file names: ${response === 0 ? 'looked in' : 'declined'}`, folders)
  return response === 0 ? folders : []
}

export function registerIpc(s: Services): void {
  const win = (): BrowserWindow | undefined =>
    BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]

  // ── app ──
  handle(IPC.app.cpus, () => cpus().length)
  handle(IPC.app.engineStatus, () => s.engine.getStatus())
  handle(IPC.app.getSetting, (key: string) => s.index.getSetting(key))
  handle(IPC.app.setSetting, (key: string, value: unknown) => s.index.setSetting(key, value))
  handle(IPC.app.reveal, (path: string) => shell.showItemInFolder(path))
  handle(IPC.app.locations, async (): Promise<LocationsInfo> => {
    const home = scriptedHome() ?? undefined
    const [projects, exports, asked] = await Promise.all([
      s.index.getSetting(LOCATION_SETTING.projects).then(locationOf),
      s.index.getSetting(LOCATION_SETTING.exports).then(locationOf),
      s.index.getSetting(LOCATIONS_ASKED)
    ])
    return {
      projects: { location: projects, path: locationRoot('projects', projects, home) },
      exports: { location: exports, path: locationRoot('exports', exports, home) },
      // A scripted run is never asked (and saves inside its own profile).
      ask: asked !== true && scriptedHome() === null
    }
  })
  handle(IPC.app.showLocation, async (kind: LocationKind) => {
    const loc = locationOf(await s.index.getSetting(LOCATION_SETTING[kind]))
    const dir = locationRoot(kind, loc, scriptedHome() ?? undefined)
    if (!dir) return
    // The preset folder is made by the first thing saved there: made now, to be shown.
    await mkdir(dir, { recursive: true }).catch(() => undefined)
    const failed = await shell.openPath(dir)
    if (failed) throw new Error(t('Playroom cannot open {{folder}}.', { folder: dir }))
  })
  handle(IPC.menu.set, (spec: MenuBarSpec) => setMenuSpec(spec))
  handle(IPC.app.language, () => languageState())
  handle(IPC.app.setLanguage, (setting: LanguageSetting) => {
    if (!isLanguageSetting(setting)) throw new Error(t('Not a language Playroom has.'))
    return setLanguage(setting)
  })
  handle(IPC.menu.popup, (items: MenuNode[]) => popupMenu(items))
  handle(IPC.menu.top, () => topMenus())
  handle(IPC.menu.openTop, (index: number, x: number, y: number) => openTopMenu(index, x, y))
  handle(IPC.app.renderScale, () => renderScale())
  handle(IPC.app.displayHdr, () => displayHdr())
  handle(IPC.app.fullScreen, () => BrowserWindow.getAllWindows()[0]?.isFullScreen() ?? false)
  handle(IPC.app.setDisplayHdr, async (v: unknown) => {
    await s.index.setSetting(DISPLAY_SETTING_KEY, v)
    return setDisplaySetting(v)
  })
  handle(IPC.app.displayDetected, (hdr: unknown) => setDisplayDetected(hdr === true))
  handle(IPC.app.gpuDrag, () => s.sessions.gpu.state())
  handle(IPC.app.setGpuDrag, (on: unknown) => s.sessions.gpu.setOn(on !== false))
  handle(IPC.app.restart, () => restart())

  handle(IPC.app.reportError, (e: ErrorReport) => reportRendererError(e))
  handle(IPC.app.reportProblem, (r: ProblemInput) => sendProblemReport(r, s.engine.getStatus()))
  handle(IPC.app.openNotices, async () => {
    const err = await shell.openPath(paths.notices())
    if (err)
      throw new Error(t('Couldn’t open the third-party notices: {{reason}}', { reason: err }))
  })
  handle(IPC.app.openBetaTerms, async () => {
    const err = await shell.openPath(paths.betaTerms())
    if (err) throw new Error(t('Couldn’t open the beta terms: {{reason}}', { reason: err }))
  })

  // ── the account, updates and preferences ──
  handle(IPC.app.whatsNew, () => whatsNew())
  handle(IPC.app.notesSeen, () => notesSeen())
  handle(IPC.app.gate, () => gate())
  handle(IPC.account.status, () => accountStatus())
  handle(IPC.account.signIn, () => signIn())
  handle(IPC.account.cancelSignIn, () => cancelSignIn())
  handle(IPC.account.signOut, () => signOut())
  handle(IPC.updates.getState, () => updateState())
  handle(IPC.updates.check, () => checkForUpdates())
  handle(IPC.updates.install, () => installUpdate())
  handle(IPC.updates.setChannel, (c: UpdateChannel) => setUpdateChannel(c))

  handle(IPC.prefs.get, (): Prefs => ({
    updateChannel: readSettings().updateChannel,
    crashReports: crashConsent(),
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch
  }))
  handle(IPC.prefs.setCrashReports, (c: CrashConsent) => setCrashConsent(c))

  // ── access from the PIXL account (not enforced yet: shared/licence.ts; exports check it) ──
  handle(IPC.licence.status, () => licence())
  handle(IPC.licence.refresh, () => refreshLicence())
  handle(IPC.licence.startTrial, () => startTrial())
  handle(IPC.licence.freeDevice, (id: string) => {
    if (typeof id !== 'string' || !id) throw new Error(t('No device to free.'))
    return freeDevice(id)
  })

  // ── opens (Open With, second launch) ── workstream E
  handle(IPC.app.takeOpens, () => takeOpens())

  // ── library ──
  handle(IPC.library.chooseFolder, async () => {
    const w = win()
    // A new folder can be made from the dialog (macOS hides the button otherwise).
    const opts: Electron.OpenDialogOptions = { properties: ['openDirectory', 'createDirectory'] }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    return r.canceled ? null : r.filePaths[0]
  })
  handle(IPC.library.choosePhotos, async () => {
    // Lower and upper case: some Linux file pickers match extensions exactly.
    const exts = [...IMAGE_EXTENSIONS, 'pixl']
    const opts = {
      properties: ['openFile', 'multiSelections'] as ('openFile' | 'multiSelections')[],
      filters: [{ name: t('Photos'), extensions: [...exts, ...exts.map((e) => e.toUpperCase())] }]
    }
    const w = win()
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    return r.canceled ? [] : r.filePaths
  })
  handle(IPC.library.openFolder, async (folder: string) => ({
    folder,
    items: await s.library.openFolder(folder)
  }))
  handle(IPC.library.recentFolders, () => s.index.recentFolders())
  handle(IPC.library.forgetFolder, (folder: string) => s.index.forgetFolder(folder))
  handle(IPC.library.subfolders, (folder: string) => s.index.subfolders(folder))
  handle(IPC.library.setMeta, (keys: string[], patch: MetaPatch) => s.index.setMeta(keys, patch))
  handle(IPC.library.createCopy, async (key: string, opts?: CopyOptions) => {
    await s.sessions.flush(key)
    // Named in the language main speaks (the index's process speaks none).
    const item = await s.index.createCopy(key, {
      ...(typeof opts?.name === 'string' ? { name: opts.name } : {}),
      ...(opts?.proof ? { proof: opts.proof } : {}),
      template: t('Copy {{n}}')
    })
    s.library.queueThumb(item.photoId, item.copyId)
    return item
  })
  handle(IPC.library.deleteCopy, async (key: string) => {
    await s.sessions.close(key)
    await s.index.deleteCopy(key)
  })
  /**
   * Copy groups of `recipe` onto every key's recipe (paste, sync, presets on
   * a selection): a chunk of the Library batch `tag`, one step in each
   * photo's history (batchcommit.ts).
   */
  handle(
    IPC.library.applyRecipe,
    async (
      keys: string[],
      slim: Recipe,
      groups: RecipeGroup[],
      sourceKey: string | undefined,
      batch: unknown
    ) => {
      const tag = batchTagOf(batch)
      const recipe = await s.planes.hydrate(slim)
      // A white balance means different numbers on a RAW (absolute Kelvin from
      // its as-shot white) and anything else (relative sliders); crossing
      // kinds goes through the engine's white itself.
      let sourceWb: WbContext | null = null
      if (groups.includes('whiteBalance') && recipe.wb.mode === 'custom' && sourceKey) {
        sourceWb = await wbContext(s.library, sourceKey)
      }
      const current = await currentRecipes(s, keys)
      const changes: BatchChange[] = []
      const failed: BatchResult['failed'] = []
      // One photo that can't be read (its RAW offline, for a white balance's
      // units) is said and left; the rest of the chunk goes on.
      const change = async (key: string): Promise<BatchChange | null> => {
        const target = sourceWb ? await wbContext(s.library, key) : null
        const from =
          sourceWb && target ? { ...recipe, wb: convertWb(recipe.wb, sourceWb, target) } : recipe
        const live = s.sessions.liveRecipe(key)
        const base = current.get(key)?.recipe
        if (!base) return null
        // What was pasted is meant to show: a section it wrote is on again.
        const next = keepWrittenOn(base, applyGroups(base, from, groups))
        // A crop locked to an aspect keeps it on a photo of another shape:
        // the same centre and share of the frame, the aspect's shape.
        const g = next.geometry
        if (groups.includes('crop') && g.crop && g.aspect && key !== sourceKey) {
          try {
            const frame = await baseFrame(s, key)
            const o = orientedFrame(next, frame.width, frame.height)
            g.crop = cropAtAspect(g.crop, g.aspect, o.width, o.height)
          } catch (err) {
            log.info('pasted crop not refitted for', key, (err as Error).message)
          }
        }
        // Chromatic aberration is measured per photo: a target keeps its own
        // measurement (or none, the profile's then), never the source's.
        if (groups.includes('lens') && key !== sourceKey) next.lens.ca = base.lens.ca
        // A lens profile is resolved per photo: each target at its own lens,
        // focal length, aperture and crop factor (an automatic one finds
        // each target's own lens), not the source's numbers.
        if (groups.includes('lens') && next.lens.profile.enabled) {
          try {
            const shot = live ? await s.sessions.lensShot(key) : await lensShotOf(s, key)
            next.lens.profile.resolved = s.lenses.resolve(shot, next.lens.profile.id).resolved
          } catch (err) {
            // Not the source's numbers on another lens: none, until it resolves.
            next.lens.profile.resolved = null
            log.info('lens profile not re-resolved for', key, (err as Error).message)
          }
        }
        return { key, before: base, next }
      }
      for (const key of keys) {
        try {
          const c = await change(key)
          if (c) changes.push(c)
        } catch (err) {
          failed.push({ key, message: err instanceof Error ? err.message : String(err) })
        }
      }
      // Each photo's Version (paste and sync keep one) and step; planes by reference.
      return commitBatch(s, changes, tag, failed)
    }
  )
  handle(IPC.library.undoBatch, (steps: unknown) => undoBatch(s, stepRefsOf(steps)))
  handle(IPC.library.redoBatch, (steps: unknown) => undoBatch(s, stepRefsOf(steps), true))
  /** A photo's settings as seen (a section switched off goes as its defaults), for the clipboard. */
  handle(IPC.library.copyRecipe, async (key: string) => {
    const cur = (await currentRecipes(s, [key])).get(key)
    if (!cur) throw new Error(t('the photo is not in the library'))
    return s.planes.slim(effective(cur.recipe, cur.row.is_raw === 1))
  })
  handle(IPC.library.itemsOf, (keys: string[]) => s.index.itemsFor(keys))
  handle(IPC.library.preview, (key: string) => s.previews.screen(String(key)))
  handle(IPC.library.warmPreviews, (keys: unknown, shown: unknown) => {
    const strings = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((k): k is string => typeof k === 'string') : []
    s.previews.warm(strings(keys), strings(shown))
  })
  handle(IPC.library.focus, (key: string) => s.previews.focus(String(key)))
  handle(IPC.library.focusRegion, (key: string, rect: unknown) => {
    const r = rect as Record<string, unknown> | null
    const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
    return s.previews.region(String(key), {
      x: n(r?.x),
      y: n(r?.y),
      width: n(r?.width),
      height: n(r?.height)
    })
  })
  handle(IPC.library.previewCache, () => s.previews.state())
  handle(IPC.library.setPreviewCap, (bytes: number) => s.previews.setCap(Number(bytes)))
  handle(IPC.library.clearPreviews, () => s.previews.clear())
  handle(IPC.library.shotGroup, (key: string) => s.index.shotGroup(String(key)))
  handle(IPC.library.prioritize, (keys: string[]) => s.library.prioritize(keys))
  handle(IPC.library.resetRecipe, async (keys: string[]) => {
    const { items, recipes } = await s.index.resetRecipes(keys)
    for (const key of keys) {
      if (s.sessions.liveRecipe(key)) s.sessions.update(key, recipes[key], false)
      const { photoId, copyId } = parseKey(key)
      s.library.queueThumb(photoId, copyId, true)
    }
    return items
  })

  // ── library sources, metadata, collections, stacks, duplicates ── workstream D1
  handle(IPC.library.openSource, (src: LibrarySource) => s.library.openSource(src))
  // A project names the folder its photo was in: one the library has never
  // opened is looked at only once the user says so (a file someone else made
  // names folders of their choosing).
  handle(IPC.library.resolvePaths, async (paths: string[]) =>
    s.index.resolvePaths(paths, await askToLook(await s.index.foldersToAsk(paths), 'project'))
  )
  handle(IPC.library.photoPaths, async (paths: string[]) =>
    s.index.photoPaths(paths, await askToLook(await s.index.foldersToAsk(paths), 'project'))
  )
  handle(IPC.library.projectInfo, (key: string) => s.index.originalState(key))
  handle(IPC.library.setMetadata, (keys: string[], patch: MetaTextPatch) =>
    s.index.setMetadata(keys, patch)
  )
  handle(IPC.library.keywordTree, () => s.index.keywordTree())
  handle(IPC.library.collections, () => s.index.collections())
  handle(IPC.library.saveCollection, (c: Omit<Collection, 'id' | 'count'> & { id?: string }) =>
    s.index.saveCollection(c)
  )
  handle(IPC.library.removeCollection, (id: string) => s.index.removeCollection(id))
  handle(IPC.library.collectionItems, (id: string, keys: string[], action: 'add' | 'remove') =>
    s.index.collectionItems(id, keys, action)
  )
  handle(IPC.library.exportCollections, async (ids: string[]): Promise<string | null> => {
    const file = await s.index.exportCollections(ids)
    const only = file.collections.length === 1 ? file.collections[0].name : t('Collections')
    const opts = {
      defaultPath: `${only.replace(/[/\\:*?"<>|]/g, '-')}.json`,
      filters: [{ name: t('Collections'), extensions: ['json'] }]
    }
    const w = win()
    const r = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts)
    if (r.canceled || !r.filePath) return null
    await writeFile(r.filePath, JSON.stringify(file, null, 2))
    return r.filePath
  })
  handle(IPC.library.importCollections, async (): Promise<Collection[]> => {
    const opts = {
      properties: ['openFile'] as 'openFile'[],
      filters: [{ name: t('Collections'), extensions: ['json'] }]
    }
    const w = win()
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || r.filePaths.length === 0) return []
    let parsed: unknown
    try {
      parsed = JSON.parse(await readFile(r.filePaths[0], 'utf8'))
    } catch {
      throw new Error(t('{{name}} is not a collections file', { name: basename(r.filePaths[0]) }))
    }
    const allowed = await askToLook(await s.index.collectionFoldersToAsk(parsed), 'collections')
    return s.index.importCollections(parsed, allowed)
  })
  handle(IPC.library.stack, (keys: string[], cover: string) => s.index.stack(keys, cover))
  handle(IPC.library.unstack, (keys: string[]) => s.index.unstack(keys))
  handle(IPC.library.stackTop, (key: string) => s.index.stackTop(key))
  handle(IPC.library.autoStack, (folder: string, seconds?: number) =>
    s.index.autoStack(folder, seconds ?? 3)
  )
  handle(IPC.library.duplicates, (folder: string | null, threshold?: number) =>
    s.library.duplicates(folder, threshold ?? 6)
  )

  // ── batch auto white balance ── workstream B
  // Each photo measured on its own draft proxy by the background engine;
  // the renderer sends a few keys at a time so it can show progress and stop.
  handle(IPC.library.autoWb, (keys: string[], batch: unknown) =>
    autoWbBatch(s, keys, batchTagOf(batch))
  )

  // ── develop ──
  // Recipes go out with their brush planes by reference and come back in
  // hydrated (planestore.ts): the renderer never holds the PNGs in its state.
  handle(IPC.develop.open, async (key: string) => {
    const d = await s.sessions.open(key)
    // A project made before its original could be carried (or interrupted) catches up.
    s.embedder.request(keyOf(parseKey(key).photoId, null))
    // What it holds, found in the background for the Masks pane's chips
    // (the pane asks for the same answer when it opens).
    void s.finder.find(key)
    // Upright's perspective: the file's 35 mm figure, else focal length × the camera's crop.
    const focal35 = d.info.lens?.focal_35mm
      ? d.info.lens.focal_35mm
      : equivalentFocal(
          d.info.lens,
          await s.sessions
            .lensShot(key)
            .then((shot) => s.lenses.crop(shot))
            .catch(() => null)
        )
    return {
      ...d,
      focal35,
      recipe: s.planes.slim(d.recipe),
      snapshots: d.snapshots.map((sn) => ({ ...sn, recipe: s.planes.slim(sn.recipe) }))
    }
  })
  handle(IPC.develop.close, (key: string) => s.sessions.close(key))
  handle(IPC.develop.setRawColour, async (key: string, colour: RawColour) => {
    // What the person typed last is saved first; the session holds the old colour's proxies
    // and white, so it is closed: the caller opens it again.
    await s.sessions.flush(key)
    const now = await s.library.setRawColour(key, colour)
    await s.sessions.close(key)
    return now
  })
  handle(IPC.develop.cameraProfiles, (key: string) => s.library.cameraProfiles(key))
  handle(IPC.develop.addCameraProfile, async (key: string, path: string | null) => {
    // A path from the renderer is one of Adobe's profiles it was offered
    // (checked against that list); any other file the person picks here.
    if (typeof path === 'string') return s.library.addCameraProfile(key, path, 'adobe')
    const w = win()
    const opts = {
      title: t('Import a camera profile'),
      properties: ['openFile'] as 'openFile'[],
      filters: [{ name: t('DNG camera profile'), extensions: ['dcp'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths[0]) return null
    return s.library.addCameraProfile(key, r.filePaths[0])
  })
  handle(
    IPC.develop.update,
    async (key: string, recipe: Recipe, interactive: boolean, rev?: number) =>
      s.sessions.update(key, await s.planes.hydrate(recipe), interactive, rev)
  )
  handle(IPC.develop.preview, async (key: string, recipe: Recipe | null) =>
    s.sessions.preview(key, recipe ? await s.planes.hydrate(recipe) : null)
  )
  handle(IPC.develop.view, (key: string, view: ViewState) => s.sessions.view(key, view))
  handle(IPC.develop.frameLost, (key: string) => s.sessions.frameLost(key))
  handle(IPC.develop.region, (req: RegionRequest) => s.sessions.region(req))
  handle(IPC.develop.measureCa, (key: string) => s.sessions.measureCa(key))
  handle(
    IPC.develop.bakeSpot,
    (key: string, spot: RetouchSpot, layerId: string | null, steps: PixelStep[]) =>
      s.sessions.bakeSpot(key, spot, layerId, steps)
  )
  // AI Remove by a click: the object SAM 2.1 finds there, as a stroke over
  // it (the engine fills strokes, not planes), filled by MI-GAN and baked.
  handle(
    IPC.develop.removeObject,
    async (
      key: string,
      at: SpotPoint,
      feather: number,
      layerId: string | null,
      steps: PixelStep[]
    ): Promise<PixelStep | null> => {
      const found = await s.select.oneShot(
        key,
        { rect: null, points: [{ x: at.x, y: at.y, fg: true }] },
        { via: 'click', label: 'Remove' },
        new AbortController().signal
      )
      const png = await s.planes.get(found.ref)
      if (png === undefined) throw new Error(t('the object’s mask went missing'))
      const stroke = strokeOver(grey8(Buffer.from(png, 'base64')))
      if (!stroke) throw new Error(t('nothing was found there to remove'))
      return s.sessions.bakeSpot(
        key,
        removeSpot(stroke.points, stroke.radius, feather),
        layerId,
        steps
      )
    }
  )
  handle(
    IPC.develop.suggestHeal,
    (
      key: string,
      points: SpotPoint[],
      radius: number,
      feather: number,
      kind: 'heal' | 'clone',
      refine?: SpotRefine
    ) => s.sessions.suggestHeal(key, points, radius, feather, kind, refine)
  )
  handle(
    IPC.develop.suggestUpright,
    (key: string, mode: 'Level' | 'Vertical' | 'Full', focal: number) =>
      s.sessions.suggestUpright(key, mode, focal)
  )
  handle(IPC.develop.uprightFromLines, (key: string, lines: GuideLine[], focal: number) =>
    s.sessions.uprightFromLines(key, lines, focal)
  )
  handle(IPC.develop.sample, (key: string, x: number, y: number) => s.sessions.sample(key, x, y))
  handle(IPC.develop.autoTone, (key: string) => s.sessions.autoTone(key))
  handle(IPC.develop.scopes, (req: ScopesRequest) => s.sessions.scopes(req))
  handle(IPC.develop.gamutCoverage, (key: string) => s.sessions.gamutCoverage(key))
  // Soft proofing: the profiles found (scanned again as the setup opens), one
  // chosen from a file, and settings tried on the engine before they are used.
  handle(IPC.develop.proofProfiles, (named: unknown) =>
    proofProfiles(
      Array.isArray(named)
        ? named.filter((p): p is string => typeof p === 'string').slice(0, 16)
        : []
    )
  )
  handle(IPC.develop.proofBrowse, async (): Promise<ProofBrowsed | null> => {
    const w = win()
    const opts = {
      title: t('Choose an ICC profile'),
      properties: ['openFile'] as 'openFile'[],
      filters: [{ name: t('ICC profile'), extensions: ['icc', 'icm'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled || !r.filePaths[0]) return null
    const read = await readProfile(r.filePaths[0])
    if (!('found' in read)) return { error: read.error }
    chooseProfile(read.found.path)
    return { profile: read.found }
  })
  handle(IPC.develop.proofCheck, (key: string, settings: unknown) =>
    s.sessions.proofCheck(key, normaliseProof(settings))
  )
  handle(IPC.develop.autoWb, (key: string) => s.sessions.autoWb(key))
  handle(IPC.develop.noise, (key: string) => s.sessions.noise(key))
  handle(IPC.develop.putPlane, (png: string) => {
    const ref = planeRef(png)
    s.planes.put(ref, png)
    return ref
  })
  // The recipe crosses slim (planes by reference): its points are what move.
  handle(IPC.develop.rebaseMasks, (key: string, recipe: Recipe) =>
    s.sessions.rebaseMasks(key, recipe)
  )
  handle(IPC.develop.maskGrid, (key: string, masks: LensFrame, rendered: LensFrame) =>
    s.sessions.maskGrid(key, masks, rendered)
  )
  handle(
    IPC.develop.planeOnFrame,
    async (key: string, ref: string, from: LensFrame, to: LensFrame) => {
      const png = await s.planes.get(ref)
      if (png === undefined) throw new Error('a painted mask is missing from the plane store')
      return s.sessions.planeOnFrame(key, png, from, to)
    }
  )
  handle(IPC.develop.getPlane, async (ref: string) => {
    const png = await s.planes.get(ref)
    if (png === undefined) throw new Error('a painted mask is missing from the plane store')
    return png
  })
  // Versions come and go by reference (the index keeps the planes they name),
  // and cross to the window slim, as the session's own do.
  const slimVersions = (list: Snapshot[] | null): Snapshot[] | null =>
    list && list.map((v) => ({ ...v, recipe: s.planes.slim(v.recipe) }))
  handle(
    IPC.develop.versionAdd,
    async (key: string, name: string, slim: Recipe, auto?: { reason: VersionReason }) =>
      slimVersions(
        await s.library.addVersion(key, {
          name,
          recipe: await s.planes.hydrate(slim),
          ...(auto ? { kind: 'auto' as const, reason: auto.reason } : {})
        })
      )
  )
  handle(IPC.develop.versionList, async (key: string) =>
    slimVersions((await s.index.openData(key)).snapshots)
  )
  handle(IPC.develop.versionRename, async (key: string, id: string, name: string) =>
    slimVersions(await s.index.renameVersion(key, id, name))
  )
  handle(IPC.develop.versionDelete, async (key: string, id: string) =>
    slimVersions(await s.index.deleteVersion(key, id))
  )
  handle(IPC.develop.versionKeep, async (key: string, id: string) =>
    slimVersions(await s.index.keepVersion(key, id))
  )
  handle(IPC.develop.compareWith, async (key: string, slim: Recipe | null) =>
    s.sessions.compareWith(key, slim && (await s.planes.hydrate(slim)))
  )
  // Stored recipes and patches hold planes by reference; the base crosses slim.
  const slimLog = (log: HistoryLog): HistoryLog => ({
    ...log,
    base: log.base && { ...log.base, recipe: s.planes.slim(log.base.recipe) },
    ...(log.head ? { head: s.planes.slim(log.head) } : {})
  })
  handle(IPC.develop.warm, (keys: string[]) => s.library.warm(keys))
  handle(IPC.develop.firstLook, (key: string, edge: number) =>
    s.library.firstLook(key, edge, s.engine)
  )
  handle(IPC.develop.historyList, async (key: string) => slimLog(await s.index.history(key)))
  handle(IPC.develop.historyAppend, async (key: string, label: string, recipe: Recipe) => {
    // The step and the recipe the photo has now go into its project together.
    // An open photo saves its live recipe (as new as the step or newer), and
    // its own save of that recipe is not needed after.
    const live = s.sessions.liveRecipe(key)
    const saved = live ? s.planes.slim(live) : recipe
    const change = await s.index.commitEdit(key, label, s.planes.slim(recipe), saved)
    if (live) s.sessions.saved(key, live)
    return change.base
      ? { ...change, base: { ...change.base, recipe: s.planes.slim(change.base.recipe) } }
      : change
  })
  handle(
    IPC.develop.historyAmend,
    async (key: string, seq: number, label: string, recipe: Recipe) => {
      // As an append: the step and the photo's live recipe saved together.
      const live = s.sessions.liveRecipe(key)
      const saved = live ? s.planes.slim(live) : recipe
      const change = await s.index.amendEdit(key, seq, label, s.planes.slim(recipe), saved)
      if (change && live) s.sessions.saved(key, live)
      return change
    }
  )
  handle(IPC.develop.historyUndo, async (key: string) => slimLog(await s.index.undoHistory(key)))
  handle(IPC.develop.historyRedo, async (key: string) => slimLog(await s.index.redoHistory(key)))

  // ── presets and profiles ──
  // The user's presets as the Looks browser's cards need them, read once until one changes.
  let userPresets: Promise<Preset[]> | null = null
  // The user's own presets: the catalog's looks are code both sides import.
  handle(IPC.presets.list, async (): Promise<Preset[]> =>
    (await s.index.presets()).map((p) => ({
      ...p,
      recipe: s.planes.slim(p.recipe)
    }))
  )
  handle(IPC.presets.save, async (p: Omit<Preset, 'id' | 'builtin'> & { id?: string }) => {
    // The engine white only means something for a custom white balance the
    // preset actually carries.
    const { wbOp, ...rest } = p
    const keepsWb = p.groups.includes('whiteBalance') && p.recipe.wb.mode === 'custom'
    const preset: Preset = {
      ...rest,
      ...(keepsWb && wbOp ? { wbOp } : {}),
      recipe: await s.planes.hydrate(p.recipe),
      id: p.id ?? newId(),
      builtin: false
    }
    await s.index.savePreset(preset)
    userPresets = null
    return preset
  })
  handle(IPC.presets.remove, async (id: string) => {
    userPresets = null
    await s.index.removePreset(id)
  })

  // What Quick develop asks of the rest of main (quickdevelop.ts).
  const quick: QuickHelpers = {
    wbContext: async (key) => s.sessions.wbContext(key) ?? wbContext(s.library, key),
    look: async (id) => {
      userPresets ??= s.index.presets()
      return resolveLook(id) ?? (await userPresets).find((u) => u.id === id) ?? null
    },
    lensResolved: async (key, p) => {
      const shot = s.sessions.liveRecipe(key)
        ? await s.sessions.lensShot(key)
        : await lensShotOf(s, key)
      return s.lenses.resolve(shot, p.recipe.lens.profile.id).resolved
    },
    frame: (key) => baseFrame(s, key)
  }
  const quickPreviews = new QuickPreviews(s, quick, (e) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.looks.thumb, e)
  })

  // ── the Looks browser's cards ──
  handle(IPC.looks.thumbs, async (req: LookThumbRequest) => {
    const wb = s.sessions.wbContext(req.key)
    // No Develop session (Quick develop's preview): made from the Library.
    if (!wb || !req.base) return quickPreviews.request(req)
    const base = await s.planes.hydrate(req.base)
    userPresets ??= s.index.presets()
    const user = await userPresets
    // A smart look's card shows the masks it makes without a model (ranges, gradients).
    const frame = req.ids.some((id) => resolveLook(id)?.smart) ? await baseFrame(s, req.key) : null
    const jobs = req.ids.flatMap((id) => {
      if (id === 'current') return [{ id, recipe: base }]
      const p = resolveLook(id) ?? user.find((u) => u.id === id)
      if (!p) return []
      // A card never looks a lens up: the preset's resolution stands in.
      const recipe = applyLook(base, p, { wb, lensResolved: 'keep' })
      if (p.smart && frame)
        recipe.layers.push(
          ...previewLayers(
            p.id,
            immediateLayers(p.smart, {
              frameWidth: frame.width,
              frameHeight: frame.height
            })
          )
        )
      return [{ id, recipe }]
    })
    s.sessions.lookThumbs(req.key, req.token, jobs, req.edge)
  })
  handle(IPC.looks.cancel, (key: string) => {
    s.sessions.cancelLookThumbs(key)
    quickPreviews.cancel()
  })
  // Smart looks' model work: one job at a time on the AI queue, landing on its photo.
  const runs = new LookRuns({
    startJob: (req) => s.ai.start(req),
    cancelJob: (id) => s.ai.cancel(id),
    onJobEnded: (l) => s.ai.onEnded(l),
    edit: (key, change) =>
      editPhotoRecipe(key, change, { library: s.library, sessions: s.sessions }),
    send: (e) => {
      for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.looks.runEvent, e)
    },
    megapixels: async (key) => {
      const f = await baseFrame(s, key)
      return (f.width * f.height) / 1e6
    },
    pixlEnhance: () => s.models.offered(PIXL_ENHANCE),
    // SAM 2.1 (engine 0.16) selects what the user points at. Finding an
    // object by its name needs the detector (E45), and people's parts their
    // model (E30): neither has shipped, so `label` waits and `personJob` is
    // not given.
    promptJob: (r) => {
      if (r.prompt.kind === 'label')
        throw new Error(t('finding an object by name needs the next engine update'))
      const prompt =
        r.prompt.kind === 'point'
          ? { rect: null, points: [{ ...r.prompt.point, fg: true }] }
          : { rect: boxAround([r.prompt.from, r.prompt.to]), points: [] }
      if (!prompt.rect && prompt.points.length === 0) throw new Error(t('nothing was pointed at'))
      return s.ai.start({
        task: 'prompt',
        key: r.key,
        group: r.group,
        label: r.label,
        prompt,
        via: r.label.toLowerCase() === 'sky' ? 'sky' : 'look',
        into: { layerId: r.layerId, mode: r.mode }
      })
    }
  })
  handle(IPC.looks.run, (req: LookRunRequest) => runs.start(req))
  handle(IPC.looks.cancelRun, (by: { runId?: string; key?: string }) => {
    if (by.runId) runs.cancel(by.runId)
    if (by.key) runs.cancelFor(by.key)
  })
  handle(IPC.looks.answer, (runId: string, a: PickAnswer) => runs.answer(runId, a))

  // ── Quick develop: the Library's nudges, looks and Auto tone (quickdevelop.ts) ──
  handle(IPC.library.nudge, (keys: string[], delta: QuickDelta, batch: unknown, prior: unknown) =>
    nudgeBatch(s, quick, keys, quickDeltaOf(delta), batchTagOf(batch), stepRefsOf(prior ?? []))
  )
  handle(
    IPC.library.applyLook,
    (keys: string[], lookId: string, amount: number, batch: unknown, prior: unknown) =>
      lookBatch(
        s,
        quick,
        keys,
        String(lookId),
        Number(amount),
        batchTagOf(batch),
        stepRefsOf(prior ?? [])
      )
  )
  handle(IPC.library.autoTone, (keys: string[], batch: unknown) =>
    autoToneBatch(s, keys, batchTagOf(batch))
  )
  handle(IPC.library.stamps, (keys: string[]) => recipeStamps(s, keys))
  handle(IPC.presets.luts, async (): Promise<LutProfile[]> =>
    (await readdir(paths.luts()))
      .filter((f) => f.toLowerCase().endsWith('.cube'))
      .map((f) => ({ name: basename(f, '.cube'), path: join(paths.luts(), f) }))
  )
  // ── lens profiles ──
  handle(IPC.lens.status, () => s.lenses.status())
  handle(IPC.lens.check, () => s.lenses.check())
  handle(IPC.lens.search, (query: string) => s.lenses.search(query))
  handle(IPC.lens.resolve, async (key: string, id: string | null) =>
    s.lenses.resolve(await s.sessions.lensShot(key), id)
  )
  handle(IPC.lens.importProfiles, async (): Promise<LensProfile[]> => {
    const w = win()
    const opts = {
      properties: ['openFile', 'multiSelections'] as ('openFile' | 'multiSelections')[],
      filters: [{ name: t('Lens profile'), extensions: ['json'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled) return []
    const added = await importProfiles(r.filePaths)
    await s.lenses.reloadImported()
    return added
  })
  handle(IPC.presets.importLut, async (): Promise<LutProfile[]> => {
    const w = win()
    const opts = {
      properties: ['openFile', 'multiSelections'] as ('openFile' | 'multiSelections')[],
      filters: [{ name: 'Cube LUT', extensions: ['cube'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    if (r.canceled) return []
    return Promise.all(
      r.filePaths.map(async (f) => {
        const dest = join(paths.luts(), basename(f))
        await copyFile(f, dest)
        return { name: basename(f, '.cube'), path: dest }
      })
    )
  })

  // ── export ──
  handle(IPC.export.chooseFolder, async () => {
    const w = win()
    const opts = {
      properties: ['openDirectory', 'createDirectory'] as ('openDirectory' | 'createDirectory')[]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    return r.canceled ? null : r.filePaths[0]
  })
  handle(IPC.export.chooseWatermark, async () => {
    const w = win()
    const opts = {
      title: t('Choose a watermark'),
      properties: ['openFile'] as 'openFile'[],
      filters: [{ name: 'PNG', extensions: ['png'] }]
    }
    const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts)
    return r.canceled || !r.filePaths[0] ? null : readWatermark(r.filePaths[0])
  })
  handle(IPC.export.readWatermark, (path: string) => readWatermark(path))
  handle(IPC.export.start, (keys: string[], settings: ExportSettings, label?: string | null) => {
    requireLicence('export')
    // Export with previous: these settings, and the preset they were (null: the person's own).
    void s.index.setSetting('export.last', settings).catch(() => {})
    void s.index.setSetting('export.lastLabel', label ?? null).catch(() => {})
    return s.exporter.enqueue(keys, settings, label ?? null)
  })
  handle(IPC.export.cancel, (id: string) => s.exporter.cancel(id))
  handle(IPC.export.jobs, () => s.exporter.jobs())
  handle(IPC.export.retry, (id: string) => {
    requireLicence('export')
    return s.exporter.retry(id)
  })
  handle(IPC.export.show, (id: string) => s.exporter.show(id))
  handle(IPC.export.preview, (key: string, settings: ExportSettings) =>
    s.exporter.preview(key, settings)
  )
  handle(IPC.export.cancelPreview, () => s.exporter.cancelPreview())
  handle(IPC.export.check, (keys: string[], settings: ExportSettings) =>
    s.exporter.preflight(keys, settings)
  )
  handle(IPC.export.facts, (keys: string[]) => s.exporter.facts(keys))
  handle(IPC.export.presets, () => s.index.exportPresets())
  handle(IPC.export.savePreset, async (p: Omit<ExportPreset, 'id'> & { id?: string }) => {
    const preset: ExportPreset = { ...p, id: p.id ?? newId() }
    await s.index.saveExportPreset(preset)
    return preset
  })
  handle(IPC.export.removePreset, (id: string) => s.index.removeExportPreset(id))

  // ── enhance ──
  handle(IPC.enhance.rates, () => enhanceRates(s.index))
  // PIXL Enhance's preview: one at a time a photo, a newer ask stopping the one before.
  const previewing = new Map<string, AbortController>()
  handle(
    IPC.enhance.preview,
    async (key: string, settings: EnhanceSettings, at: { x: number; y: number }) => {
      previewing.get(key)?.abort()
      const abort = new AbortController()
      previewing.set(key, abort)
      try {
        const session = s.sessions.session(key)
        const made = await makeEnhancePreview(
          s.sessions.bgEngine,
          s.models,
          s.index,
          session.row,
          session.file,
          await session.fullFrame(),
          settings,
          { x: Math.min(1, Math.max(0, at.x)), y: Math.min(1, Math.max(0, at.y)) },
          abort.signal
        )
        if (abort.signal.aborted) throw new Error(t('cancelled'))
        session.setEnhancePreview(made)
        return { square: made.square }
      } finally {
        if (previewing.get(key) === abort) previewing.delete(key)
      }
    }
  )
  handle(IPC.enhance.previewShow, (key: string, on: boolean) =>
    s.sessions.session(key).showEnhancePreview(on === true)
  )
  handle(IPC.enhance.previewClear, (key: string) => {
    previewing.get(key)?.abort()
    s.sessions.session(key).setEnhancePreview(null)
  })

  // ── AI models ──
  handle(IPC.models.list, () => s.models.list())
  // A download runs on; its progress arrives as `models:event`.
  handle(IPC.models.download, (id: string) => void s.models.download(id))
  handle(IPC.models.cancel, (id: string) => s.models.cancel(id))
  handle(IPC.models.remove, (id: string) => s.models.remove(id))
  handle(IPC.models.provider, () => s.models.providerInfo())
  handle(IPC.models.benchmark, () => s.models.benchmark(s.aiEngine))

  // ── AI jobs ──
  handle(IPC.ai.start, (req: AiStartRequest) => s.ai.start(req))
  handle(IPC.ai.cancel, (jobId: string) => s.ai.cancel(jobId))
  handle(IPC.ai.list, () => s.ai.list())
  handle(IPC.ai.switches, () => s.switches.get())
  handle(IPC.ai.setEnabled, (on: boolean) => s.switches.setEnabled(on === true))
  handle(IPC.ai.setHeavy, (model: HeavyModel, on: boolean) =>
    s.switches.setHeavy(model, on === true)
  )
  handle(IPC.ai.pipeline, () => pipeline())
  handle(IPC.ai.setPixlCpu, async (answer: unknown) => {
    const a = answer === 'yes' || answer === 'no' ? answer : 'ask'
    const switches = await s.switches.setPixlCpu(a)
    // A question open meanwhile is answered by it.
    answerPixlCpu(a === 'ask' ? 'later' : a)
    // A RAW planned around the PIXL demosaic for a "no" is planned again.
    if (a !== 'no') s.sessions.tilesStale()
    return switches
  })
  handle(IPC.ai.pixlCpuPending, () => pixlCpuPending())
  handle(IPC.ai.answerPixlCpu, (reply: unknown) => {
    if (reply === 'yes' || reply === 'no' || reply === 'later') answerPixlCpu(reply)
  })
  handle(IPC.ai.setPixlDemosaic, async (on: boolean) => {
    const switches = await s.switches.setPixlDemosaic(on === true)
    // A RAW's full-size develop is another now: the open photo's 1:1 tile is asked for again.
    s.sessions.tilesStale()
    s.sessions.pixlSwitched()
    return switches
  })
  handle(IPC.ai.benchmark, (model: HeavyModel) => {
    const progress = (p: number, note: string): void => {
      for (const w of BrowserWindow.getAllWindows())
        w.webContents.send(IPC.ai.benchmarkProgress, { model, progress: p, note })
    }
    return model === 'gemma'
      ? s.brain.benchmark(progress)
      : benchmarkSam3(s.aiEngine, s.models, s.switches, progress)
  })
  handle(IPC.brain.status, () => s.brain.status())
  handle(IPC.brain.download, () => void s.brain.download())
  handle(IPC.brain.cancel, () => s.brain.cancel())
  handle(IPC.brain.remove, () => s.brain.remove())
  handle(IPC.cull.suggestions, (keys: string[]) => s.cull.suggestions(keys))
  handle(IPC.cull.keep, (keys: string[], keep: boolean) => s.cull.keep(keys, keep))
  handle(IPC.cull.measure, (keys: string[]) => s.cull.measureNow(keys))
  handle(IPC.names.get, async (key: string) =>
    readNames(await s.index.namesOf(parseKey(key).photoId))
  )
  handle(IPC.names.name, (key: string) => s.namer.nameNow(parseKey(key).photoId))
  handle(IPC.names.found, (key: string) => s.finder.find(key))
  handle(IPC.names.edit, (key: string, names: unknown) =>
    s.namer.edit(parseKey(key).photoId, names === null ? null : readNames(names))
  )
  handle(IPC.ai.capabilities, async (): Promise<AiCapabilities> => {
    // AI switched off: every model's tool says so (a RAW's develop keeps its models).
    if (!(await s.switches.enabled())) return aiOff()
    const enhance = enhanceAvailability(s.bgEngine.getStatus())
    const subject = await s.models.installed('u2netp')
    // Models run on the engine's bundled runtime; each denoise model is
    // offered for download where it is picked (Detail → Noise reduction).
    const status = s.bgEngine.getStatus()
    const models = status.enhance === true
    const segment = models && subject
    // SAM 2.1 came with engine 0.16: the binding has its calls.
    const sam2 = models && status.prompt === true
    const samModel = await s.select.installed()
    const smart = smartReadiness({
      models,
      subjectModel: subject,
      drunetModel: await s.models.installed('drunet-color'),
      nafnetModel: await s.models.installed('nafnet-sidd-w32'),
      samModel,
      enhance: enhance.available,
      sceneModel: await s.models.installed(SCENE_MODEL),
      partsModel: await s.models.installed(PARTS_MODEL),
      faceModels:
        (await s.models.installed(FACE_DETECTOR)) && (await s.models.installed(FACE_LANDMARKER)),
      phraseModel:
        (await s.models.installed(PHRASE_MODELS[0])) ||
        (await s.models.installed(PHRASE_MODELS[1])),
      // The scene planes, people's parts and face parts came with 0.19
      // (models the engine runs); the detector (E45) is still to come. NAFNet
      // denoise came with 0.19 too, held back until its fixed export (E55).
      engine: {
        sky: models,
        people: models,
        faces: models,
        phrase: models,
        sam2,
        detector: false,
        nafnet: NAFNET_DENOISE
      }
    })
    const drunet = await s.models.installed('drunet-color')
    return {
      enhance: enhance.available,
      segment,
      denoise: models,
      prompt: sam2 && samModel,
      smart,
      // By name: the sky, people's parts and anything by a phrase (SAM 3),
      // their models (0.19) offered when not downloaded.
      finders: { click: sam2, text: models, parts: models, 'sky-model': models },
      // What to download for a task that waits only on its model: the one
      // Playroom recommends (the detailed subject model, SAM 2.1, DRUNet).
      get: {
        ...(models && !subject ? { segment: 'u2netp' } : {}),
        ...(sam2 && !samModel ? { prompt: SAM_MODEL } : {}),
        ...(models && !drunet ? { denoise: 'drunet-color' } : {})
      },
      why: {
        ...(enhance.available ? {} : { enhance: enhance.reason }),
        ...(segment
          ? {}
          : { segment: t('download {{model}}', { model: modelName(s.models.entry('u2netp')) }) }),
        ...(models ? {} : { denoise: t('this engine build runs no models') }),
        ...(sam2 && samModel
          ? {}
          : {
              prompt: sam2
                ? t('download {{model}}', { model: modelName(s.models.entry(SAM_MODEL)) })
                : t('this engine build has no prompted segmentation')
            })
      }
    }
  })

  // ── select by clicks, a box or strokes (SAM 2.1) ──
  handle(IPC.select.open, async (key: string) => {
    if (!(await s.switches.enabled()))
      throw new Error(t('AI models are off: turn them on in Settings → AI models'))
    return s.select.open(key)
  })
  handle(IPC.select.decode, (selId: string, req: SelectDecode) => s.select.decode(selId, req))
  handle(IPC.select.commit, (selId: string, source: PromptSourceAsk) =>
    s.select.commit(selId, source)
  )
  handle(IPC.select.close, (selId: string) => s.select.close(selId))
}
