import type { RebuildReason } from './rebuild'
import type { ResolvedProfile } from './lens'
import type { HeavyBenchmark } from './heavy'
import type { ModelSpeed } from './modelSpeed'
import type { RawColour } from './rawcolour'
/** IPC channel names and the app-level types both sides of the bridge share. */
import type {
  BuildInfo,
  ConvertReport,
  ImageStats,
  LateralCa,
  LossReport,
  SourceInfo,
  WhitePoint
} from './engine-types'
import type { ExportSettings } from './export'
import type { ScopeKind } from './scopes'
import type { Step } from './history'
import type { BasicSetting, Recipe, RecipeGroup } from './recipe'
import type { SmartGroup } from './smart'
import type { LookMeta } from './looks/types'
import type { SmartPart } from './looks/smart'

import type { ReleaseNotes } from './releasenotes'
import type { FoundProfile, ProofSettings } from './proof'

export const IPC = {
  /** The native menus (shared/appmenu.ts). */
  menu: {
    /** renderer → main: the menu bar's menus, as they apply now */
    set: 'menu:set',
    /** renderer → main: a right-click menu, at the pointer */
    popup: 'menu:popup',
    /** main → renderer: the item chosen, by id */
    run: 'menu:run',
    /** Windows: the menu bar's names, and one opened under its name in the top bar */
    top: 'menu:top',
    openTop: 'menu:open-top',
    /** main → renderer: the menu bar was made again (Windows reads its names again) */
    changed: 'menu:changed'
  },
  app: {
    cpus: 'app:cpus',
    engineStatus: 'app:engine-status',
    getSetting: 'app:get-setting',
    setSetting: 'app:set-setting',
    reveal: 'app:reveal',
    /** Where projects and exports are saved, as folders on this computer (shared/locations.ts). */
    locations: 'app:locations',
    /** Open the folder one of them names (made first, where it is the preset). */
    showLocation: 'app:show-location',
    renderScale: 'app:render-scale',
    /** Whether the window is in full screen (its own buttons are then with the menu bar). */
    fullScreen: 'app:full-screen',
    /** main → renderer: it entered or left full screen. */
    fullScreenChanged: 'app:full-screen-changed',
    /** The window's display as an HDR target (shared/hdrdisplay.ts). */
    displayHdr: 'app:display-hdr',
    /** Preferences → Display: automatic, or a stated white and peak. */
    setDisplayHdr: 'app:set-display-hdr',
    /** renderer → main: whether the system says the window's screen shows HDR (`dynamic-range: high`). */
    displayDetected: 'app:display-detected',
    /** Preferences → GPU dragging (Phase A §4.3): whether it can run here, and on or off. */
    gpuDrag: 'app:gpu-drag',
    setGpuDrag: 'app:set-gpu-drag',
    /** main → renderer: the display's HDR numbers moved */
    displayHdrChanged: 'app:display-hdr-changed',
    restart: 'app:restart',
    /** Paths the OS asked us to open (Open With, a second launch), taken once the renderer is up. */
    takeOpens: 'app:take-opens',
    /** main → renderer: more paths to open */
    openPaths: 'app:open-paths',
    /** main → renderer: the display or the rendering mode changed */
    renderScaleChanged: 'app:render-scale-changed',
    /** main → renderer: the menu's Settings… was chosen */
    /** The language in force and the setting it comes from; Settings sets it. */
    language: 'app:language',
    setLanguage: 'app:set-language',
    /** main → renderer: the language changed */
    languageChanged: 'app:language-changed',
    openPreferences: 'app:open-preferences',
    /** main → renderer: the menu's Engine Report… was chosen */
    openEngineReport: 'app:open-engine-report',
    /** main → renderer: Help → Report a Problem (Settings, at that section). */
    openReport: 'app:open-report',
    /** An uncaught error in the renderer, for the log and (opted in) a crash report. */
    reportError: 'app:report-error',
    /** A problem report the user wrote (Settings); answers the server's reference. */
    reportProblem: 'app:report-problem',
    /** The bundled THIRD_PARTY_NOTICES.txt, opened in the system's text viewer. */
    openNotices: 'app:open-notices',
    /** The bundled beta terms, opened in the system's text viewer. */
    openBetaTerms: 'app:open-beta-terms',
    /** The release notes to show at launch (shared/releasenotes.ts), and that they were shown. */
    whatsNew: 'app:whats-new',
    notesSeen: 'app:notes-seen',
    /** The beta gate (shared/gate.ts): what stands in front of the window. */
    gate: 'app:gate',
    /** main → renderer: the gate changed */
    gateChanged: 'app:gate-changed'
  },
  updates: {
    getState: 'updates:get-state',
    check: 'updates:check',
    install: 'updates:install',
    setChannel: 'updates:set-channel',
    /** main → renderer: the update state changed */
    event: 'updates:event'
  },
  prefs: {
    get: 'prefs:get',
    setCrashReports: 'prefs:set-crash-reports'
  },
  account: {
    status: 'account:status',
    signIn: 'account:sign-in',
    cancelSignIn: 'account:cancel-sign-in',
    signOut: 'account:sign-out',
    /** main → renderer: signed in or out, or a sign-in started or ended */
    changed: 'account:changed'
  },
  licence: {
    status: 'licence:status',
    /** Check now: ask the account for this device's access. */
    refresh: 'licence:refresh',
    startTrial: 'licence:start-trial',
    /** Free one of the account's devices (the device-limit list), by its id. */
    freeDevice: 'licence:free-device',
    /** main → renderer: the licence changed */
    changed: 'licence:changed'
  },
  library: {
    chooseFolder: 'library:choose-folder',
    /** Pick photos (or projects) to open on their own, without their folder. */
    choosePhotos: 'library:choose-photos',
    openFolder: 'library:open-folder',
    /** A folder's subfolders (one level): the sidebar's folder tree. */
    subfolders: 'library:subfolders',
    recentFolders: 'library:recent-folders',
    /** Take a folder off the sidebar's list (nothing on disk changes). */
    forgetFolder: 'library:forget-folder',
    setMeta: 'library:set-meta',
    createCopy: 'library:create-copy',
    deleteCopy: 'library:delete-copy',
    applyRecipe: 'library:apply-recipe',
    resetRecipe: 'library:reset-recipe',
    /** Thumbnails of these keys first (they are on screen). */
    prioritize: 'library:prioritize',
    /** main → renderer: a thumbnail (re)rendered */
    thumb: 'library:thumb',
    hdr: 'library:hdr',
    /** main → renderer: a photo's search words from its names (every copy shares them). */
    names: 'library:names',
    /**
     * main → renderer: the folder's items changed (new file, new copy), or
     * with `items`, only those items' facts (their EXIF or sidecar read in).
     */
    changed: 'library:changed',
    /** The items of any source: a folder, a collection, a keyword, the duplicates. */
    openSource: 'library:open-source',
    /** Files → their folder and item keys (indexing the folder if new). */
    resolvePaths: 'library:resolve-paths',
    /** Files → the paths of the photos they are (a project → its photo), indexed if new. */
    photoPaths: 'library:photo-paths',
    projectInfo: 'library:project-info',
    setMetadata: 'library:set-metadata',
    keywordTree: 'library:keyword-tree',
    collections: 'library:collections',
    saveCollection: 'library:save-collection',
    removeCollection: 'library:remove-collection',
    /** Add or remove items of a manual collection. */
    collectionItems: 'library:collection-items',
    exportCollections: 'library:export-collections',
    importCollections: 'library:import-collections',
    stack: 'library:stack',
    unstack: 'library:unstack',
    stackTop: 'library:stack-top',
    autoStack: 'library:auto-stack',
    duplicates: 'library:duplicates',
    /** Measure and set each photo's own auto white balance. */
    autoWb: 'library:auto-wb',
    /** A Library batch taken back through each photo's history (main/batchcommit.ts). */
    undoBatch: 'library:undo-batch',
    /** A Library batch brought back through each photo's history. */
    redoBatch: 'library:redo-batch',
    /** A photo's settings as seen, for the clipboard (⌘C in the Library). */
    copyRecipe: 'library:copy-recipe',
    /** Photos' items by key, listed or not (the Library's undo checks what each has now). */
    itemsOf: 'library:items-of',
    /** A photo's screen preview for the Loupe, Compare and Survey (`LibraryPreview`). */
    preview: 'library:preview',
    /** The photos either side of the one shown: their screen previews made ahead. */
    warmPreviews: 'library:warm-previews',
    /** A photo's 1:1 (`FocusPicture`). */
    focus: 'library:focus',
    /** A part of a photo at 1:1 (`FocusTile`), rendered once, never in a Develop session. */
    focusRegion: 'library:focus-region',
    /** The previews folder's size and cap; setting the cap; emptying it. */
    previewCache: 'library:preview-cache',
    setPreviewCap: 'library:set-preview-cap',
    clearPreviews: 'library:clear-previews',
    /** The shots taken with a photo, for Survey (`ShotGroup`, or null). */
    shotGroup: 'library:shot-group',
    /** Quick develop: a burst of nudges on a selection (main/quickdevelop.ts). */
    nudge: 'library:nudge',
    /** Quick develop: a look at an Amount on a selection, or that batch rewritten. */
    applyLook: 'library:apply-look',
    /** Quick develop: Auto tone measured on each photo of a selection. */
    autoTone: 'library:auto-tone',
    /** Each photo's settings stamped, so the clipboard sees its photo change since a copy. */
    stamps: 'library:stamps',
    /** main → renderer: collections, keywords or metadata changed */
    sourcesChanged: 'library:sources-changed'
  },
  develop: {
    open: 'develop:open',
    /** A RAW's camera colour chosen (returns the one in force); the session is closed for the caller to reopen. */
    setRawColour: 'develop:set-raw-colour',
    /** The DNG camera profiles to offer for a RAW's body (`CameraProfileChoices`). */
    cameraProfiles: 'develop:camera-profiles',
    /** A `.dcp` imported (a path, or null to ask for one): `CameraProfileAdded`, or null when none was chosen. */
    addCameraProfile: 'develop:add-camera-profile',
    /** Make these photos' proxies ahead (the open one's neighbours in the filmstrip). */
    warm: 'develop:warm',
    /** An unedited RAW's embedded preview while it opens (`FirstLookPicture`, or null). */
    firstLook: 'develop:first-look',
    close: 'develop:close',
    update: 'develop:update',
    view: 'develop:view',
    /** renderer → main: a settled picture's pixels never reached the window; make it again. */
    frameLost: 'develop:frame-lost',
    region: 'develop:region',
    sample: 'develop:sample',
    autoTone: 'develop:auto-tone',
    /** The settled picture's waveform, parade and vectorscope, measured by the engine (E76). */
    scopes: 'develop:scopes',
    /** The graded picture's gamut coverage (Metrics), measured before its egress (E76). */
    gamutCoverage: 'develop:gamut-coverage',
    /**
     * The ICC profiles on this computer, scanned again (the proof setup
     * opening), with those at the paths named (Recent's): `FoundProfile[]`.
     */
    proofProfiles: 'develop:proof-profiles',
    /** A profile chosen from a file (Browse…, Locate…): `ProofBrowsed`, or null when none was chosen. */
    proofBrowse: 'develop:proof-browse',
    /** A proof's settings tried on the engine before they are used: `ProofCheck`. */
    proofCheck: 'develop:proof-check',
    autoWb: 'develop:auto-wb',
    /** A painted plane (grey PNG, base64) into the plane store; its reference back. */
    putPlane: 'develop:put-plane',
    /** The masks moved onto the recipe's own lens (a lens edit settling: shared/lensframe.ts). */
    rebaseMasks: 'develop:rebase-masks',
    /** The loupe's grid between the masks' lens frame and the one rendered. */
    maskGrid: 'develop:mask-grid',
    /** A plane (by reference) re-warped from one lens frame onto another; its PNG back. */
    planeOnFrame: 'develop:plane-on-frame',
    getPlane: 'develop:get-plane',
    historyList: 'develop:history-list',
    historyAppend: 'develop:history-append',
    historyAmend: 'develop:history-amend',
    preview: 'develop:preview',
    /** main → renderer: the port preview frames arrive on, from the interactive engine */
    previewPort: 'develop:preview-port',
    /** main → renderer: a preview frame main relays (when the engine had no port) */
    previewFrame: 'develop:preview-frame',
    /**
     * main → renderer: the 1:1 tile's source got better (the plan's RAW master after the quick
     * one), or its develop changed: ask again. `note`, with a development kit, says what
     * developed it ("PIXL demosaic · 8.4 s").
     */
    tileStale: 'develop:tile-stale',
    /** main → renderer: the open RAW's full-size develop started or ended (`MasterEvent`). */
    master: 'develop:master',
    /** main → renderer: the open RAW's PIXL demosaic state changed (`PixlDemosaicEvent`). */
    pixlDemosaic: 'develop:pixl-demosaic',
    /** Linear Undo and Redo on the photo's history (main/historytable.ts). */
    /** Versions (shared/versions.ts): each returns the photo's versions after it. */
    versionList: 'develop:version-list',
    versionAdd: 'develop:version-add',
    versionRename: 'develop:version-rename',
    versionDelete: 'develop:version-delete',
    versionKeep: 'develop:version-keep',
    /** Before/After against a version (null: the photo as it came). */
    compareWith: 'develop:compare-with',
    historyUndo: 'develop:history-undo',
    historyRedo: 'develop:history-redo',

    noise: 'develop:noise',
    /** Measure the photo's lateral chromatic aberration (Lens → Remove CA). */
    measureCa: 'develop:measure-ca',
    /** Upright: a mode's suggestion measured on the photo, or the guides' transform. */
    suggestUpright: 'develop:suggest-upright',
    uprightFromLines: 'develop:upright-from-lines',
    /** Heal / clone: the best place to copy a spot from. */
    suggestHeal: 'develop:suggest-heal',
    bakeSpot: 'develop:bake-spot',
    /** AI Remove on the object clicked (SAM 2.1's mask as a stroke, MI-GAN fills it), baked. */
    removeObject: 'develop:remove-object',
    /** Where the open photo's AI denoise stands. */
    /** main → renderer: a render finished */
    rendered: 'develop:rendered',
    /** main → renderer: a render failed */
    renderError: 'develop:render-error',
    /** The working frame changed size (an upscale step added or undone). */
    frame: 'develop:frame'
  },
  presets: {
    list: 'presets:list',
    save: 'presets:save',
    remove: 'presets:remove',
    importLut: 'presets:import-lut',
    luts: 'presets:luts'
  },
  looks: {
    /** The Looks browser's cards wanted now (`LookThumbRequest`). */
    thumbs: 'looks:thumbs',
    /** The browser closed: stop making cards. */
    cancel: 'looks:cancel',
    /** main → renderer: a card made (`LookThumbEvent`). */
    thumb: 'looks:thumb',
    /** A smart look's model work, started (`LookRunRequest`). */
    run: 'looks:run',
    /** Stop a run (by id), or every run on a photo (by key). */
    cancelRun: 'looks:cancel-run',
    /** The user pointed at what a run asked for (`PickAnswer`). */
    answer: 'looks:answer',
    /** main → renderer: how a run is going (`LookRunEvent`). */
    runEvent: 'looks:run-event'
  },
  models: {
    list: 'models:list',
    download: 'models:download',
    cancel: 'models:cancel',
    remove: 'models:remove',
    /** Time the models on the CPU and the accelerator; keep the faster. */
    benchmark: 'models:benchmark',
    provider: 'models:provider',
    /** main → renderer: the models' state changed (a download's progress, one installed). */
    event: 'models:event'
  },
  lens: {
    importProfiles: 'lens:import-profiles',
    status: 'lens:status',
    check: 'lens:check',
    search: 'lens:search',
    resolve: 'lens:resolve',
    /** main → renderer: the catalogue or the imported profiles changed. */
    changed: 'lens:changed'
  },
  export: {
    start: 'export:start',
    cancel: 'export:cancel',
    chooseFolder: 'export:choose-folder',
    chooseWatermark: 'export:choose-watermark',
    readWatermark: 'export:read-watermark',
    presets: 'export:presets',
    savePreset: 'export:save-preset',
    removePreset: 'export:remove-preset',
    /** One photo as the export would write it, for the dialog; and the checks the disk and the photos make. */
    preview: 'export:preview',
    cancelPreview: 'export:cancel-preview',
    check: 'export:check',
    facts: 'export:facts',
    /** The queue: every export queued, running, or lately finished; retry one's failures; show its files. */
    jobs: 'export:jobs',
    retry: 'export:retry',
    show: 'export:show',
    /** main → renderer */
    progress: 'export:progress'
  },
  enhance: {
    rates: 'enhance:rates',
    /** PIXL Enhance's preview: a square about the view's centre, read by the 1:1 view. */
    preview: 'enhance:preview',
    /** The preview shown or not (to compare), or let go. */
    previewShow: 'enhance:preview-show',
    previewClear: 'enhance:preview-clear'
  },
  ai: {
    start: 'ai:start',
    cancel: 'ai:cancel',
    list: 'ai:list',
    capabilities: 'ai:capabilities',
    /** main → renderer: a job's progress, its end and its result */
    event: 'ai:event',
    /** The killswitch and the heavy models' switches (shared/heavy.ts). */
    switches: 'ai:switches',
    setEnabled: 'ai:set-enabled',
    setHeavy: 'ai:set-heavy',
    /** The PIXL demosaic's switch (a development kit; shared/pixldemosaic.ts). */
    setPixlDemosaic: 'ai:set-pixl-demosaic',
    setPixlCpu: 'ai:set-pixl-cpu',
    /** main → renderer: PIXL's models would run on the processor; null when answered (shared/pixlcpu.ts). */
    pixlCpuAsk: 'ai:pixl-cpu-ask',
    /** The question still open, for a window that reloads. */
    pixlCpuPending: 'ai:pixl-cpu-pending',
    /** The window's answer: yes, no, or not now. */
    answerPixlCpu: 'ai:answer-pixl-cpu',
    /** What today's pipeline has (shared/rebuild.ts `Pipeline`): the PIXL demosaic, PIXL Enhance. */
    pipeline: 'ai:pipeline',
    /** A heavy model's sustained-load benchmark; resolves with its result. */
    benchmark: 'ai:benchmark',
    /** main → renderer: the switches changed. */
    switchesEvent: 'ai:switches-event',
    /** main → renderer: a benchmark's progress. */
    benchmarkProgress: 'ai:benchmark-progress'
  },
  /** Gemma, the local assistant (main/ai/brain.ts). */
  brain: {
    status: 'brain:status',
    download: 'brain:download',
    cancel: 'brain:cancel',
    remove: 'brain:remove',
    /** main → renderer: its state changed. */
    event: 'brain:event'
  },
  /** Cull suggestions (shared/cullsuggest.ts): the Library's suggested rejects. */
  cull: {
    suggestions: 'cull:suggestions',
    keep: 'cull:keep',
    /** Measure now what isn't yet (Suggested rejects shown). */
    measure: 'cull:measure',
    /** main → renderer: signals or decisions changed. */
    event: 'cull:event',
    /** main → renderer: `{ done, total }` of a measure-now. */
    progress: 'cull:progress'
  },
  /** What Gemma named in a photo (shared/naming.ts): the Masks pane's chips. */
  names: {
    get: 'names:get',
    /** Name the photo now (its Masks pane), idle or not. */
    name: 'names:name',
    /** The user's own list: a chip taken off, a name typed. */
    edit: 'names:edit',
    /** What the photo holds, found with no brain (main/ai/found.ts): the found chips. */
    found: 'names:found',
    /** main → renderer: a photo's names changed. */
    event: 'names:event'
  },
  /** Select by clicks, a box or strokes (SAM 2.1): main/select/service.ts. */
  select: {
    open: 'select:open',
    decode: 'select:decode',
    commit: 'select:commit',
    close: 'select:close'
  }
} as const

