import fs from 'fs'
import path from 'path'

const CONTENT = path.join(process.cwd(), 'content')

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
}

function readCollection(dir) {
  const fullDir = path.join(CONTENT, dir)
  return fs
    .readdirSync(fullDir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(path.join(fullDir, f)))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
}

export const getPage = (slug) => readJson(path.join(CONTENT, 'pages', `${slug}.json`))
export const getPages = () => {
  const dir = path.join(CONTENT, 'pages')
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ slug: f.replace(/\.json$/, ''), ...readJson(path.join(dir, f)) }))
}
export const getServices = () => readCollection('services')
