import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const outputDir = fileURLToPath(new URL('../public/models/', import.meta.url))
await mkdir(outputDir,{ recursive:true })

// Free CC0 models. Original PBR materials and textures are embedded in each GLB.
const assets = [
  {
    file:'adjustable-hospital-bed.glb',
    url:'https://cdn.mint.gg/owned-artifacts/617638f1fecda1335e7639c972810a9bf08d4d5ac912620ea3968df2312a808c',
    minBytes:500_000,
  },
  {
    file:'hospital-patient-monitor.glb',
    url:'https://cdn.mint.gg/owned-artifacts/943fefe176a1525c08b85e0147d11b6370c35f7ffaef3792b3d108ce7f1e83b2',
    minBytes:300_000,
  },
  {
    file:'hospital-privacy-screen.glb',
    url:'https://cdn.mint.gg/owned-artifacts/f71612cd1bcee08499f809e6bd68d02b6cd35bd2b4759916e939ce9ef9a7c1cd',
    minBytes:400_000,
  },
  {
    file:'hospital-bedside-cabinet.glb',
    url:'https://mint.gg/free-3d-models/download/hospital-bedside-cabinet.glb',
    minBytes:300_000,
  },
  {
    file:'hospital-waiting-room-chairs.glb',
    url:'https://cdn.mint.gg/owned-artifacts/c4a6fdccd3b5c7e33b7ce58be320256dd0f4992a1a43f93e045219ac4b0f2179',
    minBytes:500_000,
  },
  {
    file:'hospital-wheelchair.glb',
    url:'https://tevy.dev/models/wheelchair/v1/lod0.glb',
    minBytes:2_000_000,
  },
  {
    file:'medical-crash-cart.glb',
    url:'https://mint.gg/free-3d-models/download/medical-crash-cart.glb',
    minBytes:1_000_000,
  },
  {
    file:'mobility-walker-frame.glb',
    url:'https://cdn.mint.gg/owned-artifacts/eb5f92d62ac22d5d3c7ed6253522a9982666c5d8b414ad1a06d99efdffe677d4',
    minBytes:1_000_000,
  },
  {
    file:'abandoned-iv-stand.glb',
    url:'https://tevy.dev/models/abandoned-iv-stand/v1/lod0.glb',
    minBytes:60_000,
  },
  {
    file:'doctor.glb',
    url:'https://models.vinish.dev/people/doctor.glb',
    minBytes:300_000,
  },
]

async function isValidGLB(file,minBytes) {
  try {
    const info = await stat(file)
    if (info.size < minBytes) return false
    const bytes = await readFile(file)
    return bytes.subarray(0,4).toString('ascii') === 'glTF'
      && bytes.readUInt32LE(8) === bytes.length
  } catch {
    return false
  }
}

for (const asset of assets) {
  const destination = path.join(outputDir,asset.file)
  if (await isValidGLB(destination,asset.minBytes)) {
    console.log('Using cached asset:',asset.file)
    continue
  }

  console.log('Downloading:',asset.file)
  const response = await fetch(asset.url,{
    redirect:'follow',
    headers:{ 'user-agent':'EchoesOfUs-game-build/1.0' },
  })
  if (!response.ok) {
    throw new Error('Asset download failed ('+response.status+') for '+asset.file+' from '+response.url)
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  if (bytes.length < asset.minBytes || bytes.subarray(0,4).toString('ascii') !== 'glTF') {
    const contentType = response.headers.get('content-type') || 'unknown content type'
    throw new Error('Invalid GLB received for '+asset.file+' ('+bytes.length+' bytes, '+contentType+'). Source: '+response.url)
  }
  if (bytes.readUInt32LE(8) !== bytes.length) {
    throw new Error('GLB length header did not match downloaded bytes for '+asset.file)
  }
  await writeFile(destination,bytes)
  console.log('Saved',asset.file,'('+Math.round(bytes.length/1024)+' KB)')
}

console.log('All '+assets.length+' 3D models are present and passed GLB header checks.')