export interface AppError {
  message: string
  code: string
  /** The request field the engine named, when it named one. */
  field?: string
}

export type Result<T> = ({ ok: true } & T) | { ok: false; error: AppError }

/** The DNG camera profiles a RAW's colour can be (engine 0.21, E21). */
export interface CameraProfileChoices {
  /** Imported (or carried in by a photo) for this body. */
  kept: { colour: RawColour; name: string }[]
  /** Adobe's for this body, found where its DNG Converter or Camera Raw installs them, not imported yet. */
  adobe: { path: string; name: string }[]
}

/** A camera profile imported: its colour, and whether it is for this photo's body. */
export interface CameraProfileAdded {
  colour: RawColour
  name: string
  fits: boolean
  /** The camera the profile is for (its UniqueCameraModel). */
  camera: string | null
}

/** An unedited RAW's embedded preview at about the stage's size, shown while it opens. */
export interface FirstLookPicture {
  url: string
  width: number
  height: number
}

/** A photo's picture for the Library's Loupe, Compare and Survey (shared/previews.ts). */
export interface LibraryPreview {
  url: string
  width: number
  height: number
  /** An HDR photo shown in SDR here (Develop shows it in HDR). */
  sdr: boolean
}

/**
 * A photo's 1:1 (shared/previews.ts): a picture of it whole, or the size of
 * the picture its regions are rendered from, part by part as they are seen.
 */
