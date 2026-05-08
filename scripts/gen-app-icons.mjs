#!/usr/bin/env node
// Gera os launcher icons do Android (Capacitor) a partir de public/oryon-logo.svg.
//
// Saidas:
//   - ic_launcher_foreground.png   (adaptive icon foreground, logo branca centralizada
//                                    em 66% do canvas, fundo transparente)
//   - ic_launcher.png              (legacy launcher, logo sobre fundo preto)
//   - ic_launcher_round.png        (legacy launcher round — circular mask aplicado)
//
// Densidades cobertas: mdpi, hdpi, xhdpi, xxhdpi, xxxhdpi.
// O fundo do adaptive icon e' definido em values/ic_launcher_background.xml (#000000).
//
// Uso: node scripts/gen-app-icons.mjs

import sharp from 'sharp'
import { readFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const FRONTEND = join(__dirname, '..')
const SVG_PATH = join(FRONTEND, 'public', 'oryon-logo.svg')
const RES_DIR = join(FRONTEND, 'android', 'app', 'src', 'main', 'res')

// Adaptive icon foreground = 108dp canvas, logo centralizado dentro de safe zone (66dp).
// Os PNGs gerados ja' precisam estar nessa proporcao (logo ~66% do canvas).
const FG_SIZES = {
  mdpi: 108,
  hdpi: 162,
  xhdpi: 216,
  xxhdpi: 324,
  xxxhdpi: 432,
}

// Legacy launcher (pre Android 8) — densidade-tipica.
const LEGACY_SIZES = {
  mdpi: 48,
  hdpi: 72,
  xhdpi: 96,
  xxhdpi: 144,
  xxxhdpi: 192,
}

// Logo ocupa ~52% — confortavel dentro da safe zone do adaptive icon
// (launchers podem aplicar masks circulares/squircle que cortam ate' 33%
// das bordas), e visualmente mais centralizado/compacto.
const LOGO_RATIO = 0.52

const svgBuffer = readFileSync(SVG_PATH)

// Pre-renderiza o SVG uma unica vez em alta resolucao (1024x1024) e usa esse
// PNG como fonte para todos os resizes. Evita problemas de density alto no SVG.
let _basePng = null
async function getBasePng() {
  if (_basePng) return _basePng
  _basePng = await sharp(svgBuffer)
    .resize(1024, 1024, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  return _basePng
}

async function renderLogo(targetSize) {
  const base = await getBasePng()
  return sharp(base)
    .resize(targetSize, targetSize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
}

async function generateForeground(canvasSize, outPath) {
  const logoSize = Math.floor(canvasSize * LOGO_RATIO)
  const offset = Math.floor((canvasSize - logoSize) / 2)
  const logo = await renderLogo(logoSize)

  await sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: logo, top: offset, left: offset }])
    .png()
    .toFile(outPath)
}

async function generateLegacy(canvasSize, outPath, { round = false } = {}) {
  const logoSize = Math.floor(canvasSize * LOGO_RATIO)
  const offset = Math.floor((canvasSize - logoSize) / 2)
  const logo = await renderLogo(logoSize)

  let pipeline = sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 1 },
    },
  }).composite([{ input: logo, top: offset, left: offset }])

  if (round) {
    // Mascara circular usando dest-in: mantem somente os pixels dentro do circulo.
    const r = canvasSize / 2
    const circleSvg = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasSize}" height="${canvasSize}"><circle cx="${r}" cy="${r}" r="${r}" fill="#ffffff"/></svg>`,
    )
    pipeline = sharp(await pipeline.png().toBuffer())
      .composite([{ input: circleSvg, blend: 'dest-in' }])
  }

  await pipeline.png().toFile(outPath)
}

async function main() {
  console.log('[gen-app-icons] Lendo SVG:', SVG_PATH)

  for (const [density, size] of Object.entries(FG_SIZES)) {
    const dir = join(RES_DIR, `mipmap-${density}`)
    mkdirSync(dir, { recursive: true })
    const outPath = join(dir, 'ic_launcher_foreground.png')
    await generateForeground(size, outPath)
    console.log(`  [foreground] ${density} (${size}x${size}) -> ${outPath}`)
  }

  for (const [density, size] of Object.entries(LEGACY_SIZES)) {
    const dir = join(RES_DIR, `mipmap-${density}`)
    mkdirSync(dir, { recursive: true })
    const sq = join(dir, 'ic_launcher.png')
    const rd = join(dir, 'ic_launcher_round.png')
    await generateLegacy(size, sq, { round: false })
    await generateLegacy(size, rd, { round: true })
    console.log(`  [legacy]     ${density} (${size}x${size}) -> ic_launcher{,_round}.png`)
  }

  console.log('[gen-app-icons] OK — rode `npx cap sync android` antes de buildar.')
}

main().catch((err) => {
  console.error('[gen-app-icons] FALHOU:', err)
  process.exit(1)
})
