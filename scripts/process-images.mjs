// Usage: node scripts/process-images.mjs <srcDir> <outDir>
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
const [src, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const files = fs.readdirSync(src).filter(f => /\.(jpe?g|png|webp)$/i.test(f))
const meta = {}
const thumbs = []
for (const f of files) {
  const name = path.parse(f).name
  const img = sharp(path.join(src, f), { failOn: 'none' }).rotate()
  const m = await img.metadata()
  await img.clone().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(out, name + '.webp'))
  const o = await sharp(path.join(out, name + '.webp')).metadata()
  meta[name] = { w: o.width, h: o.height }
  thumbs.push({ name, buf: await sharp(path.join(src, f)).resize(200, 260, { fit: 'cover' }).toBuffer() })
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(meta, null, 2))
// contact sheet
const cols = 8, W = 200, H = 260, pad = 26
const rows = Math.ceil(thumbs.length / cols)
const comps = []
thumbs.forEach((t, i) => {
  const x = (i % cols) * W, y = Math.floor(i / cols) * (H + pad)
  comps.push({ input: t.buf, left: x, top: y })
  const svg = `<svg width="${W}" height="${pad}"><rect width="100%" height="100%" fill="#111"/><text x="4" y="18" font-size="15" fill="#fff" font-family="Arial">${t.name}</text></svg>`
  comps.push({ input: Buffer.from(svg), left: x, top: y + H })
})
await sharp({ create: { width: cols * W, height: rows * (H + pad), channels: 3, background: '#000' } }).composite(comps).jpeg({ quality: 70 }).toFile(path.join(path.dirname(out), 'contact-sheet.jpg'))
console.log(JSON.stringify(meta))