export type FocusPicture =
  | ({ kind: 'whole' } & LibraryPreview)
  | { kind: 'region'; width: number; height: number; sdr: boolean }

/** A part of a photo at 1:1, and where it lies in the picture (fractions). */
export interface FocusTile {
  url: string
  x: number
  y: number
  width: number
  height: number
}

/** The Library's previews on disk, and the most they may take (bytes). */
export interface PreviewCacheState {
  bytes: number
  cap: number
}

/** The shots taken with a photo (shared/shots.ts): its burst, or the pictures nearly the same. */
export interface ShotGroup {
  kind: 'burst' | 'near'
  keys: string[]
}

export interface EngineStatus {
  /**
   * `resting`: let go while Playroom is behind (the safe-shutdown rest,
   * rest.ts); the next call starts it again, through `starting`.
   */
  status: 'starting' | 'ready' | 'resting' | 'unavailable' | 'crashed'
  version?: string
  enhance?: boolean
  /** The ONNX Runtime bundled with the engine: what model steps run on. */
  runtime?: { library: string; version: string; providers: string[] }
  /** The engine has SAM 2.1's prompt calls (0.16+). */
  prompt?: boolean
  /** 0.19.2: the addon has the GPU grade path (`hasGpu`, Phase A §4.3). */
  gpu?: boolean
  /** 0.21.0 (E69): which build the engine is (its commit, release or development). */
  build?: BuildInfo
  reason?: string
  /** Why the engine is unavailable, when the load named it (e.g. `VersionMismatch`). */
  code?: string
  restarts: number
}

