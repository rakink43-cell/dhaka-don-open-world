import * as THREE from 'three';
import './style.css';

const mount = document.querySelector<HTMLDivElement>('#game-canvas-wrap')!;
const speedLabel = document.querySelector<HTMLElement>('#speed')!;
const introCard = document.querySelector<HTMLElement>('#intro-card')!;
const startButton = document.querySelector<HTMLButtonElement>('#start-button')!;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9bbcc9');
scene.fog = new THREE.Fog('#9bbcc9', 90, 310);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 500);
camera.position.set(0, 6, 12);

const isMobileDevice = matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
const deviceMemoryGB = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
const cpuCores = navigator.hardwareConcurrency || 8;
// Avoid forcing ordinary PCs into the lowest visual preset when browsers hide hardware hints.
const qualityTier: 'low' | 'balanced' | 'high' = deviceMemoryGB <= 3 || cpuCores <= 4 ? 'low' : deviceMemoryGB <= 6 || cpuCores <= 6 ? 'balanced' : 'high';
const basePixelRatio = qualityTier === 'low' ? (isMobileDevice ? 0.62 : 0.68) : qualityTier === 'balanced' ? (isMobileDevice ? 0.76 : 0.86) : (isMobileDevice ? 0.9 : 1.0);
const targetFps = qualityTier === 'low' ? 30 : qualityTier === 'balanced' ? 45 : 60;
const renderer = new THREE.WebGLRenderer({ antialias: qualityTier === 'high', powerPreference: qualityTier === 'low' ? 'low-power' : 'high-performance', stencil: false, depth: true, precision: qualityTier === 'low' ? 'mediump' : 'highp' });
renderer.setPixelRatio(Math.min(devicePixelRatio, basePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = qualityTier !== 'low';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
mount.appendChild(renderer.domElement);

const skyLight = new THREE.HemisphereLight(0xe4f5ff, 0x4d4638, 2.1);
scene.add(skyLight);
const sun = new THREE.DirectionalLight(0xfff0d5, 3.2);
sun.position.set(-35, 70, 25);
sun.castShadow = qualityTier !== 'low';
sun.shadow.mapSize.set(qualityTier === 'high' ? 1024 : 512, qualityTier === 'high' ? 1024 : 512);
sun.shadow.camera.left = -105; sun.shadow.camera.right = 105;
sun.shadow.camera.top = 105; sun.shadow.camera.bottom = -105;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 190;
sun.shadow.bias = -0.00025;
scene.add(sun);

const mat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat('#8b9b78'));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

function box(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

// Compact road blockout with a subtle asphalt aggregate texture.
const asphaltCanvas = document.createElement('canvas'); asphaltCanvas.width = 256; asphaltCanvas.height = 256;
const asphaltCtx = asphaltCanvas.getContext('2d');
if (asphaltCtx) {
  asphaltCtx.fillStyle = '#41464a'; asphaltCtx.fillRect(0, 0, 256, 256);
  let asphaltSeed = 4481;
  for (let i = 0; i < 7800; i++) {
    asphaltSeed = (asphaltSeed * 16807) % 2147483647;
    const px = asphaltSeed % 256;
    asphaltSeed = (asphaltSeed * 16807) % 2147483647;
    const py = asphaltSeed % 256;
    const shade = 35 + (asphaltSeed % 70);
    asphaltCtx.fillStyle = `rgba(${shade},${shade},${shade},0.24)`;
    asphaltCtx.fillRect(px, py, 1 + (asphaltSeed % 2), 1 + (asphaltSeed % 2));
  }
}
const asphaltTexture = new THREE.CanvasTexture(asphaltCanvas);
asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping;
asphaltTexture.repeat.set(5, 32);
const asphaltMaterial = new THREE.MeshStandardMaterial({ color: '#b8b8b4', map: asphaltTexture, roughness: 0.98 });
const northRoad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.12, 220), asphaltMaterial);
northRoad.position.set(0, 0.12, 0); northRoad.receiveShadow = true; scene.add(northRoad);
const eastRoad = new THREE.Mesh(new THREE.BoxGeometry(220, 0.12, 18), asphaltMaterial.clone());
eastRoad.position.set(0, 0.12, 0); eastRoad.receiveShadow = true; scene.add(eastRoad);
// Drain grates and manhole covers add small, recognisable roadside details.
const drainMat = mat('#343b3b', 0.9);
const coverMat = mat('#626967', 0.82);
for (let i = -90; i <= 90; i += 30) {
  for (const side of [-1, 1]) {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.035, 1.25), drainMat);
    grate.position.set(side * 9.38, 0.235, i); scene.add(grate);
    for (let bar = -3; bar <= 3; bar++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.012, 0.035), coverMat);
      slot.position.set(side * 9.38, 0.258, i + bar * 0.16); scene.add(slot);
    }
  }
}
for (const [x, z] of [[-6.8, -36], [6.8, 38], [-38, 6.8], [40, -6.8]] as [number, number][]) {
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.045, 18), coverMat);
  cover.position.set(x, 0.225, z); scene.add(cover);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 18), drainMat);
  ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.26, z); scene.add(ring);
}
box(3, 0.13, 220, '#e5d9b5', 0, 0.13, 0);
box(220, 0.13, 3, '#e5d9b5', 0, 0.13, 0);

// Dashed lane markings.
for (let i = -100; i <= 100; i += 12) {
  box(0.22, 0.025, 5, '#e8e4d7', 0, 0.15, i);
  box(5, 0.025, 0.22, '#e8e4d7', i, 0.15, 0);
}

// Continuous raised footpaths along the local roads, with visible curb edges.
// Pedestrian routes stay on these strips instead of drifting into traffic lanes.
for (const side of [-1, 1]) {
  box(2.5, 0.10, 220, '#b8b6a9', side * 10.6, 0.13, 0);
  box(220, 0.10, 2.5, '#b8b6a9', 0, 0.13, side * 10.6);
  box(0.16, 0.16, 220, '#d5d0c2', side * 9.25, 0.13, 0);
  box(220, 0.16, 0.16, '#d5d0c2', 0, 0.13, side * 9.25);
}

// Zebra crossings at the four approaches to the central Dhaka junction.
for (const sign of [-1, 1]) {
  for (let stripe = -6; stripe <= 6; stripe += 2) {
    box(1.05, 0.035, 0.42, '#f0eee5', stripe, 0.17, sign * 13.6);
    box(0.42, 0.035, 1.05, '#f0eee5', sign * 13.6, 0.17, stripe);
  }
}

// Accessible curb ramps and textured landing pads at the zebra crossings.
// The gentle-looking ramp strips bridge the raised footpath and road edge.
for (const sign of [-1, 1]) {
  box(2.2, 0.035, 2.1, '#9b9d98', 0, 0.17, sign * 9.8);
  box(2.1, 0.035, 2.2, '#9b9d98', sign * 9.8, 0.17, 0);
  // Tactile-style warning tiles placed on the sidewalk side of each crossing.
  for (let tile = -1; tile <= 1; tile++) {
    box(0.42, 0.04, 0.42, '#d5b96a', tile * 0.55, 0.19, sign * 8.9);
    box(0.42, 0.04, 0.42, '#d5b96a', sign * 8.9, 0.19, tile * 0.55);
  }
}

// Low-poly Dhaka-inspired building blocks with colorful shop-level accents.
const buildingColliders: { x: number; z: number; halfW: number; halfD: number; height: number }[] = [];
function hitsBuilding(x: number, z: number, padding = 0) {
  return buildingColliders.some(o => Math.abs(x - o.x) < o.halfW + padding && Math.abs(z - o.z) < o.halfD + padding);
}
const palette = ['#c8b49b', '#d8c9ad', '#b7c1b8', '#d0b6a5', '#9faeb2', '#d8d1bf'];
// Subtle plaster grain and rain streaks give concrete walls a lived-in city finish.
const wallCanvas = document.createElement('canvas'); wallCanvas.width = 256; wallCanvas.height = 256;
const wallCtx = wallCanvas.getContext('2d');
if (wallCtx) {
  wallCtx.fillStyle = '#d8d2c4'; wallCtx.fillRect(0, 0, 256, 256);
  let wallSeed = 9127;
  for (let i = 0; i < 3600; i++) {
    wallSeed = (wallSeed * 16807) % 2147483647;
    const px = wallSeed % 256;
    wallSeed = (wallSeed * 16807) % 2147483647;
    const py = wallSeed % 256;
    const alpha = 0.035 + (wallSeed % 40) / 1000;
    wallCtx.fillStyle = wallSeed % 3 ? `rgba(70,65,55,${alpha})` : `rgba(255,255,245,${alpha})`;
    wallCtx.fillRect(px, py, 1 + (wallSeed % 2), 2 + (wallSeed % 7));
  }
  for (let x = 24; x < 256; x += 61) {
    wallCtx.fillStyle = 'rgba(80,75,65,0.045)';
    wallCtx.fillRect(x, 0, 2, 256);
  }
}
const wallTexture = new THREE.CanvasTexture(wallCanvas);
wallTexture.colorSpace = THREE.SRGBColorSpace;
wallTexture.wrapS = wallTexture.wrapT = THREE.RepeatWrapping;
wallTexture.repeat.set(2, 3);
let seed = 17;
const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
for (let x = -78; x <= 78; x += 26) {
  for (let z = -78; z <= 78; z += 26) {
    if (Math.abs(x) < 18 || Math.abs(z) < 18) continue;
    const w = 13 + random() * 7;
    const d = 13 + random() * 7;
    const h = 8 + random() * 28;
    // Keep collision bounds close to visible walls; the previous extra 1.2m created invisible barriers.
    buildingColliders.push({ x, z, halfW: w / 2 + 0.15, halfD: d / 2 + 0.15, height: h });
    const wall = box(w, h, d, palette[Math.floor(random() * palette.length)], x, 0.14, z);
    const wallMaterial = wall.material as THREE.MeshStandardMaterial;
    wallMaterial.map = wallTexture;
    wallMaterial.roughness = 0.96;
    wallMaterial.needsUpdate = true;

    // Recessed-looking window bays, concrete ledges and narrow balcony rails.
    const windowMat = new THREE.MeshStandardMaterial({ color: '#526d72', roughness: 0.32, metalness: 0.12 });
    const frameMat = mat('#c8c3b6', 0.92);
    const railMat = mat('#454b4a', 0.72);
    const floors = Math.max(1, Math.floor((h - 2.8) / 3.15));
    const frontZ = z + d / 2 + 0.08;
    for (let floor = 0; floor < floors; floor++) {
      const y = 2.5 + floor * 3.05;
      for (let col = -1; col <= 1; col++) {
        const wx = x + col * Math.min(2.65, w * 0.27);
        const window = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.42, 0.12), windowMat);
        window.position.set(wx, y, frontZ); window.castShadow = true; scene.add(window);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.13, 0.34), frameMat);
        sill.position.set(wx, y - 0.78, frontZ + 0.12); scene.add(sill);
        if (col !== 0 && floor % 2 === 0 && random() > 0.35) {
          const balcony = new THREE.Group();
          const slab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.82), frameMat);
          slab.position.set(0, 0, 0.28); balcony.add(slab);
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.07), railMat);
          topRail.position.set(0, 0.72, 0.62); balcony.add(topRail);
          for (let bar = -4; bar <= 4; bar++) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.045), railMat);
            post.position.set(bar * 0.21, 0.36, 0.62); balcony.add(post);
          }
          balcony.position.set(wx, y - 0.72, frontZ + 0.12);
          scene.add(balcony);
        }
      }
    }
    // A few wall-mounted AC units and rooftop water tanks, common on Dhaka buildings.
    if (random() > 0.32) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.48, 0.48), mat('#e5e1d7', 0.72));
      ac.position.set(x - w * 0.28, Math.min(h - 1.2, 5.2), frontZ + 0.3); scene.add(ac);
      const grille = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), mat('#747c7b', 0.8));
      grille.position.set(x - w * 0.28, Math.min(h - 1.2, 5.2), frontZ + 0.55); scene.add(grille);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.55, 12), mat('#456b78', 0.75));
    tank.position.set(x + w * 0.22, h + 1.0, z - d * 0.18); tank.castShadow = true; scene.add(tank);
    const tankTop = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 12), mat('#344f5a', 0.72));
    tankTop.position.set(tank.position.x, h + 1.82, tank.position.z); scene.add(tankTop);
    if (random() > 0.5) {
      const dish = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#aeb5b1', 0.48));
      dish.scale.y = 0.34; dish.position.set(x - w * 0.28, h + 0.7, z + d * 0.22); scene.add(dish);
    }
    if (random() > 0.45) box(w * 0.35, 2.1, d * 0.3, '#8c9695', x - 1, h + 0.14, z);
    if (Math.abs(z) < 44) box(w * 0.72, 1.2, 0.35, '#2d6b70', x, 1.2, z + Math.sign(z) * d * 0.52);
  }
}


