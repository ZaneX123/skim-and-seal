import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildDossier } from './vendor/makefun-game.ts'

// Keep the handoff independent of the grader's current directory.
const destination = process.env.MAKEFUN_OUTPUT_DIR || '/output'
const project = fileURLToPath(new URL('.', import.meta.url))

function stage(relative: string) {
  const dir = join(project, relative)
  mkdirSync(join(destination, relative), {recursive:true})
  for (const item of readdirSync(dir, {withFileTypes:true})) {
    const path = join(relative, item.name)
    if (item.isDirectory()) stage(path)
    else if (item.isFile()) copyFileSync(join(project, path), join(destination, path))
    else throw new Error('Unexpected entry in contest files: ' + path)
  }
}
stage('game')
stage('screenshots')
const dossier = buildDossier(destination, {
  text_max_bytes: 163840,
  screenshots: {max:4, max_bytes:256 * 1024},
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
})
writeFileSync(join(destination, 'dossier.json'), dossier)