/**
 * GPU dragging (engine 0.19.2, Phase A §4.3): `available` where the addon
 * has the GPU path (Metal on macOS, Direct3D 12 on Windows); `on` unless
 * turned off in Preferences; `constrained` on the 8 GB / M1 Mac (one photo's
 * frame at a time, Tone dragged without its base).
 */
export interface GpuDragState {
  available: boolean
  on: boolean
  constrained: boolean
}

/** Ultra draws a scaled display at 1×, Performance at 1.5×, Native at the display's own scale. */
export type RenderMode = 'ultra' | 'performance' | 'native'

export interface RenderScale {
  /** There is a choice: a Mac display finer than 1×. */
  available: boolean
  /** The modes that differ on this display (Performance is gone at 1.5× and below). */
  modes: RenderMode[]
  mode: RenderMode
  /** The scale this display wants in the chosen mode (null: native). */
  target: number | null
  /** The window's display: its pixels per point, when known. */
  native: number | null
  /** The scale this process draws at (forced at launch, else the display's). */
  active: number | null
  /** The display wants another scale than this process was started with. */
  restartNeeded: boolean
  /** The app can restart itself (a packaged build). */
  canRestart: boolean
}

// ── Library ──────────────────────────────────────────────────────────────────

export type Flag = 'pick' | 'reject' | null
export type ColorLabel = 'red' | 'yellow' | 'green' | 'blue' | 'purple' | null

export interface CameraInfo {
  make: string | null
  model: string | null
  lens: string | null
  iso: number | null
  /** Seconds. */
  exposureTime: number | null
  fNumber: number | null
  focalLength: number | null
  capturedAt: string | null
  gps: { lat: number; lon: number } | null
}

