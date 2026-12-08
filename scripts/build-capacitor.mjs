import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = process.cwd()
const backupDir = path.join(rootDir, '.capacitor-export-backup')
const targets = [
  {
    src: path.join(rootDir, 'src', 'app', 'api'),
    dst: path.join(backupDir, 'api'),
  },
  {
    src: path.join(rootDir, 'tests', 'sync-route.test.ts'),
    dst: path.join(backupDir, 'sync-route.test.ts'),
  },
]

// Next.js static export (`output: 'export'`) rejects dynamic API route handlers,
// and tests/sync-route.test.ts imports that route during `next build` typecheck.
// Temporarily move both aside during the Capacitor export build and restore in finally.
if (fs.existsSync(backupDir)) {
  throw new Error(`Backup directory already exists: ${backupDir}`)
}

fs.mkdirSync(backupDir, { recursive: true })
const moved = []

try {
  for (const item of targets) {
    if (fs.existsSync(item.src)) {
      fs.renameSync(item.src, item.dst)
      moved.push(item)
    }
  }

  execSync('npx next build', {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      CAPACITOR_BUILD: '1',
    },
  })
} finally {
  for (const item of moved.reverse()) {
    if (fs.existsSync(item.dst)) {
      fs.renameSync(item.dst, item.src)
    }
  }
  if (fs.existsSync(backupDir)) {
    fs.rmSync(backupDir, { recursive: true, force: true })
  }
}
