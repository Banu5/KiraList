// Usage: node scripts/make-masks.mjs <in.webp> <out.png> <size>
import sharp from 'sharp'
const [inp, out, size = '1024'] = process.argv.slice(2)
const s = parseInt(size)
const alpha = await sharp(inp).resize(s, s, { fit: 'cover' }).grayscale().negate().linear(1.6, -60).blur(0.6).raw().toBuffer({ resolveWithObject: true })
const { data, info } = alpha
const rgba = Buffer.alloc(info.width * info.height * 4)
for (let i = 0; i < info.width * info.height; i++) { rgba[i*4]=255; rgba[i*4+1]=255; rgba[i*4+2]=255; rgba[i*4+3]=data[i*info.channels] }
await sharp(rgba, { raw: { width: info.width, height: info.height, channels: 4 } }).png({ compressionLevel: 9 }).toFile(out)
console.log('ok', out)