/** One thing in the grid: a photo, or a virtual copy of one. */
export interface LibraryItem {
  key: string
  photoId: number
  /** null for the photo itself. */
  copyId: string | null
  copyName: string | null
  path: string
  name: string
  ext: string
  size: number
  mtime: number
  /** When the file arrived on this disk (ms), for Date added; its mtime until known. */
  added?: number
  isRaw: boolean
  rating: number
  flag: Flag
  label: ColorLabel
  edited: boolean
  /** What of the earlier pipeline its recipe holds (shared/rebuild.ts `legacyBits`). */
  legacy?: number
  thumbUrl: string | null
  /** Its thumbnail failed: the file cannot be read (until it changes). */
  unreadable?: boolean
  camera: CameraInfo
  /** The folder the file is in (items of a collection come from many). */
  folder: string
  title: string | null
  caption: string | null
  copyright: string | null
  /** Keyword paths, `|` between levels ("Places|Canada|Winnipeg"). */
  keywords: string[]
  stack: StackInfo | null
  /** The file is not where the index last saw it (a collection's item on an unplugged drive). */
  offline?: boolean
  /** HDR, and how; null when it is not; absent until the file has been probed. */
  hdr?: HdrKind | null
  /** Its `.pixl` project, once it has one (the truth about its edits and history). */
  project?: string | null
  /** What the search finds it by from Gemma's names (shared/naming.ts `searchWords`); absent until named. */
  names?: string[]
}

/** A gain map over an SDR base (iPhone, UltraHDR), or a PQ / HLG signal. */
export type HdrKind = 'gainmap' | 'pq' | 'hlg'

export interface StackInfo {
  id: string
  /** 0 is the cover: the one the collapsed stack shows. */
  position: number
  size: number
}

export type LibrarySource =
  /** `deep`: the photos in its subfolders too. */
  | { kind: 'folder'; path: string; deep?: boolean }
  /** A manual collection, a smart one or a set (the union of its children). */
  | { kind: 'collection'; id: string }
  | { kind: 'keyword'; path: string }
  /** Photos opened on their own (File → Open Photo…), without their folders. */
  | { kind: 'photos'; paths: string[] }
  /** `folder` null: the whole library. `threshold`: the dHash distance still "similar". */
  | { kind: 'duplicates'; folder: string | null; threshold: number }

export interface DuplicateGroup {
  kind: 'exact' | 'near'
  keys: string[]
  /** For near groups: the largest distance inside the group. */
  distance?: number
}

export interface SourceListing {
  source: LibrarySource
  items: LibraryItem[]
  /** The duplicates source: its groups, in order. */
  groups?: DuplicateGroup[]
}

/** What the .xmp sidecar says about a photo. */
export interface PhotoMeta {
  title: string | null
  caption: string | null
  copyright: string | null
  keywords: string[]
}

/** A metadata edit on a selection: fields set outright, keywords added or removed. */
export interface MetaTextPatch {
  title?: string | null
  caption?: string | null
  copyright?: string | null
  /** Replace the keywords outright. */
  keywords?: string[]
  addKeywords?: string[]
  removeKeywords?: string[]
}

export interface KeywordNode {
  name: string
  /** The full path, `|` between levels. */
  path: string
  /** Photos with this keyword or any under it. */
  count: number
  children: KeywordNode[]
}

export interface Collection {
  id: string
  name: string
  kind: 'manual' | 'smart' | 'set'
  /** A set this one sits in. */
  parent: string | null
  rules: SmartGroup | null
  sort: number
  count?: number
}

/** Auto white balance on a chunk of a selection: a Library batch's chunk. */
export type AutoWbResult = BatchResult

/**
 * A Library batch (main/batchcommit.ts): its id, which tags each photo's
 * step, the step's label, and the Version kept of each photo before it
 * (paste, sync and looks keep one; nudges and Auto none).
 */
export interface BatchTag {
  id: string
  label: string
  version?: { name: string; reason: 'paste' | 'look' } | null
}

/**
 * What a chunk of a batch wrote: the items after, each photo's step, and the
 * photos that could not be written (an original offline, a project that
 * could not be made), each with why; the rest of the chunk is written.
 */
export interface BatchResult {
  items: (LibraryItem | undefined)[]
  steps: { key: string; seq: number }[]
  failed: { key: string; message: string }[]
  /** A nudge held at a slider's end on these photos (Quick develop). */
  limited?: string[]
  /**
   * A growing batch's photos whose step was not rewritten (edited since, or
   * the rewrite failed): they keep the step they had, still the batch's.
   */
  kept?: { key: string; seq: number }[]
}

/** A batch taken back (or brought back): where it was, and where a later edit kept it. */
export interface BatchUndoResult {
  items: (LibraryItem | undefined)[]
  done: string[]
  skipped: string[]
}

export interface FolderListing {
  folder: string
  items: LibraryItem[]
}

export interface MetaPatch {
  rating?: number
  flag?: Flag
  label?: ColorLabel
}

// ── Develop ──────────────────────────────────────────────────────────────────

/** What a photo's `.pixl` project carries of its original (Info pane). */
export interface ProjectInfo {
  project: string | null
  state: 'none' | 'pending' | 'ready' | 'failed'
  kind: string | null
  bytes: number | null
}

/**
 * A Version (History's top; shared/versions.ts): the recipe as it was. The
 * name is the user's for a named one, English for an automatic one (shown
 * translated). Stored as `snapshots`: a snapshot from before Versions is a
 * named one.
 */
export interface Snapshot {
  id: string
  name: string
  at: string
  recipe: Recipe
  /** Absent: named (the user's, kept for good). */
  kind?: 'named' | 'auto'
  /** What made an automatic one. */
  reason?: 'session' | 'look' | 'ai' | 'export' | 'paste' | 'rebuild'
}

/** Where a photo's history starts: the recipe it had when first opened. */
export interface HistoryBase {
  seq: number
  label: string
  at: string
  recipe: Recipe
}

/**
 * A photo's edit history: its base, and every settled edit since as a step
 * holding only what it changed (see `shared/history.ts`). The recipe is the
 * base with every visible step replayed; `base` is null before the first
 * open.
 */
export interface HistoryLog {
  base: HistoryBase | null
  steps: Step[]
  /**
   * The recipe it describes, when the sender worked it out (from a keyframe,
   * after a hide, show or delete), so the receiver need not replay it.
   */
  head?: Recipe
}