// Dhaka street frontage: weathered shopfronts, Bengali signboards and balconies.
const shopNames = [
  { title: 'মুদি দোকান', sub: 'চাল • ডাল • তেল', color: '#176b50' },
  { title: 'চায়ের দোকান', sub: 'গরম চা • বিস্কুট', color: '#8a4b25' },
  { title: 'টং ঘর', sub: 'চা • পরোটা • ডিম', color: '#a33d2f' },
  { title: 'মা ফ্যাশন সেলুন', sub: 'চুল কাটিং • শেভ', color: '#245d83' },
  { title: 'ফার্মেসি', sub: 'ঔষধ ও সেবা', color: '#23734d' },
  { title: 'মোবাইল সার্ভিসিং', sub: 'রিচার্জ • এক্সেসরিজ', color: '#6d4a91' },
  { title: 'হোটেল নূর', sub: 'ভাত • মাছ • ভর্তা', color: '#9a612c' },
  { title: 'কাপড় ঘর', sub: 'থ্রি-পিস • শাড়ি', color: '#8b3e5a' }
];
function makeShopSign(title: string, subtitle: string, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 768; canvas.height = 240;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#202522'; ctx.fillRect(0, 0, 768, 240);
    ctx.fillStyle = color; ctx.fillRect(10, 10, 748, 220);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(10, 172, 748, 58);
    ctx.strokeStyle = '#e6c77c'; ctx.lineWidth = 7; ctx.strokeRect(14, 14, 740, 212);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff4d9'; ctx.font = 'bold 76px sans-serif'; ctx.fillText(title, 384, 91);
    ctx.fillStyle = '#ffe4a0'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(subtitle, 384, 193);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
}
function addShopFront(x: number, z: number, w: number, d: number, h: number, index: number) {
  const alongZ = Math.abs(z) < Math.abs(x);
  const face = new THREE.Group();
  const signData = shopNames[index % shopNames.length];
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.78, 7.2), 1.65), makeShopSign(signData.title, signData.sub, signData.color));
  sign.position.set(0, 2.65, 0.06);
  face.add(sign);
  const shutter = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.72, 6.6), 1.95, 0.12), mat('#77766e', 0.82));
  shutter.position.set(0, 1.02, 0);
  face.add(shutter);
  for (let win = -1; win <= 1; win++) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.25, 0.12), mat('#d7d0bd', 0.75));
    frame.position.set(win * 1.35, Math.min(h - 2.4, 5.2), 0);
    face.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.05, 0.035), new THREE.MeshStandardMaterial({ color: '#6f9295', roughness: 0.28, metalness: 0.18 }));
    glass.position.set(win * 1.35, Math.min(h - 2.4, 5.2), 0.075);
    face.add(glass);
  }
  const awningWidth = Math.min(w * 0.82, 7.6);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(awningWidth, 0.18, 1.05), mat(index % 2 ? '#b94e3d' : '#3d7774', 0.72));
  awning.position.set(0, 3.55, 0.55);
  face.add(awning);
  // Striped fabric valance, a warm shop light and visible counter goods.
  for (let stripe = -4; stripe <= 4; stripe++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(awningWidth / 9 * 0.78, 0.2, 0.07), mat(stripe % 2 === 0 ? '#ead9b8' : (index % 2 ? '#9d342d' : '#285d59'), 0.88));
    strip.position.set(stripe * awningWidth / 9, 3.38, 1.05);
    face.add(strip);
  }
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(awningWidth * 0.92, 0.14, 0.12), mat('#292d2c', 0.72));
  fascia.position.set(0, 2.02, 0.12); face.add(fascia);
  // Emissive shop fascia gives a warm-lit appearance without adding one GPU light per shop.
  const warmShopGlow = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.52, 4.2), 0.055, 0.035), new THREE.MeshBasicMaterial({ color: '#ffc879' }));
  warmShopGlow.position.set(0, 3.0, 0.45); face.add(warmShopGlow);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.62, 5.2), 0.72, 0.55), mat('#75553a', 0.82));
  counter.position.set(0, 0.72, -0.22); face.add(counter);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(Math.min(w * 0.58, 4.8), 0.12, 0.42), mat('#6a5945', 0.85));
  shelf.position.set(0, 1.72, -0.32); face.add(shelf);
  for (let item = -3; item <= 3; item++) {
    const productColor = ['#d5a342', '#b54e3e', '#4c8a68', '#d7d0b9'][(item + 7) % 4];
    const goods = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.34 + (Math.abs(item) % 2) * 0.12, 8), mat(productColor, 0.58));
    goods.position.set(item * 0.48, 1.98, -0.24); face.add(goods);
  }
  // Small Bengali category plaque on the side of the shop fascia.
  const categoryCanvas = document.createElement('canvas'); categoryCanvas.width = 320; categoryCanvas.height = 96;
  const categoryCtx = categoryCanvas.getContext('2d');
  if (categoryCtx) {
    categoryCtx.fillStyle = '#f2e5c7'; categoryCtx.fillRect(0, 0, 320, 96);
    categoryCtx.fillStyle = '#292b29'; categoryCtx.font = 'bold 48px sans-serif';
    categoryCtx.textAlign = 'center'; categoryCtx.textBaseline = 'middle';
    categoryCtx.fillText(index % 4 === 0 ? 'খুচরা বিক্রয়' : index % 4 === 1 ? 'খোলা আছে' : index % 4 === 2 ? 'সেবা পাওয়া যায়' : 'স্বাগতম', 160, 50);
  }
  const categoryTexture = new THREE.CanvasTexture(categoryCanvas);
  categoryTexture.colorSpace = THREE.SRGBColorSpace;
  const categorySign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(awningWidth * 0.72, 5.8), 0.42), new THREE.MeshBasicMaterial({ map: categoryTexture }));
  categorySign.position.set(0, 2.14, 0.14); face.add(categorySign);

  // Street-facing shop props vary by business instead of repeating one generic frontage.
  const isTea = signData.title.includes('চায়ের') || signData.title.includes('টং');
  const isGrocery = signData.title.includes('মুদি');
  const isSalon = signData.title.includes('সেলুন');
  const isPharmacy = signData.title.includes('ফার্মেসি');
  const isHotel = signData.title.includes('হোটেল');
  const isClothing = signData.title.includes('কাপড়');
  if (isTea || isHotel) {
    // Low tea-stall bench and three metal stools.
    const bench = new THREE.Mesh(new THREE.BoxGeometry(Math.min(awningWidth * 0.66, 3.8), 0.16, 0.42), mat('#765239', 0.88));
    bench.position.set(0, 0.48, 1.34); face.add(bench);
    for (const stoolX of [-1.35, 0, 1.35]) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.09, 10), mat('#9a9b94', 0.62));
      seat.position.set(stoolX, 0.48, 1.88); face.add(seat);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.46, 7), mat('#454b49', 0.78));
      leg.position.set(stoolX, 0.24, 1.88); face.add(leg);
    }
    if (isTea) {
      const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat('#a9aaa4', 0.32));
      kettle.scale.set(1, 0.82, 1); kettle.position.set(-0.72, 1.2, 0.28); face.add(kettle);
      const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.045, 10), mat('#777e7b', 0.35));
      kettleLid.position.set(-0.72, 1.38, 0.28); face.add(kettleLid);
      for (let cup = 0; cup < 4; cup++) {
        const glassCup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.14, 8), new THREE.MeshStandardMaterial({ color: '#d9d0b9', roughness: 0.22, metalness: 0.12, transparent: true, opacity: 0.78 }));
        glassCup.position.set(0.25 + cup * 0.19, 1.12, 0.25); face.add(glassCup);
      }
    }
  }
  if (isGrocery || isHotel || isClothing) {
    for (let crate = 0; crate < 3; crate++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.42), mat(crate === 1 ? '#9c7048' : '#b28a59', 0.96));
      box.position.set(-awningWidth * 0.34 + crate * 0.52, 0.36, 1.08 + (crate === 2 ? 0.12 : 0));
      face.add(box);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.045, 0.44), mat('#755638', 0.9));
      rim.position.set(box.position.x, 0.56, box.position.z); face.add(rim);
    }
  }
  if (isSalon) {
    // Classic red-white-blue barber pole beside the shutter.
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.82, 12), mat('#eee8d9', 0.38));
    pole.position.set(awningWidth * 0.39, 1.72, 0.2); face.add(pole);
    for (let band = 0; band < 4; band++) {
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.035, 5, 14), mat(band % 2 ? '#285e9a' : '#b63c35', 0.48));
      stripe.rotation.x = Math.PI / 2; stripe.position.set(awningWidth * 0.39, 1.43 + band * 0.19, 0.2); face.add(stripe);
    }
  }
  if (isPharmacy) {
    const crossMat = new THREE.MeshBasicMaterial({ color: '#e5f4e8' });
    const crossBack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.1), new THREE.MeshBasicMaterial({ color: '#23734d' }));
    crossBack.position.set(awningWidth * 0.4, 2.8, 0.16); face.add(crossBack);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.12), crossMat);
    crossV.position.set(crossBack.position.x, 2.8, 0.23); face.add(crossV);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.12), crossMat);
    crossH.position.set(crossBack.position.x, 2.8, 0.23); face.add(crossH);
  }
  if (isClothing) {
    // A simple outdoor clothes rail adds colour and depth to the storefront.
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 7), mat('#8a8d88', 0.48));
    rail.rotation.z = Math.PI / 2; rail.position.set(0, 1.78, 1.05); face.add(rail);
    for (let garment = 0; garment < 4; garment++) {
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.58, 0.055), mat(['#8e3e59', '#315e83', '#c18a3c', '#47745c'][garment], 0.92));
      cloth.position.set(-0.55 + garment * 0.37, 1.43, 1.06); face.add(cloth);
      const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 4, 10, Math.PI), mat('#b9bcb7', 0.45));
      hanger.position.set(-0.55 + garment * 0.37, 1.78, 1.06); face.add(hanger);
    }
  }
  face.position.set(x, 0.14, z);
  if (alongZ) {
    face.position.z += Math.sign(z) * (d / 2 + 0.16);
    face.rotation.y = z > 0 ? Math.PI : 0;
  } else {
    face.position.x += Math.sign(x) * (w / 2 + 0.16);
    face.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
  }
  face.traverse(o => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(face);
}
let shopIndex = 0;
for (const building of buildingColliders) {
  addShopFront(building.x, building.z, building.halfW * 2 - 0.3, building.halfD * 2 - 0.3, building.height, shopIndex++);
}

