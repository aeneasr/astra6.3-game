import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { build } from 'vite'

// Generate in memory so the regular website in dist stays intact.
const { output } = await build({
  base: './',
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
  },
})

const page = output.find(asset => asset.fileName === 'index.html')
const styles = output.find(asset => asset.fileName.endsWith('.css'))
const entry = output.find(asset => asset.type === 'chunk' && asset.isEntry)
if (!page || !styles || !entry || output.length !== 3 || entry.imports.length || entry.dynamicImports.length) {
  throw new Error('The offline build needs one page, one stylesheet and one self-contained script.')
}

const notices = await Promise.all([
  'public/materials/CREDITS.md',
  'public/fonts/Barlow-Condensed-OFL.txt',
  'public/fonts/IBM-Plex-Mono-OFL.txt',
].map(path => readFile(path, 'utf8')))

// Escape closing tags in bundled strings before embedding them in HTML.
const script = entry.code.replace(/<\/script/gi, '<\\/script')
const css = styles.source.replace(/<\/style/gi, '<\\/style')
const credits = notices.join('\n\n').replace(/<\/script/gi, '<\\/script')
const html = page.source
  // Sharing cards describe the hosted page only.
  .replace(/\s*<meta (?:name="description"|property="og:[^"]+")[^>]*>/g, '')
  .replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/, () => `<script type="module">${script}</script>`)
  .replace(/<link\b[^>]*\brel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="text/plain" id="credits">${credits}</script>\n  </body>`)
if (html.includes(entry.fileName) || html.includes(styles.fileName)) {
  throw new Error('The offline page still references external bundles.')
}

await mkdir('release', { recursive: true })
const temporary = `release/.breakwater-${process.pid}.tmp`
await writeFile(temporary, html)
await rename(temporary, 'release/Breakwater.html')
console.log('Wrote release/Breakwater.html')