/**
 * What recording an edit changed (`appendToLog` lays it on the log): the
 * step (null when the edit changed nothing), a new base (the first edit, or
 * the oldest steps folding into it), and the steps folded away.
 */
export interface HistoryAppend {
  base: HistoryBase | null
  step: Step | null
  folded: number[]
}

/** The newest step rewritten in place (`HistoryTable.amendLast`): `step` null when it was dropped. */
export interface HistoryAmend {
  seq: number
  step: Step | null
}

export interface DevelopSession {
  key: string
  item: LibraryItem
  info: SourceInfo
  isRaw: boolean
  isHdr: boolean
  /** The white the develop balanced for: PIXL's under PIXL's camera colour (`info` carries the same). */
  asShot: WhitePoint | null
  /** A RAW's camera colour in force ('container', 'pixl:1' or a camera profile's 'dcp:<id>'); null for anything else. */
  rawColour: RawColour | null
  /**
   * The camera profile `rawColour` names (engine 0.21, E21): its name, what of
   * it ran (`tables`: the develop's own words, null when none did), whether it
   * has a tone curve (never applied) and the stops its BaselineExposureOffset
   * adds to the exposure.
   */
  cameraProfile?: {
    name: string
    tables: string | null
    toneCurve: boolean
    exposureOffset: number
    /** A linear DNG: the profile's matrices only (its tables need a mosaic). */
    matricesOnly: boolean
  } | null
  /** A RAW's camera and whether PIXL's database holds it (the choice's menu); null for anything else. */
  cameraColour: {
    make: string
    model: string
    /** The camera as PIXL's database names it. */
    pixlCamera: string | null
    supported: boolean
  } | null
  /** The full-resolution base frame (upright, before the user's turns). */
  frameWidth: number
  frameHeight: number
  /** The proxy previews are rendered from. */
  proxyWidth: number
  proxyHeight: number
  recipe: Recipe
  snapshots: Snapshot[]
  seed: number
  /** The 35 mm-equivalent focal length (`equivalentFocal`): what Upright's perspective assumes. */
  focal35?: number | null
  /** A RAW's develop mark today (`main/developmark.ts`): what its steps' marks are told against. */
  developMark?: string | null
  /** Why it is on the earlier pipeline (shared/rebuild.ts); empty when it is on today's. */
  rebuild?: RebuildReason[]
  /** A proof copy's proof (shared/proof.ts): it opens proofed, with these settings. */
  proof?: ProofSettings | null
}

export interface ViewState {
  /** Crop tool open: render the whole, unrotated frame. */
  cropMode: boolean
  /** Also render the "before" (default recipe) for comparison and the ghost bars. */
  before: boolean
  /** Render this local layer's mask as an overlay, and measure inside it. */
  maskLayer: string | null
  /** Also render every mask small (the masks panel's thumbnails, "show all"). */
  maskThumbs?: boolean
  /**
   * Render the chosen layer's mask with every draft too (a range slider
   * moving: only the engine knows exactly what the key selects).
   */
  maskLive?: boolean
  /** Longest edge wanted from the renderer, in device pixels. */
  targetEdge: number
  /** Upright's guides are being drawn: show the whole frame before the warp. */
  guides?: boolean
  /** An HDR photo: also render where the picture rises above white (the headroom overlay). */
  headroom?: boolean
  /**
   * Full HDR (engine 0.18): render for this display (its SDR white and peak,
   * `Ceiling::Display`); null renders SDR, as before.
   */
  display?: { whiteNits: number; peakNits: number } | null
  /**
   * The window draws F16 frames (WebGPU's float canvas): a settled SDR
   * picture and the 1:1 tiles go as linear Display P3 half floats, not
   * 8-bit files. Absent or false: as before.
   */
  float?: boolean
  /**
   * The gamut warning (E22, soft proofing): also render, beside a settled
   * SDR picture, where its colours fall outside the export's colour space
   * (the proof's profile while proofing).
   */
  gamut?: boolean
  /**
   * Soft proofing: the settled picture, the before and the 1:1 tiles as
   * this proof makes them (shared/proof.ts). Drafts stay unproofed; `display`
   * is null while proofing (paper has no light above white).
   */
  proof?: ProofSettings | null
  /** Screen | Proof: also render the settled picture unproofed, for the split's other side. */
  proofScreen?: boolean
}

/** What a proofed picture was proofed with (`proofKey`), and the profile's name. */
export interface ProofShown {
  key: string
  name: string
  /** A CMYK or grey profile: engine 0.21 measures the gamut warning against it, but makes no preview. */
  warnOnly?: boolean
}

/** Why a picture asked to be proofed was not: its profile is nowhere, or the engine refused it. */
export interface ProofIssue {
  kind: 'missing' | 'unusable'
  key: string
  name: string
  /** The engine's or the header's reason (unusable). */
  why?: string
}

/** A proof's settings tried on the engine: usable (with the paper's white, 0…255 Display P3), or why not. */
export type ProofCheck =
  | { ok: true; warnOnly: boolean; paper: [number, number, number] | null }
  | { ok: false; issue: ProofIssue }

/** A profile file chosen with Browse… or Locate…: the profile, or why it cannot be used. */
export type ProofBrowsed = { profile: FoundProfile } | { error: string }

export interface RenderReport {
  totalMs: number
  decodeMs: number
  colorMs: number
  encodeMs: number
  gradeLines: string[]
  /**
   * Samples the grade clamped. Since engine 0.21 (E37) a masked layer's are
   * counted only over the box it ran over (its mask's support): the ones its
   * mask discards are not.
   */
  clampedSamples: number
  loss: LossReport
  notes: string[]
  colorSpace: string
  /** Per local layer id: whether it applied, and how much of the frame its mask covers (0…1). */
  layers?: Record<string, { applied: boolean; coverage: number | null; ms: number }>
}