// Concrete utility poles and bundled overhead cables, a familiar Dhaka streetscape.
const utilityPoleMat = mat('#77766e', 0.88);
const cableMat = new THREE.MeshStandardMaterial({ color: '#171b1c', roughness: 0.92 });
const utilityPolePoints: THREE.Vector3[] = [];
for (let i = -88; i <= 88; i += 22) {
  for (const side of [-1, 1]) {
    for (const alongZ of [true, false]) {
      const x = alongZ ? side * 13.35 : i;
      const z = alongZ ? i : side * 13.35;
      const pole = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 8.4, 8), utilityPoleMat);
      shaft.position.y = 4.2; shaft.castShadow = true; pole.add(shaft);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.18), utilityPoleMat);
      cross.position.set(0, 7.25, 0); pole.add(cross);
      for (let pin = -1; pin <= 1; pin++) {
        const insulator = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 7), mat('#c6c0aa', 0.55));
        insulator.position.set(pin * 0.62, 7.48, 0); pole.add(insulator);
      }
      pole.position.set(x, 0.12, z); scene.add(pole);
      utilityPolePoints.push(new THREE.Vector3(x, 7.6, z));
    }
  }
}
for (const side of [-1, 1]) {
  for (const offset of [-0.62, 0, 0.62]) {
    const points: THREE.Vector3[] = [];
    for (let i = -88; i <= 88; i += 22) points.push(new THREE.Vector3(side * 13.35 + offset, 7.55 - (Math.abs(i) % 44 === 0 ? 0.18 : 0), i));
    const curve = new THREE.CatmullRomCurve3(points);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 100, 0.027, 5, false), cableMat));
    const crossPoints: THREE.Vector3[] = [];
    for (let i = -88; i <= 88; i += 22) crossPoints.push(new THREE.Vector3(i, 7.5 - (Math.abs(i) % 44 === 0 ? 0.16 : 0), side * 13.35 + offset));
    const crossCurve = new THREE.CatmullRomCurve3(crossPoints);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(crossCurve, 100, 0.027, 5, false), cableMat));
  }
}

// Small, scattered roadside litter: paper, cartons and tied waste bags near drains.
const litterMat = [mat('#d5cbb5', 0.98), mat('#a88a62', 0.98), mat('#53635c', 0.96), mat('#e0d8c7', 0.98)];
for (let i = 0; i < 34; i++) {
  const axis = i % 2 === 0;
  const t = -94 + ((i * 37) % 188);
  const side = i % 4 < 2 ? -1 : 1;
  const x = axis ? side * (9.1 + (i % 3) * 0.42) : t;
  const z = axis ? t : side * (9.1 + (i % 3) * 0.42);
  const debris = new THREE.Group();
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.045, 7, 6), litterMat[i % litterMat.length]);
  bag.scale.set(1.15, 0.7, 0.9); bag.position.y = 0.22; debris.add(bag);
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.24), litterMat[(i + 1) % litterMat.length]);
  paper.position.set(0.38, 0.08, 0.16); paper.rotation.y = i * 0.7; debris.add(paper);
  if (i % 3 === 0) {
    const carton = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.3), mat('#a77a4c', 0.98));
    carton.position.set(-0.28, 0.14, -0.18); debris.add(carton);
  }
  debris.position.set(x, 0.16, z); debris.rotation.y = i * 0.91; scene.add(debris);
}

// Roadside trees as simple instanced geometry.
const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
const crownGeo = new THREE.IcosahedronGeometry(2.2, 1);
const trunkMat = mat('#6d4c35');
const crownMat = mat('#47734d');
for (let i = -90; i <= 90; i += 18) {
  for (const side of [-1, 1]) {
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(side * 14, 1.7, i);
    trunk.castShadow = true;
    scene.add(trunk);
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.set(side * 14, 4.4, i);
    crown.scale.set(1, 1.15, 1);
    crown.castShadow = true;
    scene.add(crown);
  }
}

// Dense warm street lighting on both sides of both main roads.
// Every lamp is visible; alternating lamps carry real point lights to keep
// the mobile renderer performant while maintaining overlapping pools of light.
const streetLampLights: THREE.PointLight[] = [];
const streetLampBulbs: THREE.Mesh[] = [];
const lampPostMaterial = mat('#333a3b', 0.62);
const lampGlowMaterial = new THREE.MeshStandardMaterial({
  color: '#fff0c2', emissive: '#ffc66b', emissiveIntensity: 0, roughness: 0.28
});
const lampPositions: { x: number; z: number; side: number; alongZ: boolean }[] = [];
for (let i = -90; i <= 90; i += 18) {
  for (const side of [-1, 1]) {
    lampPositions.push({ x: side * 12.4, z: i, side, alongZ: true });
    lampPositions.push({ x: i, z: side * 12.4, side, alongZ: false });
  }
}
lampPositions.forEach((position, index) => {
  const { x, z, side, alongZ } = position;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 6.2, 7), lampPostMaterial);
  pole.position.set(x, 3.1, z);
  pole.castShadow = true;
  scene.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.1), lampPostMaterial);
  arm.position.set(x + (alongZ ? -side * 0.52 : 0), 6.05, z + (alongZ ? 0 : -side * 0.52));
  scene.add(arm);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampGlowMaterial.clone());
  bulb.position.set(x + (alongZ ? -side * 1.02 : 0), 5.98, z + (alongZ ? 0 : -side * 1.02));
  scene.add(bulb);
  streetLampBulbs.push(bulb);
  // One real light for every second lamp; the visible fixtures remain dense.
  if (index % 22 === 0) {
    const glow = new THREE.PointLight(0xffd08a, 0, 27, 1.65);
    glow.position.copy(bulb.position);
    glow.castShadow = false;
    scene.add(glow);
    streetLampLights.push(glow);
  }
});

// A visible moon is parented to the camera so it remains in the sky while
// the player explores the whole map. A soft halo reinforces the moonlit look.
const moonGroup = new THREE.Group();
const moonDisc = new THREE.Mesh(
  new THREE.SphereGeometry(4.8, 24, 18),
  new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false })
);
moonDisc.position.set(-42, 34, -118);
moonGroup.add(moonDisc);
const moonHalo = new THREE.Mesh(
  new THREE.SphereGeometry(7.4, 20, 14),
  new THREE.MeshBasicMaterial({ color: '#c7d9ff', transparent: true, opacity: 0.13, depthWrite: false, fog: false })
);
moonHalo.position.copy(moonDisc.position);
moonGroup.add(moonHalo);
camera.add(moonGroup);
scene.add(camera);
const moonLight = new THREE.DirectionalLight(0xc8d9ff, 0.72);
moonLight.position.set(-35, 65, -25);
moonLight.castShadow = false;
scene.add(moonLight);

const car = new THREE.Group();
const carBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.2), mat('#b94135', 0.45));
carBody.position.y = 0.85;
carBody.castShadow = true;
car.add(carBody);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.72, 1.9), mat('#263b46', 0.35));
cabin.position.set(0, 1.48, -0.15);
cabin.castShadow = true;
car.add(cabin);
const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
const wheelMat = mat('#17191a', 0.8);
for (const x of [-1.08, 1.08]) for (const z of [-1.35, 1.35]) {
  const wheel = new THREE.Mesh(wheelGeo, wheelMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(x, 0.48, z);
  car.add(wheel);
}
// Add real-car cues to the player vehicle: glass reflections, grille, lamps and trim.
const playerCarMetal = mat('#252a2b', 0.48);
const playerLamp = new THREE.MeshStandardMaterial({ color: '#fff0c2', emissive: '#ffe0a0', emissiveIntensity: 0.8, roughness: 0.25 });
for (const side of [-1, 1]) {
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.2, 0.08), playerLamp);
  head.position.set(side * 0.68, 0.9, 2.12); car.add(head);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), new THREE.MeshStandardMaterial({ color: '#a62d28', emissive: '#68110f', emissiveIntensity: 0.4 }));
  tail.position.set(side * 0.72, 0.88, -2.12); car.add(tail);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.3), playerCarMetal);
  mirror.position.set(side * 0.93, 1.42, 0.55); car.add(mirror);
}
const grille = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.08), playerCarMetal);
grille.position.set(0, 0.72, 2.13); car.add(grille);
const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.14), playerCarMetal);
frontBumper.position.set(0, 0.48, 2.13); car.add(frontBumper);
const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.14), playerCarMetal);
rearBumper.position.set(0, 0.48, -2.13); car.add(rearBumper);
for (const x of [-1.08, 1.08]) for (const z of [-1.35, 1.35]) {
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), mat('#9ba4a4', 0.42));
  hub.rotation.z = Math.PI / 2; hub.position.set(x * 1.015, 0.48, z); car.add(hub);
}

car.position.set(0, 0.1, 5);
scene.add(car);

// Warm low-beam headlights for night driving. The beams point along the car's
// local +Z forward axis and stay attached while steering.
let headlightsOn = false;
let headlightsManualOverride: boolean | null = null;
const headlightSpots: THREE.SpotLight[] = [];
for (const side of [-1, 1]) {
  const lamp = new THREE.SpotLight(0xffe6ad, 0, 42, 0.34, 0.55, 1.4);
  lamp.position.set(side * 0.67, 0.82, 2.02);
  const target = new THREE.Object3D();
  target.position.set(side * 0.8, 0.1, 28);
  car.add(lamp, target);
  lamp.target = target;
  headlightSpots.push(lamp);
}
const lightsButton = document.querySelector<HTMLButtonElement>('[data-action="lights"]');
const updateHeadlights = () => {
  headlightsManualOverride = !(headlightsManualOverride ?? headlightsOn);
  headlightsOn = headlightsManualOverride;
  if (lightsButton) {
    lightsButton.textContent = headlightsOn ? 'LIGHTS ON' : 'LIGHTS OFF';
    lightsButton.setAttribute('aria-pressed', String(headlightsOn));
  }
};
lightsButton?.addEventListener('click', (event) => { event.preventDefault(); updateHeadlights(); });

// Procedural Bangladeshi traffic: CNG, cycle-rickshaw, local bus and microbus.
// Each vehicle has a simple physical footprint used by the player collision check.
type TrafficKind = 'cng' | 'rickshaw' | 'bus' | 'microbus';
type TrafficActor = { mesh: THREE.Group; x: number; z: number; yaw: number; speed: number; radius: number; kind: TrafficKind };
const traffic: TrafficActor[] = [];
const trafficMaterials = {
  black: mat('#171b1c', 0.75), glass: mat('#18343c', 0.3), metal: mat('#a7b0b1', 0.45),
  red: mat('#c53e32', 0.45), green: mat('#26815d', 0.45), yellow: mat('#e3b84e', 0.5),
  blue: mat('#3479a5', 0.45), cream: mat('#e4d8bd', 0.55), trim: mat('#f2d56b', 0.5)
};
 // Fine, weathered paint grain keeps vehicle panels from looking like flat plastic.
