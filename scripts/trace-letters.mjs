// Usage: node scripts/trace-letters.mjs <input image> <output svg>
// Trims the letter, pads it to a square and traces it into a single vector path.
import sharp from 'sharp'
import potrace from 'potrace'
import { writeFileSync } from 'node:fs'

const [input, output] = process.argv.slice(2)
const trimmed = await sharp(input).flatten({ background: '#ffffff' }).grayscale().normalise().threshold(140).trim({ threshold: 20 }).toBuffer({ resolveWithObject: true })
const { width, height } = trimmed.info
const side = Math.round(Math.max(width, height) * 1.08)
// sharp always resizes before extending, so pad first and resize in a second pass
const padded = await sharp(trimmed.data)
  .extend({ top: Math.floor((side - height) / 2), bottom: Math.ceil((side - height) / 2), left: Math.floor((side - width) / 2), right: Math.ceil((side - width) / 2), background: '#ffffff' })
  .png()
  .toBuffer()
const big = await sharp(padded).resize(1024, 1024, { kernel: 'lanczos3', fit: 'contain', background: '#ffffff' }).png().toBuffer()
potrace.trace(big, { threshold: 128, turdSize: 20, optTolerance: 0.3, color: '#000000', background: 'transparent' }, (err, svg) => {
  if (err) throw err
  writeFileSync(output, svg.replace(/<svg[^>]*>/, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">'))
  console.log('traced', output, svg.length, 'bytes')
})