export interface RenderEvent {
  key: string
  seq: number
  /** The renderer's number for the recipe this was rendered from (see `develop.update`). */
  rev?: number
  /** `screen`: the settled picture unproofed, beside a proof (Screen | Proof). */
  kind: 'draft' | 'full' | 'before' | 'mask' | 'mask-thumb' | 'headroom' | 'gamut' | 'screen'
  url: string
  /**
   * Full HDR's settled picture: its SDR companion as a file, for what reads
   * pixels (the eyedropper, scopes, overlays, a range's key, the brush's Auto
   * Mask). Absent, `url` is read (a frame's own bitmap is its companion).
   */
  readUrl?: string
  /** A mask's (or mask thumbnail's) layer. */
  layerId?: string
  /** The view the render was made for: the crop tool's whole frame, or the framed picture. */
  cropMode?: boolean
  width: number
  height: number
  /** Present for picture renders: the measurements behind the histogram and hue chart. */
  stats?: ImageStats
  /** Present for a mask render with the masked-region hue chart. */
  maskStats?: ImageStats
  /**
   * Present for a settled render of a PQ/HLG photo: the graded picture as an
   * HDR export would hold it, measured in linear light (1.0 is reference
   * white; the histograms span `0…range_max`).
   */
  hdrStats?: ImageStats
  /** A headroom plane: how many stops above white its full scale stands for. */
  stops?: number
  /** A gamut warning's plane: the space it proofs against (the export's). */
  gamutTo?: ExportSettings['colorSpace']
  /** A gamut warning's plane made against the proof's profile instead: its name. */
  gamutProof?: string
  /** A settled picture or a before made as a soft proof. */
  proof?: ProofShown
  /** A settled picture asked to be proofed and shown unproofed, and why. */
  proofIssue?: ProofIssue
  /**
   * A Full HDR render: the display's ceiling over SDR white (the master's
   * `display.headroom`), where its light stops: what the clipping overlay
   * marks as blown in its F16 pixels.
   */
  ceiling?: number
  report?: RenderReport
}

/**
 * The settled picture's scopes from the engine (E76): which picture (its
 * `url`, as the window shows it), read through which mask plane (a mask
 * event's `url`, the scopes "in mask"), for which scopes.
 */
export interface ScopesRequest {
  key: string
  url: string
  mask: string | null
  want: ScopeKind[]
}

/**
 * A part of the picture as the loupe shows it (straightened, cropped,
 * warped, or the crop tool's whole frame), rendered at full resolution.
 */
/** PIXL Enhance's preview made: where its square is, in fractions of the frame. */
export interface EnhancePreview {
  square: { x: number; y: number; width: number; height: number }
}

/** The open RAW's full-size develop (its master) under way: how long it should take, or over. */
export interface MasterEvent {
  key: string
  /** Started, counted further (`progress`), or over. */
  phase: 'start' | 'progress' | 'end'
  /**
   * What the engine has counted (engine 0.21.0, E68): the model's windows
   * and the develop's bands done of all it has laid out so far. Its total
   * can grow between stages (a RAW denoise, then the demosaic).
   */
  progress?: { done: number; total: number }
}

/**
 * The PIXL demosaic's part in the open RAW (a development kit's), for the
 * loupe's badge: its master being developed, the picture developed by it,
 * or the engine refused it and the released develop stood in.
 */
export type PixlDemosaicState = 'developing' | 'on' | 'refused'

export interface PixlDemosaicEvent {
  key: string
  /** Null: not the PIXL demosaic's (its switch turned off). */
  state: PixlDemosaicState | null
}

export interface RegionRequest {
  key: string
  /** Fractions (0…1) of the picture as shown. */
  x: number
  y: number
  width: number
  height: number
  /** Output pixels per full-resolution pixel (1 for 100%). */
  zoom: number
}

export interface RegionResult {
  url: string
  /** The part rendered, as fractions of the picture as shown. */
  x: number
  y: number
  width: number
  height: number
  ms: number
  /** The proof it was made for (`proofKey`), or absent when none was asked. */
  proof?: string
}

export interface SampleResult {
  /** Linear Rec.2020 of the source (before the white balance), averaged over 5×5. */
  linear: [number, number, number]
  wb: { temperature: number; tint: number; clamped: boolean } | null
}

// ── Presets ──────────────────────────────────────────────────────────────────

export interface Preset {
  id: string
  name: string
  group: string
  builtin: boolean
  groups: RecipeGroup[]
  recipe: Recipe
  /**
   * The fields it sets, when it sets only those (a built-in look): applied,
   * the photo's other sliders in the same groups stay as they are.
   */
  fields?: string[][]
  /**
   * A custom white balance as the engine's white (`opOf`), so the preset can
   * be converted onto a photo of the other kind (RAW ↔ anything else);
   * `absolute` says which kind `recipe.wb` is in (absolute Kelvin on a RAW),
   * and a photo of that kind takes the numbers as they are.
   */
  wbOp?: { kelvin: number; tint: number; absolute: boolean }
  /** A look's collection, tags and source (`looks/types.ts`); absent on a saved preset. */
  meta?: LookMeta
  /** Masks and AI steps it makes on the photo it is applied to (`looks/smart.ts`). */
  smart?: SmartPart
}

/** The cards the Looks browser can see, in its order, on the open photo. */
export interface LookThumbRequest {
  key: string
  /** Counts the browser's asks: an older one arriving late changes nothing. */
  token: number
  /**
   * The recipe the looks go on (the photo's own, or what it was before a look
   * on trial). Absent with no Develop session (Quick develop): the photo as it
   * stands, or as it stood before its step `under` of a Library batch.
   */
  base?: Recipe
  under?: number
  /** The looks at this Amount (0…100), not whole (Quick develop's preview). */
  amount?: number
  /** Catalog ids, saved presets' ids, or `current` for the photo as it is. */
  ids: string[]
  /** The cards' long edge, in pixels. */
  edge: number
}

export interface LookThumbEvent {
  key: string
  token: number
  id: string
  url: string
  width: number
  height: number
}

export interface LutProfile {
  name: string
  path: string
}

/** Where the lens catalogue stands (Settings, the Lens panel's credit). */
export interface LensCatalogStatus {
  version: string | null
  /** The catalogue the app shipped, or a newer one from the models server. */
  origin: 'bundled' | 'online' | null
  generated: string | null
  lensfunCommit: string | null
  lenses: number
  cameras: number
  imported: number
  /** When the server was last asked, and what went wrong if it could not be. */
  checkedAt: string | null
  error: string | null
  url: string
}

/** A lens the profile search found. */
export interface LensSearchHit {
  id: string
  name: string
  mount: string | null
  /** The calibration camera's crop factor (a lens profiled on several bodies has one per). */
  crop: number | null
  source: string | null
}