const paintCanvas = document.createElement('canvas'); paintCanvas.width = 256; paintCanvas.height = 256;
const paintCtx = paintCanvas.getContext('2d');
if (paintCtx) {
  paintCtx.fillStyle = '#dedbd2'; paintCtx.fillRect(0, 0, 256, 256);
  let paintSeed = 71;
  for (let i = 0; i < 5200; i++) {
    paintSeed = (paintSeed * 16807) % 2147483647;
    const px = paintSeed % 256;
    paintSeed = (paintSeed * 16807) % 2147483647;
    const py = paintSeed % 256;
    const shade = 115 + (paintSeed % 120);
    paintCtx.fillStyle = `rgba(${shade},${shade},${shade},0.16)`;
    paintCtx.fillRect(px, py, 1 + (paintSeed % 2), 1 + (paintSeed % 3));
  }
  paintCtx.fillStyle = 'rgba(70,65,55,0.08)';
  for (let y = 0; y < 256; y += 32) paintCtx.fillRect(0, y, 256, 1);
}
const weatheredPaintMap = new THREE.CanvasTexture(paintCanvas);
weatheredPaintMap.colorSpace = THREE.SRGBColorSpace;
weatheredPaintMap.wrapS = weatheredPaintMap.wrapT = THREE.RepeatWrapping;
weatheredPaintMap.repeat.set(1.5, 1.5);
for (const material of [trafficMaterials.red, trafficMaterials.green, trafficMaterials.yellow, trafficMaterials.blue, trafficMaterials.cream]) {
  material.map = weatheredPaintMap;
  material.roughness = 0.68;
  material.metalness = 0.12;
  material.needsUpdate = true;
}
carBody.material = trafficMaterials.red;
function part(parent: THREE.Group, w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function trafficWheel(parent: THREE.Group, x: number, z: number, radius = 0.35) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.18, 10), trafficMaterials.black);
  m.rotation.z = Math.PI / 2; m.position.set(x, radius, z); m.castShadow = true; parent.add(m);
}
function makeTraffic(kind: TrafficKind, x: number, z: number, yaw: number, speed: number) {
  const g = new THREE.Group();
  if (kind === 'cng') {
    part(g, 1.45, 0.85, 2.0, trafficMaterials.green, 0, 0.85, 0);
    part(g, 1.3, 0.62, 1.05, trafficMaterials.green, 0, 1.55, -0.15);
    part(g, 1.18, 0.48, 0.08, trafficMaterials.glass, 0, 1.58, 0.39);
    part(g, 1.2, 0.13, 0.12, trafficMaterials.yellow, 0, 1.15, 1.02);
    part(g, 0.08, 0.8, 0.08, trafficMaterials.metal, -0.72, 1.35, 0.4);
    part(g, 0.08, 0.8, 0.08, trafficMaterials.metal, 0.72, 1.35, 0.4);
    for (const wx of [-0.78, 0.78]) for (const wz of [-0.65, 0.65]) trafficWheel(g, wx, wz, 0.28);
    // CNG canopy roof and small side mirrors.
    part(g, 1.52, 0.12, 1.2, trafficMaterials.yellow, 0, 2.0, -0.12);
    part(g, 0.22, 0.07, 0.12, trafficMaterials.black, -0.85, 1.62, 0.48);
    part(g, 0.22, 0.07, 0.12, trafficMaterials.black, 0.85, 1.62, 0.48);
  } else if (kind === 'rickshaw') {
    part(g, 0.72, 0.25, 1.7, trafficMaterials.red, 0, 1.0, -0.15);
    part(g, 0.95, 0.14, 1.05, trafficMaterials.yellow, 0, 1.55, -0.35);
    part(g, 0.82, 0.42, 0.12, trafficMaterials.red, 0, 1.28, -0.72);
    part(g, 0.08, 0.55, 0.08, trafficMaterials.metal, -0.42, 1.25, 0.45);
    part(g, 0.08, 0.55, 0.08, trafficMaterials.metal, 0.42, 1.25, 0.45);
    trafficWheel(g, 0, 0.62, 0.32);
    trafficWheel(g, -0.48, -0.68, 0.28); trafficWheel(g, 0.48, -0.68, 0.28);
    part(g, 0.9, 0.1, 0.45, trafficMaterials.green, 0, 1.78, -0.35);
    // Decorative canopy stripes.
    for (let i = -2; i <= 2; i++) part(g, 0.12, 0.03, 0.88, trafficMaterials.trim, i * 0.17, 1.85, -0.35);
  } else if (kind === 'bus') {
    part(g, 2.45, 1.75, 6.3, trafficMaterials.blue, 0, 1.25, 0);
    part(g, 2.25, 0.75, 5.8, trafficMaterials.cream, 0, 2.0, 0);
    part(g, 2.3, 0.16, 6.0, trafficMaterials.red, 0, 1.62, 0);
    for (let zWin = -2.35; zWin <= 2.4; zWin += 0.95) {
      part(g, 0.05, 0.52, 0.72, trafficMaterials.glass, -1.16, 2.35, zWin);
      part(g, 0.05, 0.52, 0.72, trafficMaterials.glass, 1.16, 2.35, zWin);
    }
    part(g, 1.6, 0.28, 0.08, trafficMaterials.yellow, 0, 2.92, 3.12);
    // Local destination board: simple high-contrast DHAKA • LOCAL label.
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) { ctx.fillStyle = '#14232a'; ctx.fillRect(0, 0, 512, 96); ctx.fillStyle = '#f4d66e'; ctx.font = 'bold 54px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ঢাকা • লোকাল', 256, 67); }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.27), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas) }));
    sign.position.set(0, 2.92, 3.17); g.add(sign);
    // Destination board lettering and roof luggage rails used by local buses.
    const routeCanvas = document.createElement('canvas'); routeCanvas.width = 384; routeCanvas.height = 96;
    const routeCtx = routeCanvas.getContext('2d');
    if (routeCtx) {
      routeCtx.fillStyle = '#f3d66c'; routeCtx.fillRect(0, 0, 384, 96);
      routeCtx.fillStyle = '#18272b'; routeCtx.font = 'bold 48px sans-serif'; routeCtx.textAlign = 'center';
      routeCtx.fillText('মিরপুর • গুলিস্তান', 192, 65);
    }
    const routeTexture = new THREE.CanvasTexture(routeCanvas); routeTexture.colorSpace = THREE.SRGBColorSpace;
    const routeBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.38), new THREE.MeshBasicMaterial({ map: routeTexture }));
    routeBoard.position.set(0, 2.91, 3.19); g.add(routeBoard);
    for (const railX of [-0.82, 0.82]) {
      part(g, 0.07, 0.14, 4.9, trafficMaterials.metal, railX, 3.18, 0);
    }
    for (let railZ = -2.25; railZ <= 2.26; railZ += 4.5) part(g, 1.7, 0.14, 0.07, trafficMaterials.metal, 0, 3.18, railZ);
    for (const wx of [-1.22, 1.22]) for (const wz of [-2.15, 2.15]) trafficWheel(g, wx, wz, 0.48);
  } else {
    part(g, 1.95, 0.85, 4.25, trafficMaterials.cream, 0, 0.95, 0);
    part(g, 1.62, 0.78, 2.05, trafficMaterials.blue, 0, 1.72, -0.25);
    part(g, 1.48, 0.58, 0.08, trafficMaterials.glass, 0, 1.78, 0.82);
    part(g, 1.5, 0.12, 0.12, trafficMaterials.red, 0, 1.18, 2.12);
    // Sliding-door seam and side windows.
    part(g, 0.04, 0.72, 1.25, trafficMaterials.metal, 0.82, 1.5, -0.35);
    for (const side of [-1, 1]) {
      part(g, 0.05, 0.48, 0.72, trafficMaterials.glass, side * 0.83, 1.88, -0.65);
      part(g, 0.05, 0.48, 0.72, trafficMaterials.glass, side * 0.83, 1.88, 0.18);
      trafficWheel(g, side * 0.98, -1.35, 0.38); trafficWheel(g, side * 0.98, 1.35, 0.38);
      part(g, 0.2, 0.08, 0.12, trafficMaterials.black, side * 1.05, 1.8, 0.92);
    }
    // Rear roof carrier and sliding side-door handle.
    part(g, 1.15, 0.08, 0.08, trafficMaterials.metal, 0, 2.18, -1.0);
    part(g, 0.08, 0.32, 0.08, trafficMaterials.metal, -0.5, 2.02, -1.0);
    part(g, 0.08, 0.32, 0.08, trafficMaterials.metal, 0.5, 2.02, -1.0);
    part(g, 0.22, 0.045, 0.06, trafficMaterials.metal, 0.86, 1.38, -0.3);
  }
  // Vehicle finish details: bumpers, lamps, mirrors, registration plates and wheel hubs.
  const frontLampMat = new THREE.MeshStandardMaterial({ color: '#fff1c4', emissive: '#f4d99a', emissiveIntensity: 0.65, roughness: 0.3 });
  const rearLampMat = new THREE.MeshStandardMaterial({ color: '#a92d27', emissive: '#7d1714', emissiveIntensity: 0.35, roughness: 0.35 });
  const width = kind === 'bus' ? 2.45 : kind === 'rickshaw' ? 1.0 : kind === 'cng' ? 1.45 : 1.95;
  const length = kind === 'bus' ? 6.3 : kind === 'rickshaw' ? 1.7 : kind === 'cng' ? 2.0 : 4.25;
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.07), frontLampMat);
    head.position.set(side * width * 0.36, kind === 'rickshaw' ? 1.18 : 1.08, length * 0.5 + 0.045); g.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.07), rearLampMat);
    tail.position.set(side * width * 0.38, 1.0, -length * 0.5 - 0.045); g.add(tail);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.24), trafficMaterials.black);
    mirror.position.set(side * (width * 0.53), 1.85, length * 0.24); g.add(mirror);
  }
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.16, 0.14), trafficMaterials.metal);
  bumper.position.set(0, 0.48, length * 0.5 + 0.08); g.add(bumper);
  const plateCanvas = document.createElement('canvas'); plateCanvas.width = 256; plateCanvas.height = 80;
  const plateCtx = plateCanvas.getContext('2d');
  if (plateCtx) {
    plateCtx.fillStyle = '#f1eee2'; plateCtx.fillRect(0, 0, 256, 80);
    plateCtx.fillStyle = '#17252b'; plateCtx.font = 'bold 38px sans-serif'; plateCtx.textAlign = 'center';
    plateCtx.fillText(kind === 'bus' ? 'ঢাকা মেট্রো' : kind === 'cng' ? 'ঢাকা' : 'বাংলাদেশ', 128, 52);
  }
  const plateTexture = new THREE.CanvasTexture(plateCanvas); plateTexture.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width * 0.62, 1.55), 0.34), new THREE.MeshBasicMaterial({ map: plateTexture }));
  plate.position.set(0, 0.82, length * 0.5 + 0.13); g.add(plate);
  // Hub caps make the low-poly tyres read as rubber wheels rather than toy cylinders.
  g.traverse(object => {
    if (object instanceof THREE.Mesh && object.geometry instanceof THREE.CylinderGeometry) {
      object.geometry.computeVertexNormals();
    }
  });
  g.position.set(x, 0.1, z); g.rotation.y = yaw; scene.add(g);
  const radius = kind === 'bus' ? 3.5 : kind === 'microbus' ? 2.4 : kind === 'cng' ? 1.45 : 1.2;
  traffic.push({ mesh: g, x, z, yaw, speed, radius, kind });
}
makeTraffic('cng', -5.3, -34, 0, 4.5);
makeTraffic('rickshaw', 4.8, 26, Math.PI, 2.2);
makeTraffic('bus', 5.3, -72, 0, 3.0);
makeTraffic('microbus', -5.2, 72, Math.PI, 5.2);
makeTraffic('cng', 34, 5.2, -Math.PI / 2, 3.8);
makeTraffic('rickshaw', -36, -5.2, Math.PI / 2, 1.8);

