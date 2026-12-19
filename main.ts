import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildDossier } from './vendor/makefun-game.ts'

// Keep the handoff independent of the grader's current directory.
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output'
mkdirSync(destination, {recursive:true})
for (const tree of ['game', 'screenshots']) {
  const source = new URL('./' + tree + '/', import.meta.url)
  cpSync(source, join(destination, tree), {recursive:true})
}
const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: {max:4, max_bytes:256 * 1024},
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
})
writeFileSync(join(destination, 'dossier.json'), dossier)
