import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { dateien } from '../werkzeug/fassung.mjs'

const APP = join(import.meta.dirname, '..')

test('Jede Seite bittet Suchmaschinen, sie nicht anzuzeigen', () => {
  const seiten = dateien(APP).filter((pfad) => pfad.endsWith('.html'))
  assert.ok(seiten.includes('index.html'))
  for (const seite of seiten) assert.match(readFileSync(join(APP, seite), 'utf8'), /<meta name="robots" content="noindex">/, seite)
})