// Four compact signal posts at the central junction.
type SignalBulbs = { vertical: THREE.Mesh[]; horizontal: THREE.Mesh[] };
const signalHeads: SignalBulbs[] = [];
const signalBulbGeo = new THREE.SphereGeometry(0.18, 8, 6);
const signalColors = ['#ed493e', '#f0c34e', '#49c878'];
function makeSignalBulbs(x: number, z: number) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 6), mat('#30383a'));
  pole.position.set(x, 2.1, z); pole.castShadow = true; scene.add(pole);
  const createSet = (offsetX: number, offsetZ: number) => signalColors.map((color, index) => {
    const material = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.08, roughness: 0.35 });
    const bulb = new THREE.Mesh(signalBulbGeo, material);
    bulb.position.set(x + offsetX, 3.75 - index * 0.42, z + offsetZ);
    scene.add(bulb); return bulb;
  });
  signalHeads.push({ vertical: createSet(0.2, 0), horizontal: createSet(0, 0.2) });
}
for (const sx of [-1, 1]) for (const sz of [-1, 1]) makeSignalBulbs(sx * 10.2, sz * 10.2);
function setSignal(bulbs: THREE.Mesh[], active: number) {
  bulbs.forEach((bulb, index) => {
    const material = bulb.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = index === active ? 1.8 : 0.04;
  });
}

// Low-poly Dhaka pedestrians on the footpaths (kept outside the vehicle lanes).
const npcEyeGeometry = new THREE.SphereGeometry(0.018, 5, 4);
const npcEyeMaterial = new THREE.MeshBasicMaterial({ color: '#211b18' });
const npcNoseGeometry = new THREE.SphereGeometry(0.028, 5, 4);
const npcHairGeometry = new THREE.SphereGeometry(0.18, 7, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
const npcBeardGeometry = new THREE.SphereGeometry(0.115, 7, 5, 0, Math.PI * 2, 0.45, Math.PI * 0.45);
const npcHairMaterials = ['#211b18', '#30251f', '#4a3428'].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));

type Pedestrian = { mesh: THREE.Group; limbs: THREE.Group[]; axis: 'z' | 'x'; fixed: number; progress: number; speed: number; phase: number; crossing: boolean; curbPause: number; curbHold: boolean; motionFactor: number };
const pedestrians: Pedestrian[] = [];
const shirtColors = ['#d94f42', '#e0b23d', '#327b9b', '#6d8b4d', '#a65c91', '#e8e1ce', '#df7b35'];
const trouserColors = ['#263c4b', '#3e4548', '#55473b', '#29302f'];
function makePedestrian(axis: 'z' | 'x', fixed: number, progress: number, index: number, crossing = false) {
  const person = new THREE.Group();
  const shirt = mat(shirtColors[index % shirtColors.length], 0.9);
  const trousers = mat(trouserColors[index % trouserColors.length], 0.95);
  const skin = mat(index % 3 === 0 ? '#9a6245' : index % 3 === 1 ? '#bd865f' : '#d19a70', 0.95);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.28), shirt);
  torso.position.y = 1.15; torso.castShadow = true; person.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skin);
  head.position.y = 1.67; head.castShadow = true; person.add(head);
  // Small shared facial details make nearby pedestrians read as people, not mannequins.
  const eyeMat = npcEyeMaterial;
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(npcEyeGeometry, eyeMat);
    eye.position.set(side * 0.067, 1.69, -0.166); person.add(eye);
  }
  const nose = new THREE.Mesh(npcNoseGeometry, skin);
  nose.position.set(0, 1.65, -0.185); person.add(nose);
  const hair = new THREE.Mesh(npcHairGeometry, npcHairMaterials[index % npcHairMaterials.length]);
  hair.position.set(0, 1.73, 0.005); person.add(hair);
  if (index % 3 !== 1) {
    const facialHair = new THREE.Mesh(npcBeardGeometry, npcHairMaterials[index % npcHairMaterials.length]);
    facialHair.position.set(0, 1.57, -0.12); person.add(facialHair);
  }
  const limbs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.31, 1.42, 0);
    const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.15), shirt);
    armMesh.position.y = -0.25; armMesh.castShadow = true; arm.add(armMesh);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), skin);
    hand.position.y = -0.53; arm.add(hand); person.add(arm); limbs.push(arm);
    const leg = new THREE.Group(); leg.position.set(side * 0.13, 0.82, 0);
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.62, 0.18), trousers);
    legMesh.position.y = -0.31; legMesh.castShadow = true; leg.add(legMesh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), trafficMaterials.black);
    shoe.position.set(0, -0.62, 0.04); leg.add(shoe); person.add(leg); limbs.push(leg);
  }
  person.position.set(axis === 'z' ? fixed : progress, 0.12, axis === 'z' ? progress : fixed);
  // Three.js characters face local -Z, so rotate toward the positive route direction.
  person.rotation.y = axis === 'z' ? Math.PI : -Math.PI / 2;
  scene.add(person);
  pedestrians.push({ mesh: person, limbs, axis, fixed, progress, speed: crossing ? 1.05 * (index % 2 ? -1 : 1) : 0.65 + (index % 4) * 0.13, phase: index * 0.8, crossing, curbPause: 0, curbHold: false, motionFactor: 1 });
}
for (let i = 0; i < 12; i++) makePedestrian('z', i % 2 ? 10.6 : -10.6, -92 + i * 16.5, i);
for (let i = 0; i < 8; i++) makePedestrian('x', i % 2 ? 10.6 : -10.6, -78 + i * 22, i + 12);
// A few NPCs use the marked zebra crossings when their crossing signal is safe.
makePedestrian('x', 13.6, -10.2, 24, true);
makePedestrian('x', 13.6, 10.2, 25, true);
makePedestrian('z', -13.6, -10.2, 26, true);
makePedestrian('z', -13.6, 10.2, 27, true);

// On-foot player avatar: toggle E to leave/enter the car.
const player = new THREE.Group();
const playerShirt = mat('#c94b3d', 0.85);
const playerPants = mat('#263b4a', 0.9);
const playerSkin = mat('#b77c57', 0.95);
const playerTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.78, 0.32), playerShirt);
playerTorso.position.y = 1.25; playerTorso.castShadow = true; player.add(playerTorso);
const playerHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), playerSkin);
playerHead.position.y = 1.83; playerHead.castShadow = true; player.add(playerHead);
const playerFace = new THREE.Group();
playerFace.position.copy(playerHead.position);
player.add(playerFace);
const faceSettings = { eyes: 'dark', nose: 'normal', mouth: 'smile', beard: 'none', hair: 'black', skin: '#b77c57' };
function rebuildPlayerFace() {
  playerFace.clear();
  playerSkin.color.set(faceSettings.skin);
  const eyeColor = faceSettings.eyes === 'hazel' ? '#80613b' : faceSettings.eyes === 'blue' ? '#4e8db1' : '#211b18';
  const eyeGeo = new THREE.SphereGeometry(0.027, 7, 6);
  const eyeMat = new THREE.MeshStandardMaterial({ color: eyeColor, roughness: 0.35 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.078, 0.035, -0.185);
    playerFace.add(eye);
  }
  if (faceSettings.nose !== 'small') {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(faceSettings.nose === 'wide' ? 0.052 : 0.034, 7, 6), playerSkin);
    nose.scale.set(0.85, 1.25, 0.75); nose.position.set(0, -0.018, -0.205); playerFace.add(nose);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(faceSettings.mouth === 'wide' ? 0.105 : 0.07, 0.018, 0.018), new THREE.MeshStandardMaterial({ color: faceSettings.mouth === 'smile' ? '#713d34' : '#4a2925', roughness: 0.8 }));
  mouth.position.set(0, -0.095, -0.185); playerFace.add(mouth);
  if (faceSettings.hair !== 'none') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.52), new THREE.MeshStandardMaterial({ color: faceSettings.hair, roughness: 0.95 }));
    hair.position.y = 0.035; hair.rotation.x = Math.PI; playerFace.add(hair);
  }
  if (faceSettings.beard !== 'none') {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(faceSettings.beard === 'full' ? 0.145 : 0.105, 9, 6, 0, Math.PI * 2, 0.35, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#211b18', roughness: 1 }));
    beard.scale.set(1.05, 0.75, 0.6); beard.position.set(0, -0.105, -0.13); playerFace.add(beard);
  }
}
rebuildPlayerFace();
document.querySelectorAll<HTMLSelectElement>('[data-face]').forEach(select => {
  select.addEventListener('change', () => {
    const key = select.dataset.face as keyof typeof faceSettings;
    (faceSettings as any)[key] = select.value;
    rebuildPlayerFace();
  });
});
const playerLimbs: THREE.Group[] = [];
for (const side of [-1, 1]) {
  const arm = new THREE.Group(); arm.position.set(side * 0.36, 1.55, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.17), playerShirt);
  armMesh.position.y = -0.29; armMesh.castShadow = true; arm.add(armMesh); player.add(arm); playerLimbs.push(arm);
  const leg = new THREE.Group(); leg.position.set(side * 0.16, 0.88, 0);
  const legMesh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.68, 0.2), playerPants);
  legMesh.position.y = -0.32; legMesh.castShadow = true; leg.add(legMesh);
  const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.3), trafficMaterials.black);
  shoe.position.set(0, -0.67, 0.05); leg.add(shoe); player.add(leg); playerLimbs.push(leg);
}
player.position.set(-2.2, 0.12, 5);
player.visible = false;
scene.add(player);
let onFoot = false;
let playerHeading = 0;
let walkPhase = 0;
let toggleQueued = false;

