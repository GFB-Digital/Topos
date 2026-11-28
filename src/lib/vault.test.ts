// Tests für die verschlüsselten Studienkurse. Aufruf: npm test

import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { describe, it } from 'node:test'
import { STUDY_FILE } from '../content/study.ts'
import { parseCourses } from './importer.ts'
import { fingerprint, isSealed, normalizePassword, openText, sealText, VaultError } from './vault.ts'

// Wenige Durchläufe, damit die Tests schnell bleiben (die App nutzt 600 000)
const FAST = 1000
const TEXT = JSON.stringify([{ id: 'kurs', title: 'Größenänderung „Ü“ 📐', tiles: [] }])

async function rejectsWith(promise: Promise<unknown>, reason: VaultError['reason']) {
  await assert.rejects(promise, (error: unknown) => error instanceof VaultError && error.reason === reason)
}

describe('Verschlüsselte Kursdatei', () => {
  it('lässt sich mit dem Passwort wieder öffnen (auch Umlaute und Emojis)', async () => {
    const sealed = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    assert.ok(isSealed(sealed))
    assert.equal(await openText(sealed, 'bakuro-tifema-sodine'), TEXT)
  })

  it('Groß/Klein, Leerzeichen und Bindestriche im Passwort spielen keine Rolle', async () => {
    assert.equal(normalizePassword(' Bakuro Tifema-SODINE '), 'bakurotifemasodine')
    const sealed = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    assert.equal(await openText(sealed, 'Bakuro tifema sodine'), TEXT)
  })

  it('verrät den Inhalt nicht und sieht jedes Mal anders aus', async () => {
    const a = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    const b = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    assert.notDeepEqual(a, b)
    assert.ok(!Buffer.from(a).toString('latin1').includes('kurs'))
  })

  it('meldet ein falsches Passwort', async () => {
    const sealed = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    await rejectsWith(openText(sealed, 'bakuro-tifema-sodina'), 'password')
  })

  it('erkennt eine veränderte Datei', async () => {
    const sealed = await sealText(TEXT, 'bakuro-tifema-sodine', FAST)
    sealed[sealed.length - 5] ^= 1
    await rejectsWith(openText(sealed, 'bakuro-tifema-sodine'), 'password')
  })

  it('erkennt eine fremde Datei', async () => {
    await rejectsWith(openText(new TextEncoder().encode('{"id":"x"}' + ' '.repeat(40)), 'egal-egal'), 'format')
  })

  it('lehnt zu kurze Passwörter ab', async () => {
    await assert.rejects(sealText(TEXT, 'kurz', FAST))
  })
})

describe('Studienkurse in der App', () => {
  it('Datei und Versionsangabe passen zusammen', async () => {
    const file = new URL('../../public/studienkurse.bin', import.meta.url)
    if (STUDY_FILE.version === '') {
      assert.equal(existsSync(file), false)
      return
    }
    const bytes = new Uint8Array(readFileSync(file))
    assert.ok(isSealed(bytes), 'keine verschlüsselte Kursdatei')
    assert.equal(await fingerprint(bytes), STUDY_FILE.version, 'study.ts passt nicht zur Datei: verschluesseln.mjs neu ausführen')
  })

  // Nur auf dem PC mit dem privaten Ordner kurse/ (auf GitHub gibt es kein Passwort)
  const passwordFile = new URL('../../kurse/.passwort', import.meta.url)
  it('lässt sich mit dem echten Passwort öffnen und importieren', { skip: !existsSync(passwordFile) }, async () => {
    const bytes = new Uint8Array(readFileSync(new URL('../../public/studienkurse.bin', import.meta.url)))
    const outcome = parseCourses(await openText(bytes, readFileSync(passwordFile, 'utf8')))
    assert.equal(outcome.ok, true)
    if (outcome.ok) assert.ok(outcome.courses.length >= 3)
  })
})
