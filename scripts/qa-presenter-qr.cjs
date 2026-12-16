// Optional browser QA dependencies: jsqr and pngjs in an isolated directory via NODE_PATH.
const fs = require('node:fs')
const {PNG} = require('pngjs')
const jsQR = require('jsqr')
const png = PNG.sync.read(Buffer.from(fs.readFileSync(0, 'utf8'), 'base64'))
const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)
if (!result) process.exit(1)
console.log(result.data)