const keys = new Set<string>();
let started = false;
let velocity = 0;
let steer = 0;
let moveInputX = 0;
let moveInputY = 0;
let cameraOrbit = 0;
let cameraPitch = 0.18;
const joystick = document.querySelector<HTMLElement>('#move-joystick');
const joystickThumb = document.querySelector<HTMLElement>('#joystick-thumb');
const cameraTouchZone = document.querySelector<HTMLElement>('#camera-touch-zone');
const vehicleToggleButton = document.querySelector<HTMLButtonElement>('[data-action="toggle"]');
const minimapCanvas = document.querySelector<HTMLCanvasElement>('#minimap');
const minimapContext = minimapCanvas?.getContext('2d') ?? null;
const mapCoordinates = document.querySelector<HTMLElement>('#map-coordinates');
let minimapFrame = 0;
let joystickPointer: number | null = null;
let cameraPointer: number | null = null;
let cameraLastX = 0;
let cameraLastY = 0;
const updateJoystick = (event: PointerEvent) => {
  if (!joystick) return;
  const rect = joystick.getBoundingClientRect();
  const radius = rect.width * 0.34;
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const distance = Math.hypot(dx, dy);
  const scale = distance > radius ? radius / distance : 1;
  moveInputX = THREE.MathUtils.clamp(dx * scale / radius, -1, 1);
  moveInputY = THREE.MathUtils.clamp(-dy * scale / radius, -1, 1);
  if (joystickThumb) joystickThumb.style.transform = `translate(${moveInputX * radius}px, ${-moveInputY * radius}px)`;
};
const resetJoystick = () => {
  joystickPointer = null; moveInputX = 0; moveInputY = 0;
  if (joystickThumb) joystickThumb.style.transform = 'translate(0, 0)';
};
joystick?.addEventListener('pointerdown', event => {
  event.preventDefault(); joystickPointer = event.pointerId;
  joystick.setPointerCapture(event.pointerId); updateJoystick(event);
});
joystick?.addEventListener('pointermove', event => {
  if (event.pointerId === joystickPointer) { event.preventDefault(); updateJoystick(event); }
});
joystick?.addEventListener('pointerup', event => { if (event.pointerId === joystickPointer) resetJoystick(); });
joystick?.addEventListener('pointercancel', event => { if (event.pointerId === joystickPointer) resetJoystick(); });
joystick?.addEventListener('lostpointercapture', event => { if (event.pointerId === joystickPointer) resetJoystick(); });
// Desktop: click the game view to capture the mouse, then move freely to orbit.
renderer.domElement.addEventListener('click', () => {
  if (started && !isMobileDevice && document.pointerLockElement !== renderer.domElement) {
    void renderer.domElement.requestPointerLock();
  }
});
document.addEventListener('mousemove', event => {
  if (document.pointerLockElement !== renderer.domElement) return;
  cameraOrbit -= event.movementX * 0.0026;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + event.movementY * 0.0018, -0.12, 0.62);
});
cameraTouchZone?.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse') return;
  event.preventDefault(); cameraPointer = event.pointerId; cameraLastX = event.clientX; cameraLastY = event.clientY;
  cameraTouchZone.setPointerCapture(event.pointerId);
});
cameraTouchZone?.addEventListener('pointermove', event => {
  if (event.pointerId !== cameraPointer) return;
  event.preventDefault();
  const dx = event.clientX - cameraLastX; const dy = event.clientY - cameraLastY;
  cameraLastX = event.clientX; cameraLastY = event.clientY;
  cameraOrbit -= dx * 0.006;
  cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0035, -0.12, 0.62);
});
const releaseCamera = (event: PointerEvent) => { if (event.pointerId === cameraPointer) cameraPointer = null; };
cameraTouchZone?.addEventListener('pointerup', releaseCamera);
cameraTouchZone?.addEventListener('pointercancel', releaseCamera);
cameraTouchZone?.addEventListener('lostpointercapture', releaseCamera);
addEventListener('keydown', (e) => { keys.add(e.code); keys.add(e.key.toLowerCase()); if (e.code === 'KeyE' && !e.repeat) toggleQueued = true; if (e.code === 'KeyL' && !e.repeat) updateHeadlights(); if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault(); });
addEventListener('keyup', (e) => { keys.delete(e.code); keys.delete(e.key.toLowerCase()); });
const releaseControls = () => { keys.clear(); resetJoystick(); cameraPointer = null; };
addEventListener('blur', releaseControls);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseControls(); });
document.querySelector<HTMLButtonElement>('[data-action="toggle"]')?.addEventListener('click', (e) => { e.preventDefault(); toggleQueued = true; });
document.querySelectorAll<HTMLButtonElement>('[data-key]').forEach(button => {
  const key = button.dataset.key!;
  const down = (e: Event) => { e.preventDefault(); keys.add(key); };
  const up = (e: Event) => { e.preventDefault(); keys.delete(key); };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointerleave', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('lostpointercapture', up);
});

startButton.addEventListener('click', () => {
  if (started) return;
  started = true;
  introCard.classList.add('hidden');
  if (!isMobileDevice) void renderer.domElement.requestPointerLock();
  if (!animationRunning) {
    animationRunning = true;
    lastFrameTimestamp = 0;
    requestAnimationFrame(animate);
  }
});

// First playable city mission: reach the marked Dhanmondi road checkpoint.
const missionTarget = new THREE.Vector3(42, 0.18, 0);
let missionActive = false;
let missionComplete = false;
const checkpoint = new THREE.Group();
const checkpointRing = new THREE.Mesh(
  new THREE.TorusGeometry(3.2, 0.22, 10, 40),
  new THREE.MeshStandardMaterial({ color: '#f0c34e', emissive: '#e6a92f', emissiveIntensity: 1.25, roughness: 0.35 })
);
checkpointRing.rotation.x = -Math.PI / 2;
checkpointRing.position.y = 0.25;
checkpoint.add(checkpointRing);
const checkpointBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8),
  new THREE.MeshBasicMaterial({ color: '#f0c34e', transparent: true, opacity: 0.34 })
);
checkpointBeam.position.y = 2.8;
checkpoint.add(checkpointBeam);
checkpoint.position.copy(missionTarget);
scene.add(checkpoint);
checkpoint.visible = false;

startButton.addEventListener('click', () => {
  if (missionComplete) return;
  missionActive = true;
  checkpoint.visible = true;
  window.dispatchEvent(new CustomEvent('dd:mission-start', {
    detail: { title: 'Reach the Dhanmondi checkpoint', reward: 500, x: missionTarget.x, z: missionTarget.z }
  }));
});