/** A photo's lens profile: which one, found how, and its correction for this photo. */
export interface LensMatch {
  profile: {
    id: string
    name: string
    source: string | null
    mount: string | null
    calibrationCrop: number | null
  } | null
  /** The camera the catalogue found for the photo (its crop factor). */
  camera: { name: string; crop: number } | null
  resolved: ResolvedProfile | null
  /** The catalogue version it was resolved from. */
  catalog: string | null
}

/** A watermark PNG as the export dialog shows it. */
export interface WatermarkFile {
  path: string
  width: number
  height: number
  /** The picture as a data URL, for the preview. */
  url: string
}

export interface ExportPreset {
  id: string
  name: string
  settings: ExportSettings
}

/** One photo as an export would write it, at a reduced size (main/exporter.ts `preview`). */
export interface ExportPreview {
  url: string
  /** The preview's own size, not the export's. */
  width: number
  height: number
  /** The preview file's size in bytes: the encoder's quality, at that size. */
  bytes: number
  format: string
  /** Where the preview differs from the export, and what the engine said. */
  notes: string[]
}

/**
 * What the export sheet knows of the photos it would export, read once for
 * a selection (main/exporter.ts `facts`): how many, which are offline, and a
 * sample's size and HDR as probed, for the size estimate and the HDR guards.
 */
export interface ExportFacts {
  photos: number
  offline: number
  /** The first photos (up to a hundred), as probed: their size upright, before any crop. */
  sample: {
    key: string
    width: number
    height: number
    isHdr: boolean
    hasGainMap: boolean
    /** A RAW developed in Scene (not a linear DNG). */
    isRaw: boolean
  }[]
}

/**
 * One export in the queue (main/exportqueue.ts), as the top bar's pill and
 * its receipt show it: queued, running, or finished (the last few are kept).
 */
export interface ExportProgress {
  jobId: string
  /** The preset it was made with ("Web 2048"), or null for settings of the person's own. */
  label: string | null
  done: number
  total: number
  current: string | null
  /** `warning`: the file was written, but not all of it (its metadata). */
  errors: { name: string; message: string; warning?: boolean }[]
  finished: boolean
  outputs: string[]
  /** Waiting its turn behind another export. */
  queued: boolean
  /** When it began writing (ms since the epoch); null while queued. */
  startedAt: number | null
  /** When it ended; null until then. */
  finishedAt: number | null
  /** Photos passed over because their original is offline, by name. */
  skipped: string[]
  /** Its engine is waiting for the editing to settle ("Paused while you edit"). */
  paused: boolean
  /** Stopped before it was done. */
  stopped: boolean
  /** The disk filled: the export stopped at the first file that would not fit. */
  diskFull: boolean
  /** Photos Retry would export again: those that failed, and those a full disk left. */
  retryable: number
}

export type { BasicSetting, ConvertReport }

// ── Updates ──────────────────────────────────────────────────────────────────

/** `latest` follows stable releases; `beta` also takes prereleases (0.3.0-beta.1). */
export type UpdateChannel = 'latest' | 'beta'

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'error'
  /** A development build: there is nothing to update against. */
  | 'disabled'

export interface UpdateProgress {
  percent: number
  transferred: number
  total: number
  bytesPerSecond: number
}

export interface UpdateState {
  phase: UpdatePhase
  channel: UpdateChannel
  currentVersion: string
  /** The newest version the feed offered. */
  version?: string
  releaseDate?: string
  progress?: UpdateProgress
  error?: string
  lastCheckedAt?: string
  /** This version is below the release policy's floor: it must update before it goes on. */
  required?: { minVersion: string; message?: string }
  /** What the offered version brings, from the feed (shared/releasenotes.ts `parseReleaseNotes`). */
  notes?: ReleaseNotes | null
}

// ── Preferences ──────────────────────────────────────────────────────────────

/** Crash reports leave the machine only once the user says yes; `unset` asks once. */
export type CrashConsent = 'unset' | 'on' | 'off'

export interface Prefs {
  updateChannel: UpdateChannel
  crashReports: CrashConsent
  version: string
  platform: string
  arch: string
}

/** An uncaught error or rejection in the renderer. */
export interface ErrorReport {
  kind: 'error' | 'rejection'
  message: string
  stack?: string
}

/** Lens → Remove chromatic aberration: the measurement, and how much it explains. */
export interface CaMeasurement {
  ca: LateralCa
  /** RMS shift of red and blue from green, before and after the correction, in pixels. */
  red: [number, number]
  blue: [number, number]
  points: number
}

/** One AI model, as Settings lists it. */
export interface ModelInfo {
  id: string
  title: string
  role:
    | 'upscale'
    | 'denoise'
    | 'deblur'
    | 'restore'
    | 'segment'
    | 'inpaint'
    | 'depth'
    | 'demosaic'
    | 'raw-denoise'
    | 'faces'
  bytes: number
  licence: string
  holder: string
  /** What is known about the training data's own terms. */
  caveat: string
  installed: boolean
  /** 0…1 while downloading, else null. */
  progress: number | null
  error?: string
  /** How long it takes on this computer, for one photo (see `modelSpeed.ts`). */
  speed: ModelSpeed | null
  /** Settings lists it: false for a borrowed model PIXL's own replaces (shared/borrowed.ts). */
  listed: boolean
}

/** Gemma, the local assistant: its files, its server, its switch and benchmark. */
export interface BrainStatus {
  id: string
  /** llama.cpp ships a server for this computer. */
  supported: boolean
  bytes: number
  licence: string
  installed: boolean
  /** 0…1 while downloading. */
  progress: number | null
  error: string | null
  running: boolean
  benchmarking: boolean
  on: boolean
  benchmark: HeavyBenchmark | null
  /** This computer, as a benchmark names it. */
  machine: string
}

/** Which provider AI models run on, and what the performance test measured. */
export interface ProviderInfo {
  choice: 'cpu' | 'accelerated'
  /** The accelerator the bundled runtime offers ('coreml', 'directml'), if any. */
  accelerator: string | null
  /** The last test's times, and which model it timed (absent in a test saved before it was kept). */
  measured?: { cpuMs: number | null; acceleratedMs: number | null; model?: string }
}

/** Where a photo's AI denoise stands: nothing made yet, the preview, or the full resolution. */
