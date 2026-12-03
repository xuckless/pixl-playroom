import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildColor,
  buildEncode,
  defaultExportSettings,
  masterPolicy,
  writesHdr,
  normaliseExportSettings,
  metadataPlan,
  outputSharpen,
  outputSharpenRequest,
  type ExportSettings,
  type MetadataPlan,
  type OutputSharpenSetting
} from '../src/shared/export'
import type { PhotoMeta } from '../src/shared/ipc'
import { existsSync, linkSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { sameFile } from '../src/main/exists'

const withSharpen = (
  o: Partial<OutputSharpenSetting>,
  hdr: ExportSettings['hdr']['mode'] = 'sdr'
): ExportSettings => {
  const s = defaultExportSettings()
  return {
    ...s,
    outputSharpen: { ...s.outputSharpen, enabled: true, ...o },
    hdr: { ...s.hdr, mode: hdr }
  }
}

test('output sharpening is off by default and when disabled', () => {
  assert.equal(outputSharpen(defaultExportSettings()), null)
  assert.equal(outputSharpen(withSharpen({ enabled: false })), null)
})

test('HDR output is never sharpened', () => {
  assert.equal(outputSharpen(withSharpen({}, 'keep')), null)
  assert.equal(outputSharpen(withSharpen({}, 'expand')), null)
  assert.notEqual(outputSharpen(withSharpen({}, 'sdr')), null)
})

test('the radius follows the media', () => {
  const radius = (media: OutputSharpenSetting['media']): number =>
    outputSharpen(withSharpen({ media }))!.radius
  assert.equal(radius('screen'), 0.6)
  assert.equal(radius('glossy'), 1)
  assert.equal(radius('matte'), 1.3)
})

test('the amount grows with the setting, and matte paper takes more', () => {
  const amount = (o: Partial<OutputSharpenSetting>): number => outputSharpen(withSharpen(o))!.amount
  for (const media of ['screen', 'matte', 'glossy'] as const) {
    assert.ok(amount({ media, amount: 'low' }) < amount({ media, amount: 'standard' }))
    assert.ok(amount({ media, amount: 'standard' }) < amount({ media, amount: 'high' }))
  }
  assert.ok(amount({ media: 'matte', amount: 'high' }) > amount({ media: 'screen', amount: 'low' }))
  assert.ok(
    amount({ media: 'matte', amount: 'standard' }) > amount({ media: 'glossy', amount: 'standard' })
  )
  assert.equal(amount({ media: 'screen', amount: 'standard' }), 0.75)
  assert.equal(amount({ media: 'matte', amount: 'high' }), 1.32)
})

test('every setting stays inside the ranges the compiler gives the engine', () => {
  for (const media of ['screen', 'matte', 'glossy'] as const) {
    for (const amount of ['low', 'standard', 'high'] as const) {
      const sh = outputSharpen(withSharpen({ media, amount }))!
      assert.ok(sh.amount > 0 && sh.amount <= 3)
      assert.ok(sh.radius >= 0.5 && sh.radius <= 3)
      assert.ok(sh.detail >= 0 && sh.detail <= 1)
      assert.equal(sh.masking, 0)
    }
  }
})

test('output sharpening runs in the export space as encoded', () => {
  const s = { ...withSharpen({}), colorSpace: 'AdobeRgb' as const }
  assert.deepEqual(outputSharpenRequest(s, outputSharpen(s)!), {
    space: {
      Encoded: {
        space: 'AdobeRgb',
        intent: s.intent,
        black_point_compensation: s.blackPointCompensation
      }
    },
    sharpen: outputSharpen(s)!
  })
})

test('the defaults carry the sharpening and metadata settings', () => {
  const s = defaultExportSettings()
  assert.deepEqual(s.outputSharpen, { enabled: false, media: 'screen', amount: 'standard' })
  assert.equal(s.metaMode, 'all')
  assert.equal(s.removeLocation, false)
  assert.equal(s.copyright, '')
})

test('settings saved before these fields merge to their defaults', () => {
  // What `export.last` or a preset held before output sharpening existed.
  const old = defaultExportSettings() as Partial<ExportSettings>
  delete old.outputSharpen
  delete old.metaMode
  delete old.removeLocation
  delete old.copyright
  const saved = JSON.parse(JSON.stringify({ ...old, format: 'png', quality: 75 }))
  const merged: ExportSettings = { ...defaultExportSettings(), ...saved }
  assert.equal(merged.format, 'png')
  assert.equal(merged.quality, 75)
  assert.deepEqual(merged.outputSharpen, defaultExportSettings().outputSharpen)
  assert.equal(merged.metaMode, 'all')
  assert.equal(merged.removeLocation, false)
  assert.equal(merged.copyright, '')
  assert.equal(outputSharpen(merged), null)
})

// ── metadata ──

const photo: PhotoMeta = {
  title: 'Lake at dusk',
  caption: 'Winnipeg Beach',
  copyright: '© 2026 Ali',
  keywords: ['Places|Canada', 'Water']
}

const plan = (o: Partial<ExportSettings>, meta: PhotoMeta | null = photo): MetadataPlan =>
  metadataPlan({ ...defaultExportSettings(), ...o }, meta)

test('all: the blocks kept, and the photo’s fields in each', () => {
  const p = plan({})
  assert.deepEqual(p.policy, { exif: true, icc: true, xmp: true, iptc: true })
  assert.equal(p.removeLocation, false)
  assert.deepEqual(p.tags, {
    'EXIF:Copyright': '© 2026 Ali',
    'EXIF:ImageDescription': 'Winnipeg Beach',
    'XMP-dc:Rights': '© 2026 Ali',
    'XMP-dc:Title': 'Lake at dusk',
    'XMP-dc:Description': 'Winnipeg Beach',
    'XMP-dc:Subject': ['Places', 'Canada', 'Water'],
    'XMP-lr:HierarchicalSubject': ['Places|Canada', 'Water'],
    'IPTC:CopyrightNotice': '© 2026 Ali',
    'IPTC:ObjectName': 'Lake at dusk',
    'IPTC:Caption-Abstract': 'Winnipeg Beach',
    'IPTC:Keywords': ['Places', 'Canada', 'Water'],
    'IPTC:CodedCharacterSet': 'UTF8'
  })
})

test('all: nothing is written into a block that was left out', () => {
  const groups = (o: Partial<ExportSettings['metadata']>): string[] => {
    const p = plan({ metadata: { ...defaultExportSettings().metadata, ...o } })
    return [...new Set(Object.keys(p.tags).map((k) => k.split(/[-:]/)[0]))].sort()
  }
  assert.deepEqual(groups({ xmp: false }), ['EXIF', 'IPTC'])
  assert.deepEqual(groups({ iptc: false }), ['EXIF', 'XMP'])
  assert.deepEqual(groups({ exif: false }), ['IPTC', 'XMP'])
  assert.deepEqual(groups({ exif: false, xmp: false, iptc: false }), [])
  // The engine copies what the settings keep.
  const p = plan({ metadata: { exif: false, icc: false, xmp: true, iptc: false } })
  assert.deepEqual(p.policy, { exif: false, icc: false, xmp: true, iptc: false })
})

test('copyright only: the profile at most, and the copyright in all three', () => {
  const p = plan({ metaMode: 'copyrightOnly' })
  assert.deepEqual(p.policy, { exif: false, icc: true, xmp: false, iptc: false })
  assert.deepEqual(p.tags, {
    'EXIF:Copyright': '© 2026 Ali',
    'XMP-dc:Rights': '© 2026 Ali',
    'IPTC:CopyrightNotice': '© 2026 Ali',
    'IPTC:CodedCharacterSet': 'UTF8'
  })
  const noIcc = plan({
    metaMode: 'copyrightOnly',
    metadata: { exif: true, icc: false, xmp: true, iptc: true }
  })
  assert.deepEqual(noIcc.policy, { exif: false, icc: false, xmp: false, iptc: false })
  // No copyright anywhere: nothing to write.
  assert.deepEqual(plan({ metaMode: 'copyrightOnly' }, { ...photo, copyright: null }).tags, {})
})

test('the photo’s copyright first, the dialog’s when it has none', () => {
  assert.equal(plan({ copyright: 'Studio' }).tags['EXIF:Copyright'], '© 2026 Ali')
  const blank = { ...photo, copyright: '  ' }
  assert.equal(plan({ copyright: ' Studio ' }, blank).tags['XMP-dc:Rights'], 'Studio')
  assert.equal(plan({ copyright: 'Studio' }, null).tags['IPTC:CopyrightNotice'], 'Studio')
  assert.equal(plan({}, { ...photo, copyright: null }).tags['EXIF:Copyright'], undefined)
})

test('an unknown photo writes only the dialog’s copyright', () => {
  assert.deepEqual(plan({}, null).tags, {})
  assert.deepEqual(Object.keys(plan({ copyright: 'Studio' }, null).tags).sort(), [
    'EXIF:Copyright',
    'IPTC:CodedCharacterSet',
    'IPTC:CopyrightNotice',
    'XMP-dc:Rights'
  ])
})

test('location is removed only where it could be', () => {
  const keep = (o: Partial<ExportSettings['metadata']>): ExportSettings['metadata'] => ({
    ...defaultExportSettings().metadata,
    ...o
  })
  assert.equal(plan({ removeLocation: true }).removeLocation, true)
  assert.equal(plan({ removeLocation: false }).removeLocation, false)
  assert.equal(plan({ removeLocation: true, metaMode: 'copyrightOnly' }).removeLocation, false)
  assert.equal(plan({ removeLocation: true, metadata: keep({ exif: false }) }).removeLocation, true)
  assert.equal(
    plan({ removeLocation: true, metadata: keep({ exif: false, xmp: false }) }).removeLocation,
    false
  )
})

test('AVIF files state their matrix: BT.601 for SDR as before, BT.2020 wide or HDR, none lossless', () => {
  const s = { ...defaultExportSettings(), format: 'avif' as const, bitDepth: 8 }
  type Avif = Extract<ReturnType<typeof buildEncode>['encode'], { Avif: unknown }>['Avif']
  const avif = (e: ReturnType<typeof buildEncode>['encode']): Avif => {
    assert.ok(typeof e === 'object' && 'Avif' in e)
    return e.Avif
  }
  assert.equal(avif(buildEncode(s, 4).encode).matrix, 'Bt601')
  assert.equal(avif(buildEncode({ ...s, colorSpace: 'Rec2020' }, 4).encode).matrix, 'Bt2020Ncl')
  assert.equal(avif(buildEncode({ ...s, lossless: true }, 4).encode).matrix, 'Identity')
  const hdr = buildEncode(s, 4, true)
  assert.equal(avif(hdr.encode).matrix, 'Bt2020Ncl')
  // PQ/HLG never leaves at 8 bits.
  assert.equal(avif(hdr.encode).bit_depth, 10)
  assert.equal(hdr.depth, 'Sixteen')
})

test('an SDR photo expanded to HDR clips at the peak, as before', () => {
  const s = defaultExportSettings()
  const c = buildColor({ ...s, format: 'avif', hdr: { ...s.hdr, mode: 'expand' } }, false)
  assert.ok(typeof c === 'object' && 'Expand' in c)
  assert.equal(c.Expand.limit, 'Clip')
})

test('an export never takes the original by another name', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'playroom-export-'))
  try {
    const original = join(dir, 'IMG_1.JPG')
    writeFileSync(original, 'x')
    writeFileSync(join(dir, 'other.jpg'), 'x')
    linkSync(original, join(dir, 'linked.jpg'))
    assert.equal(await sameFile(original, original), true)
    assert.equal(await sameFile(join(dir, 'linked.jpg'), original), true)
    assert.equal(await sameFile(join(dir, 'other.jpg'), original), false)
    assert.equal(await sameFile(join(dir, 'missing.jpg'), original), false)
    // Only a case-insensitive disk (macOS, Windows) has IMG_1.jpg at all, and there it is the original.
    const folded = join(dir, 'IMG_1.jpg')
    assert.equal(await sameFile(folded, original), existsSync(folded))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

// ── The engine's own HDR path (`ColorPolicy::Master`) ──

const hdrPhoto = { isHdr: true, hasGainMap: false, editsBase: false, isRaw: false }
const mapPhoto = { isHdr: false, hasGainMap: true, editsBase: false, isRaw: false }
const rawPhoto = { isHdr: false, hasGainMap: false, editsBase: false, isRaw: true }
const withHdr = (
  format: ExportSettings['format'],
  mode: ExportSettings['hdr']['mode'],
  more: Partial<ExportSettings> = {}
): ExportSettings => {
  const d = defaultExportSettings()
  return { ...d, format, ...more, hdr: { ...d.hdr, mode } }
}

test('Master takes an HDR photo’s gain map, PQ and Display P3 SDR; nothing else', () => {
  assert.deepEqual(masterPolicy(withHdr('jpeg', 'gainmap'), hdrPhoto), {
    headroom: true,
    peak: 'Measured',
    ceiling: 'Peak',
    reach: 'Measured',
    look: 'Colorimetric',
    // Engine 0.18's two required fields, at 0.17's bytes.
    float: 'LinearPixlRgb',
    companion: null
  })
  assert.equal(masterPolicy(withHdr('avif', 'gainmap'), mapPhoto)?.headroom, true)
  assert.equal(masterPolicy(withHdr('jxl', 'keep'), hdrPhoto)?.headroom, true)
  assert.equal(masterPolicy(withHdr('png', 'keep'), hdrPhoto)?.headroom, true)
  const sdr = masterPolicy(withHdr('jpeg', 'sdr', { colorSpace: 'DisplayP3' }), hdrPhoto)
  assert.equal(sdr?.headroom, false)
  // SDR carries no ceiling (the engine refuses one).
  assert.equal(sdr?.ceiling, null)
})

test('Master stays out where the engine has no way to say it', () => {
  // A PQ AVIF, an expanded SDR photo, an SDR file in sRGB, an SDR source.
  assert.equal(masterPolicy(withHdr('avif', 'keep'), hdrPhoto), null)
  assert.equal(masterPolicy(withHdr('jxl', 'expand'), { ...hdrPhoto, isHdr: false }), null)
  assert.equal(masterPolicy(withHdr('jpeg', 'sdr'), hdrPhoto), null)
  assert.equal(masterPolicy(withHdr('jpeg', 'gainmap'), { ...rawPhoto, isRaw: false }), null)
  // A gain-map photo edited on its SDR base: the engine would apply the map under the edit.
  assert.equal(masterPolicy(withHdr('jpeg', 'gainmap'), { ...mapPhoto, editsBase: true }), null)
  // Off by the setting.
  const off = withHdr('jpeg', 'gainmap')
  assert.equal(masterPolicy({ ...off, hdr: { ...off.hdr, pixl: false } }, hdrPhoto), null)
})

test('a RAW’s light above white is written by Master wherever HDR is asked for', () => {
  const rows: [string, ExportSettings, boolean | null][] = [
    ['a gain map in a JPEG', withHdr('jpeg', 'gainmap'), true],
    ['a gain map in an AVIF', withHdr('avif', 'gainmap'), true],
    ['HDR kept in JPEG XL (PQ)', withHdr('jxl', 'keep'), true],
    ['HDR kept in PNG (PQ)', withHdr('png', 'keep'), true],
    ['HDR kept in AVIF (the master’s gain map)', withHdr('avif', 'keep'), true],
    ['SDR stays classic, as the SDR window shows it', withHdr('jpeg', 'sdr'), null],
    ['SDR in Display P3 too', withHdr('jpeg', 'sdr', { colorSpace: 'DisplayP3' }), null],
    ['expanded stays classic', withHdr('jxl', 'expand'), null],
    ['a gain map in a format with none', withHdr('png', 'gainmap'), null]
  ]
  for (const [name, s, headroom] of rows) {
    assert.equal(masterPolicy(s, rawPhoto)?.headroom ?? null, headroom, name)
    assert.equal(writesHdr(s, rawPhoto), headroom === true || s.hdr.mode === 'expand', name)
  }
  const off = withHdr('jpeg', 'gainmap')
  assert.equal(masterPolicy({ ...off, hdr: { ...off.hdr, pixl: false } }, rawPhoto), null)
})

test('Master’s ceiling is the photo’s peak or a stated number the engine accepts', () => {
  const s = withHdr('jxl', 'keep')
  const at = (ceiling: number | null): unknown =>
    masterPolicy({ ...s, hdr: { ...s.hdr, ceiling } }, hdrPhoto)?.ceiling
  assert.equal(at(null), 'Peak')
  assert.deepEqual(at(1000), { Nits: 1000 })
  assert.deepEqual(at(50), { Nits: 203 })
  assert.deepEqual(at(99999), { Nits: 10000 })
})

test('saved settings from before Master read as PIXL’s path on, ceiling the photo’s', () => {
  const old = defaultExportSettings() as Partial<ExportSettings>
  const { pixl, ceiling, ...hdr } = defaultExportSettings().hdr
  void pixl
  void ceiling
  const n = normaliseExportSettings({ ...old, hdr } as Partial<ExportSettings>)
  assert.equal(n.hdr.pixl, true)
  assert.equal(n.hdr.ceiling, null)
})