function drawMinimap() {
  if (!minimapContext || !minimapCanvas) return;
  const ctx = minimapContext;
  const size = minimapCanvas.width;
  const center = size / 2;
  const scale = 0.91;
  const mapX = (x: number) => center + x * scale;
  const mapY = (z: number) => center + z * scale;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#52605a';
  ctx.fillRect(0, 0, size, size);
  // City blocks and building footprints.
  ctx.fillStyle = '#778078';
  for (const building of buildingColliders) {
    ctx.fillRect(mapX(building.x - building.halfW), mapY(building.z - building.halfD),
      building.halfW * 2 * scale, building.halfD * 2 * scale);
  }
  // Main cross roads, sidewalks and the central junction.
  ctx.fillStyle = '#303a3d';
  ctx.fillRect(mapX(-9), 0, 18 * scale, size);
  ctx.fillRect(0, mapY(-9), size, 18 * scale);
  ctx.fillStyle = '#b8b4a3';
  ctx.fillRect(mapX(-11.9), 0, 2.4 * scale, size);
  ctx.fillRect(mapX(9.5), 0, 2.4 * scale, size);
  ctx.fillRect(0, mapY(-11.9), size, 2.4 * scale);
  ctx.fillRect(0, mapY(9.5), size, 2.4 * scale);
  // Subtle grid lines give the compact map a readable street-map texture.
  ctx.strokeStyle = '#ffffff18'; ctx.lineWidth = 1;
  for (let p = -90; p <= 90; p += 26) {
    ctx.beginPath(); ctx.moveTo(mapX(p), 0); ctx.lineTo(mapX(p), size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, mapY(p)); ctx.lineTo(size, mapY(p)); ctx.stroke();
  }
  // Ambient vehicles and pedestrians.
  for (const actor of traffic) {
    ctx.fillStyle = actor.kind === 'cng' ? '#56d49a' : actor.kind === 'rickshaw' ? '#e4bd55' : '#76b9e8';
    ctx.fillRect(mapX(actor.x) - 2, mapY(actor.z) - 2, 4, 4);
  }
  ctx.fillStyle = '#e8d5bd';
  for (const person of pedestrians) ctx.fillRect(mapX(person.mesh.position.x) - 1, mapY(person.mesh.position.z) - 1, 2, 2);
  if (missionActive && !missionComplete) {
    const mx = mapX(missionTarget.x), my = mapY(missionTarget.z);
    const pulse = 5 + Math.sin(clock.elapsedTime * 4) * 1.5;
    ctx.strokeStyle = '#f0c34e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx, my, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f0c34e'; ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  const focus = onFoot ? player.position : car.position;
  const angle = onFoot ? playerHeading : car.rotation.y;
  const px = mapX(focus.x), py = mapY(focus.z);
  ctx.save();
  ctx.translate(px, py); ctx.rotate(-angle);
  ctx.fillStyle = '#f5d36e'; ctx.strokeStyle = '#18232a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3.5); ctx.lineTo(-5.5, 6); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  if (mapCoordinates) mapCoordinates.textContent = `${focus.x.toFixed(1)} / ${focus.z.toFixed(1)}`;
}

const desiredCamera = new THREE.Vector3();
const clock = new THREE.Clock();
const worldSkyDay = new THREE.Color('#9bbcc9');
const worldSkySunset = new THREE.Color('#d18b68');
const worldSkyNight = new THREE.Color('#26364b');
const worldFogColor = new THREE.Color();
const worldSkyColor = new THREE.Color();
const worldSunColor = new THREE.Color();
const worldNightHemisphere = new THREE.Color('#7d91b7');
const worldNightGround = new THREE.Color('#172235');
const worldSunsetColor = new THREE.Color('#ff986b');
const worldMoonlightColor = new THREE.Color('#9db9ef');
const worldDayHemisphere = new THREE.Color('#e4f5ff');
const worldDayGround = new THREE.Color('#4d4638');
let worldMinutes = 8 * 60;
let worldEventTimer = 0;
let lightingUpdateAccumulator = 0;
let lastVerticalSignalState = -1;
let lastHorizontalSignalState = -1;
const smoothStep = (a: number, b: number, value: number) => {
  const t = THREE.MathUtils.clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function updateWorldLighting(dt: number) {
  if (started) worldMinutes = (worldMinutes + dt) % 1440;
  const hour = worldMinutes / 60;
  const daylight = smoothStep(5.5, 7.2, hour) * (1 - smoothStep(18.1, 19.8, hour));
  const sunset = Math.max(
    smoothStep(16.8, 18.2, hour) * (1 - smoothStep(19.0, 20.0, hour)),
    smoothStep(4.6, 5.8, hour) * (1 - smoothStep(6.1, 7.0, hour))
  );
  const night = 1 - daylight;
  worldSkyColor.copy(worldSkyNight).lerp(worldSkyDay, daylight).lerp(worldSkySunset, sunset * 0.72);
  worldFogColor.copy(worldSkyColor);
  scene.background = worldSkyColor;
  const fog = scene.fog as THREE.Fog;
  fog.color.copy(worldFogColor);
  fog.near = 65 + daylight * 25;
  fog.far = 230 + daylight * 100;
  // Keep the night scene readable and warmly illuminated, not pitch black.
  skyLight.intensity = 1.05 + daylight * 1.25;
  skyLight.color.copy(worldDayHemisphere).lerp(worldNightHemisphere, night * 0.52);
  skyLight.groundColor.copy(worldDayGround).lerp(worldNightGround, night * 0.58);
  moonGroup.visible = night > 0.22;
  moonLight.intensity = 0.08 + night * 1.05;
  sun.intensity = 0.28 + daylight * 2.92;
  worldSunColor.set('#fff0d5').lerp(worldSunsetColor, sunset * 0.82).lerp(worldMoonlightColor, night * 0.62);
  sun.color.copy(worldSunColor);
  const sunAngle = (hour - 6) / 12 * Math.PI;
  sun.position.set(Math.cos(sunAngle) * 65, Math.max(5, Math.sin(sunAngle) * 72), 25);
  renderer.toneMappingExposure = 0.78 + daylight * 0.3;
  const targetHeadlights = headlightsManualOverride ?? (night > 0.48);
  headlightsOn = targetHeadlights;
  headlightSpots.forEach(light => {
    light.intensity = THREE.MathUtils.lerp(light.intensity, targetHeadlights ? 4.0 : 0, 1 - Math.exp(-3.5 * dt));
  });
  streetLampLights.forEach(light => {
    light.intensity = THREE.MathUtils.lerp(light.intensity, night > 0.32 ? 3.0 : 0, 1 - Math.exp(-2.0 * dt));
  });
  streetLampBulbs.forEach(bulb => {
    const material = bulb.material as THREE.MeshStandardMaterial;
    material.emissiveIntensity = THREE.MathUtils.lerp(material.emissiveIntensity, night > 0.32 ? 2.8 : 0, 1 - Math.exp(-2.0 * dt));
  });
  if (lightsButton) {
    lightsButton.textContent = headlightsManualOverride === null ? 'AUTO LIGHTS' : headlightsOn ? 'LIGHTS ON' : 'LIGHTS OFF';
    lightsButton.setAttribute('aria-pressed', String(headlightsOn));
  }
  worldEventTimer += dt;
  if (worldEventTimer >= 0.5) {
    worldEventTimer = 0;
    window.dispatchEvent(new CustomEvent('dd:world-time', {
      detail: { hours: Math.floor(worldMinutes / 60), minutes: Math.floor(worldMinutes % 60) }
    }));
  }
}
let animationRunning = false;
let lastFrameTimestamp = 0;
let frameIntervalMs = 1000 / targetFps;
let qualitySampleStart = 0;
let qualitySampleFrames = 0;
let currentPixelRatio = Math.min(devicePixelRatio, basePixelRatio);
function animate(timestamp = 0) {
  if (!animationRunning || !started || document.hidden) {
    animationRunning = false;
    return;
  }
  requestAnimationFrame(animate);
  if (lastFrameTimestamp && timestamp - lastFrameTimestamp < frameIntervalMs) return;
  qualitySampleFrames++;
  if (!qualitySampleStart) qualitySampleStart = timestamp;
  if (timestamp - qualitySampleStart >= 1800) {
    const measuredFps = qualitySampleFrames * 1000 / (timestamp - qualitySampleStart);
    const minRatio = isMobileDevice ? 0.5 : 0.56;
    const maxRatio = Math.min(devicePixelRatio, basePixelRatio);
    if (measuredFps < targetFps * 0.78) {
      currentPixelRatio = Math.max(minRatio, currentPixelRatio - 0.08);
    } else if (measuredFps > targetFps * 1.12) {
      currentPixelRatio = Math.min(maxRatio, currentPixelRatio + 0.025);
    }
    if (Math.abs(currentPixelRatio - renderer.getPixelRatio()) > 0.01) {
      renderer.setPixelRatio(currentPixelRatio);
      renderer.setSize(innerWidth, innerHeight, false);
    }
    qualitySampleStart = timestamp;
    qualitySampleFrames = 0;
  }
  const dt = Math.min(clock.getDelta(), 0.04);
  lastFrameTimestamp = timestamp;
  lightingUpdateAccumulator += dt;
  if (lightingUpdateAccumulator >= 0.1) {
    updateWorldLighting(lightingUpdateAccumulator);
    lightingUpdateAccumulator = 0;
  }
  if (started) {
    if (missionActive && !missionComplete) {
      checkpointRing.rotation.z += dt * 0.45;
      const activePosition = onFoot ? player.position : car.position;
      if (Math.hypot(activePosition.x - missionTarget.x, activePosition.z - missionTarget.z) < 5.2) {
        missionActive = false;
        missionComplete = true;
        checkpoint.visible = false;
        window.dispatchEvent(new CustomEvent('dd:mission-complete', {
          detail: { reward: 500, title: 'Dhanmondi checkpoint reached' }
        }));
      }
    }
    const forwardAxis = THREE.MathUtils.clamp(moveInputY + (keys.has('KeyW') || keys.has('w') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('s') || keys.has('ArrowDown') ? 1 : 0), -1, 1);
    const steerAxis = THREE.MathUtils.clamp(moveInputX + ((keys.has('KeyA') || keys.has('a') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('d') || keys.has('ArrowRight') ? 1 : 0)), -1, 1);
    const forward = forwardAxis > 0.12;
    const reverse = forwardAxis < -0.12;
    const left = steerAxis > 0.12;
    const right = steerAxis < -0.12;
    const brake = keys.has('Space');
    if (toggleQueued) {
      toggleQueued = false;
      if (!onFoot) {
        // Try both sides of the vehicle, relative to its heading. Never spawn the
        // player inside a building, pedestrian, or another vehicle.
        const heading = car.rotation.y;
        const sideX = Math.cos(heading), sideZ = -Math.sin(heading);
        const exitSpots = [
          { x: car.position.x + sideX * 2.2, z: car.position.z + sideZ * 2.2 },
          { x: car.position.x - sideX * 2.2, z: car.position.z - sideZ * 2.2 },
          { x: car.position.x - Math.sin(heading) * 3.0, z: car.position.z - Math.cos(heading) * 3.0 }
        ];
        const clearSpot = (spot: { x: number; z: number }) => {
          if (Math.abs(spot.x) > 103 || Math.abs(spot.z) > 103 || hitsBuilding(spot.x, spot.z, 0.45)) return false;
          if (pedestrians.some(p => Math.hypot(spot.x - p.mesh.position.x, spot.z - p.mesh.position.z) < 1.05)) return false;
          if (traffic.some(a => Math.hypot(spot.x - a.x, spot.z - a.z) < a.radius + 0.85)) return false;
          return true;
        };
        const exitSpot = exitSpots.find(clearSpot);
        if (exitSpot) {
          onFoot = true; player.visible = true; car.visible = false;
          player.position.set(exitSpot.x, 0.12, exitSpot.z);
          playerHeading = heading;
        }
      } else {
        const nearCar = Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) < 4.2;
        if (nearCar) { onFoot = false; player.visible = false; car.visible = true; }
      }
      if (vehicleToggleButton) vehicleToggleButton.textContent = onFoot ? 'ENTER' : 'EXIT';
    }
    if (vehicleToggleButton && onFoot) {
      const canEnterCar = Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) < 4.2;
      vehicleToggleButton.textContent = canEnterCar ? 'ENTER' : 'CAR';
      vehicleToggleButton.setAttribute('aria-label', canEnterCar ? 'Enter vehicle' : 'Walk to your car to enter');
    } else if (vehicleToggleButton) {
      vehicleToggleButton.textContent = 'EXIT';
      vehicleToggleButton.setAttribute('aria-label', 'Exit vehicle');
    }
    if (onFoot) {
      const localX = THREE.MathUtils.clamp(steerAxis, -1, 1);
      const localY = THREE.MathUtils.clamp(forwardAxis, -1, 1);
      const length = Math.min(1, Math.hypot(localX, localY));
      const moveX = localX * Math.cos(cameraOrbit) + localY * Math.sin(cameraOrbit);
      const moveZ = localY * Math.cos(cameraOrbit) - localX * Math.sin(cameraOrbit);
      if (length > 0.06) {
        const nx = player.position.x + (moveX / Math.max(1, Math.hypot(moveX, moveZ))) * 5.2 * length * dt;
        const nz = player.position.z + (moveZ / Math.max(1, Math.hypot(moveX, moveZ))) * 5.2 * length * dt;
        const canWalkTo = (x: number, z: number) => {
          if (Math.abs(x) > 103 || Math.abs(z) > 103 || hitsBuilding(x, z, 0.28)) return false;
          // Pedestrians are soft obstacles, not invisible hard walls around the player.
          if (Math.hypot(x - car.position.x, z - car.position.z) < 1.55) return false;
          return !traffic.some(actor => Math.hypot(x - actor.x, z - actor.z) < actor.radius + 0.42);
        };
        // Resolve axes independently so walking can slide along walls or NPCs
        // instead of stopping completely during diagonal movement.
        if (canWalkTo(nx, player.position.z)) player.position.x = nx;
        if (canWalkTo(player.position.x, nz)) player.position.z = nz;
        playerHeading = Math.atan2(moveX, moveZ);
        walkPhase += dt * 7.5;
      }
      player.rotation.y = playerHeading;
      const gait = length > 0 ? Math.sin(walkPhase) * 0.42 : 0;
      playerLimbs[0].rotation.x = gait; playerLimbs[1].rotation.x = -gait;
      playerLimbs[2].rotation.x = -gait; playerLimbs[3].rotation.x = gait;
      velocity = 0;
      speedLabel.textContent = 'WALK';
      const actionButton = document.querySelector<HTMLButtonElement>('[data-action="toggle"]');
      if (actionButton) {
        const nearCar = Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) < 4.2;
        actionButton.textContent = nearCar ? 'ENTER' : 'CAR';
        actionButton.disabled = !nearCar;
      }
    } else {
      if (forward) velocity = Math.min(velocity + 15 * dt, 24);
      else if (reverse) velocity = Math.max(velocity - 12 * dt, -7);
      else velocity *= Math.pow(0.965, dt * 60);
      if (brake) velocity *= Math.pow(0.82, dt * 60);
      const steerInput = THREE.MathUtils.clamp(steerAxis, -1, 1);
      // Smooth steering response; reverse movement naturally turns the car's
      // travel direction opposite to its nose direction.
      steer = THREE.MathUtils.lerp(steer, steerInput, 1 - Math.exp(-7 * dt));
      const speedFactor = THREE.MathUtils.clamp(Math.abs(velocity) / 7, 0, 1);
      // Correct steering polarity: A/left rotates the car toward the left side of the view.
      car.rotation.y += steer * Math.sign(velocity) * speedFactor * 1.45 * dt;

      // Sweep movement in short steps to reduce tunnelling through traffic and
      // buildings. Resolve X/Z separately so a blocked turn can slide along an
      // obstacle instead of snapping the car backwards.
      const travelX = Math.sin(car.rotation.y) * velocity * dt;
      const travelZ = Math.cos(car.rotation.y) * velocity * dt;
      const steps = Math.max(1, Math.ceil(Math.hypot(travelX, travelZ) / 0.45));
      const stepX = travelX / steps;
      const stepZ = travelZ / steps;
      let collided = false;
      const canDriveTo = (x: number, z: number) => {
        if (Math.abs(x) > 105 || Math.abs(z) > 105 || hitsBuilding(x, z, 0.48)) return false;
        if (traffic.some(actor => Math.hypot(x - actor.x, z - actor.z) < actor.radius + 0.55)) return false;
        // Pedestrians are intentionally non-blocking for vehicle steering.
        return true;
      };
      for (let step = 0; step < steps; step++) {
        const candidateX = car.position.x + stepX;
        const candidateZ = car.position.z + stepZ;
        if (canDriveTo(candidateX, car.position.z)) car.position.x = candidateX;
        else collided = true;
        if (canDriveTo(car.position.x, candidateZ)) car.position.z = candidateZ;
        else collided = true;
      }
      if (collided) velocity *= Math.exp(-6 * dt);
      speedLabel.textContent = String(Math.round(Math.abs(velocity) * 3.6)).padStart(3, '0');
      const actionButton = document.querySelector<HTMLButtonElement>('[data-action="toggle"]');
      if (actionButton) { actionButton.textContent = 'EXIT'; actionButton.disabled = false; }
    }
    // Alternating signal cycle: north/south green, amber, east/west green, amber.
    const signalPhase = clock.elapsedTime % 24;
    const verticalState = signalPhase < 10 ? 2 : signalPhase < 12 ? 1 : 0;
    const horizontalState = signalPhase < 12 ? 0 : signalPhase < 22 ? 2 : 1;
    if (verticalState !== lastVerticalSignalState || horizontalState !== lastHorizontalSignalState) {
      for (const head of signalHeads) {
        if (verticalState !== lastVerticalSignalState) setSignal(head.vertical, verticalState);
        if (horizontalState !== lastHorizontalSignalState) setSignal(head.horizontal, horizontalState);
      }
      lastVerticalSignalState = verticalState;
      lastHorizontalSignalState = horizontalState;
    }
    // Ambient traffic creeps along the local roads, then loops within the compact map.
    for (const actor of traffic) {
      const verticalRoad = Math.abs(actor.yaw) < 0.01 || Math.abs(Math.abs(actor.yaw) - Math.PI) < 0.01;
      let trafficBlocked = false;
      const movingVertical = verticalRoad;
      const direction = movingVertical ? Math.sign(Math.cos(actor.yaw)) : Math.sign(Math.sin(actor.yaw));
      const isRed = movingVertical ? verticalState === 0 : horizontalState === 0;
      const isAmber = movingVertical ? verticalState === 1 : horizontalState === 1;
      // Signed distance along the vehicle's travel direction to the stop line.
      // Positive values mean the actor is still approaching the junction.
      const distanceToLine = movingVertical
        ? direction > 0 ? -12 - actor.z : actor.z - 12
        : direction > 0 ? -12 - actor.x : actor.x - 12;
      let approachSpeed = actor.speed;
      if (isRed && distanceToLine > 1.4 && distanceToLine < 16) {
        approachSpeed *= THREE.MathUtils.clamp((distanceToLine - 1.4) / 10, 0, 1);
      } else if (isRed && distanceToLine <= 1.4 && distanceToLine >= -0.2) {
        trafficBlocked = true;
      }
      if (isAmber && distanceToLine > 1.4 && distanceToLine < 16) approachSpeed *= 0.45;
      let nx = actor.x + (movingVertical ? 0 : Math.sin(actor.yaw) * approachSpeed * dt);
      let nz = actor.z + (movingVertical ? Math.cos(actor.yaw) * approachSpeed * dt : 0);
      if (nx > 108) nx = -108; if (nx < -108) nx = 108;
      if (nz > 108) nz = -108; if (nz < -108) nz = 108;
      for (const other of traffic) {
        if (other === actor) continue;
        const otherVertical = Math.abs(other.yaw) < 0.01 || Math.abs(Math.abs(other.yaw) - Math.PI) < 0.01;
        const sameAxis = verticalRoad === otherVertical;
        const sameDirection = Math.sign(Math.cos(actor.yaw)) === Math.sign(Math.cos(other.yaw)) && verticalRoad
          || Math.sign(Math.sin(actor.yaw)) === Math.sign(Math.sin(other.yaw)) && !verticalRoad;
        if (sameAxis && sameDirection) {
          const gap = movingVertical
            ? direction * (other.z - actor.z)
            : direction * (other.x - actor.x);
          // Keep a small moving queue gap to avoid tailgating and abrupt overlaps.
          if (gap > 0 && gap < actor.radius + other.radius + 1.6) {
            trafficBlocked = true; break;
          }
        } else if (sameAxis && Math.hypot(nx - other.x, nz - other.z) < actor.radius + other.radius + 0.9) {
          trafficBlocked = true; break;
        }
        // Do not enter the junction while perpendicular traffic is occupying
        // the crossing area; the active signal gives one axis priority.
        if (!sameAxis && Math.abs(nx) < 11.5 && Math.abs(nz) < 11.5
          && Math.abs(other.x) < 11.5 && Math.abs(other.z) < 11.5) {
          trafficBlocked = true; break;
        }
      }
      const activeX = onFoot ? player.position.x : car.position.x;
      const activeZ = onFoot ? player.position.z : car.position.z;
      if (Math.hypot(nx - activeX, nz - activeZ) < actor.radius + (onFoot ? 1.1 : 2.4)) trafficBlocked = true;
      // Ambient traffic yields to pedestrians crossing or walking close to the road.
      if (pedestrians.some(person => Math.hypot(nx - person.mesh.position.x, nz - person.mesh.position.z) < actor.radius + 0.85)) trafficBlocked = true;
      if (!trafficBlocked) { actor.x = nx; actor.z = nz; }
      actor.mesh.position.set(actor.x, 0.1, actor.z);
    }
    // Walk pedestrians along sidewalk loops; swing arms and legs for a visible gait.
    const walkTime = clock.elapsedTime;
    for (const person of pedestrians) {
      // Find the nearest walker ahead on this exact path. Use the travel
      // direction for crossing NPCs so return walkers are not treated as leaders.
      let nearestPathGap = Infinity;
      for (const other of pedestrians) {
        if (other === person || other.axis !== person.axis || other.crossing !== person.crossing || Math.abs(other.fixed - person.fixed) > 0.1) continue;
        const rawGap = other.progress - person.progress;
        const gap = person.crossing
          ? Math.sign(person.speed || 1) * rawGap
          : (rawGap + 204) % 204;
        if (gap > 0.05 && gap < nearestPathGap) nearestPathGap = gap;
      }
      // Smoothly reduce speed as the gap closes, preserving a small buffer.
      const crowdFactor = nearestPathGap < 1.15
        ? 0
        : Number.isFinite(nearestPathGap)
          ? THREE.MathUtils.clamp((nearestPathGap - 1.15) / 1.35, 0, 1)
          : 1;
      const activeX = onFoot ? player.position.x : car.position.x;
      const activeZ = onFoot ? player.position.z : car.position.z;
      const nearPlayerOrCar = Math.hypot(
        (person.axis === 'z' ? person.fixed : person.progress) - activeX,
        (person.axis === 'z' ? person.progress : person.fixed) - activeZ
      ) < 2.6;
      // Crossing NPCs wait for the corresponding traffic phase and yield to nearby vehicles.
      const crossingSignalSafe = !person.crossing || (person.axis === 'x' ? verticalState === 0 : horizontalState === 0);
      const nextX = person.axis === 'z' ? person.fixed : person.progress + person.speed * dt;
      const nextZ = person.axis === 'z' ? person.progress + person.speed * dt : person.fixed;
      const vehicleAtCrossing = person.crossing && traffic.some(actor => Math.hypot(nextX - actor.x, nextZ - actor.z) < actor.radius + 1.0);
      const crossingBlocked = person.crossing && (!crossingSignalSafe || vehicleAtCrossing);
      const atCurb = person.crossing && ((person.speed > 0 && person.progress >= 10.6) || (person.speed < 0 && person.progress <= -10.6));
      if (atCurb && !person.curbHold) {
        person.curbPause = 0.75;
        person.curbHold = true;
      }
      // Count the curb pause only while the crossing is clear. If the light
      // turns red or a vehicle occupies the crossing, keep the NPC at the curb
      // until it is safe to begin the return trip.
      if (person.curbHold && person.curbPause > 0 && !crossingBlocked) {
        person.curbPause = Math.max(0, person.curbPause - dt);
      }
      const curbWaiting = person.crossing && person.curbHold;
      // Ease into and out of stops so pedestrians do not snap between walking and standing.
      const desiredMotion = nearPlayerOrCar || crossingBlocked || curbWaiting ? 0 : crowdFactor;
      person.motionFactor = THREE.MathUtils.damp(person.motionFactor, desiredMotion, desiredMotion < person.motionFactor ? 9 : 3.5, dt);
      if (person.motionFactor > 0.015) person.progress += person.speed * dt * person.motionFactor;
      if (person.crossing) {
        // Reverse only after the pause has elapsed AND the crossing is clear.
        // curbHold prevents the pause timer from restarting while waiting.
        if (person.progress >= 10.6) {
          person.progress = 10.6;
          if (person.curbHold && person.curbPause <= 0 && !crossingBlocked) {
            person.speed = -Math.abs(person.speed);
            person.curbHold = false;
          }
        }
        if (person.progress <= -10.6) {
          person.progress = -10.6;
          if (person.curbHold && person.curbPause <= 0 && !crossingBlocked) {
            person.speed = Math.abs(person.speed);
            person.curbHold = false;
          }
        }
      } else if (person.progress > 102) person.progress = -102;
      if (person.axis === 'z') person.mesh.position.set(person.fixed, 0.12, person.progress);
      else person.mesh.position.set(person.progress, 0.12, person.fixed);
      // Crossing NPCs turn to face their actual travel direction when they
      // reverse at the opposite curb; sidewalk walkers keep their route facing.
      if (person.crossing) {
        const facing = person.axis === 'z'
          ? (person.speed >= 0 ? Math.PI : 0)
          : (person.speed >= 0 ? -Math.PI / 2 : Math.PI / 2);
        person.mesh.rotation.y = facing;
      }
      const gait = Math.sin(walkTime * 5 + person.phase) * 0.38 * person.motionFactor;
      person.limbs[0].rotation.x = gait;
      person.limbs[1].rotation.x = -gait;
      person.limbs[2].rotation.x = -gait;
      person.limbs[3].rotation.x = gait;
    }
  }
  const focus = onFoot ? player.position : car.position;
  const heading = onFoot ? playerHeading : car.rotation.y;
  const cameraHeading = heading + cameraOrbit;
  const followDistance = onFoot ? 6.2 : 10;
  const followHeight = onFoot ? 3.5 : 5.2;
  desiredCamera.set(
    focus.x - Math.sin(cameraHeading) * followDistance,
    focus.y + followHeight * (1 + cameraPitch),
    focus.z - Math.cos(cameraHeading) * followDistance
  );
  camera.position.lerp(desiredCamera, 1 - Math.exp(-5 * dt));
  camera.lookAt(focus.x, focus.y + (onFoot ? 1.25 : 1) - cameraPitch * 2.2, focus.z);
  if (++minimapFrame % 6 === 0) drawMinimap();
  renderer.render(scene, camera);
}
renderer.render(scene, camera);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && started && !animationRunning) {
    animationRunning = true;
    lastFrameTimestamp = 0;
    requestAnimationFrame(animate);
  }
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  currentPixelRatio = Math.min(currentPixelRatio, devicePixelRatio, basePixelRatio);
  renderer.setPixelRatio(currentPixelRatio);
  renderer.setSize(innerWidth, innerHeight);
});
