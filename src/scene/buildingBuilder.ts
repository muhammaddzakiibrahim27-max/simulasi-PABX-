import * as THREE from 'three';
import {
  EXTENSION_IDS,
  EXTENSION_STATUS_META,
  HOTEL_BUILDING,
  ROOM_LAYOUTS,
  ROOM_ORDER,
  TRUNK_IDS,
  TRUNK_STATUS_META,
} from '../data/buildings';
import {
  ExtensionId,
  RoomId,
  RoomLayoutConfig,
  SimulationState,
  TrunkId,
} from '../types/pabx';
import { buildOrthogonalCable, CableVisual, updateCableVisual } from './cableSystem';
import {
  buildMdfSteelRack,
  buildModularPabxRack,
  buildRealisticPhone,
  buildReceptionLobbyInterior,
  RealisticMdfVisual,
  RealisticPabxRackVisual,
  RealisticPhoneVisual,
  ReceptionLobbyVisual,
} from './realisticModels';
import {
  createBannerTexture,
  createFloorPlateTexture,
  createHardwareLabelTexture,
  DynamicCanvasTexture,
  updatePhoneScreenTexture,
  updateRackLcdTexture,
} from './textures';

export interface HotelCampusVisual {
  group: THREE.Group;
  roomPads: Record<
    RoomId,
    {
      config: RoomLayoutConfig;
      floorMat: THREE.MeshStandardMaterial;
      wallMat: THREE.MeshStandardMaterial;
      activeBorderMat: THREE.MeshBasicMaterial;
      floorPlateMat: THREE.MeshBasicMaterial;
    }
  >;
  pabxRack: RealisticPabxRackVisual;
  mdfRack: RealisticMdfVisual;
  lobby: ReceptionLobbyVisual;
  room201LampMat: THREE.MeshStandardMaterial;
  room201LampLight: THREE.PointLight;
  room201DndLedMat: THREE.MeshStandardMaterial;
  room202LampMat: THREE.MeshStandardMaterial;
  room202LampLight: THREE.PointLight;
  room202DndLedMat: THREE.MeshStandardMaterial;
  restaurantLampMat: THREE.MeshStandardMaterial;
  restaurantLight: THREE.PointLight;
  restaurantStatusLedMat: THREE.MeshStandardMaterial;
  upsLedMat: THREE.MeshStandardMaterial;
  upsMeter: DynamicCanvasTexture;
  phones: Record<ExtensionId, RealisticPhoneVisual>;
  cables: Record<ExtensionId | TrunkId, CableVisual>;
}

function addWall(
  parent: THREE.Group,
  mat: THREE.Material,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  height = 0.72,
  thickness = 0.07
): void {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, height, thickness), mat);
  mesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
  mesh.rotation.y = -Math.atan2(dz, dx);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function setLed(mat: THREE.MeshStandardMaterial, hex: number, intensity: number): void {
  mat.color.setHex(hex);
  mat.emissive.setHex(hex);
  mat.emissiveIntensity = intensity;
}

function createUpsMeterTexture(maxAnisotropy: number): DynamicCanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  const dyn: DynamicCanvasTexture = { canvas, ctx, texture, lastKey: '' };
  updateUpsMeter(dyn, true, 100, 0);
  return dyn;
}

function updateUpsMeter(
  dyn: DynamicCanvasTexture,
  gridOn: boolean,
  pct: number,
  activeLoadCount: number
): void {
  const key = `${gridOn}|${pct}|${activeLoadCount}`;
  if (dyn.lastKey === key) return;
  dyn.lastKey = key;

  const { ctx, canvas, texture } = dyn;
  ctx.fillStyle = '#09111f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = gridOn ? '#0ea5e9' : '#f59e0b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = gridOn ? '#38bdf8' : '#fbbf24';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(gridOn ? 'PLN : NORMAL' : 'PLN : PADAM!', 14, 12);

  ctx.fillStyle = pct > 25 ? '#4ade80' : '#ef4444';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(`BAT : ${pct}%`, 14, 48);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText(`BEBAN: ${activeLoadCount > 0 ? 'AKTIF' : 'SIAGA'}`, 14, 92);

  texture.needsUpdate = true;
}

// Gambar Kamar Hotel Terbaru: Twin beds on wood platform frames, full-width two-tier padded beige headboard, warm LED cove backlight strip, & central wood nightstand console
function buildGuestRoomFurniture(
  roomGroup: THREE.Group,
  isRoom201: boolean
): {
  lampMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  dndLedMat: THREE.MeshStandardMaterial;
} {
  const taupeWallMat = new THREE.MeshStandardMaterial({ color: 0x9b897b, roughness: 0.82 });
  const headboardMat = new THREE.MeshStandardMaterial({ color: 0x8d7969, roughness: 0.78 });
  const warmWoodMat = new THREE.MeshStandardMaterial({ color: 0x8b6245, roughness: 0.62 });
  const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
  const sheetTrimMat = new THREE.MeshStandardMaterial({
    color: isRoom201 ? 0xede9fe : 0xe0f2fe,
    roughness: 0.85,
  });

  // Back wall backdrop above headboard (like Gambar 1)
  const accentWall = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.42, 0.08), taupeWallMat);
  accentWall.position.set(0, 0.71, -1.86);
  accentWall.receiveShadow = true;
  roomGroup.add(accentWall);

  // Full-width two-tier padded upholstered headboard
  const hbLower = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.24, 0.11), headboardMat);
  hbLower.position.set(0, 0.44, -1.76);
  const hbUpper = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.24, 0.11), headboardMat);
  hbUpper.position.set(0, 0.70, -1.76);
  roomGroup.add(hbLower, hbUpper);

  // Warm LED cove light strip glowing upward behind headboard!
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.25,
  });
  const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.03, 0.04), lampMat);
  coveStrip.position.set(0, 0.835, -1.79);
  const lampLight = new THREE.PointLight(0xffd79a, 1.25, 4.6, 2);
  lampLight.position.set(0, 1.05, -1.45);
  roomGroup.add(coveStrip, lampLight);

  // Twin Wood Bed Platforms (Left & Right) + Central Recessed Wood Nightstand Console
  for (const sideX of [-0.74, 0.74]) {
    const platform = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.24, 1.88), warmWoodMat);
    platform.position.set(sideX, 0.12, -0.76);
    platform.castShadow = true;
    platform.receiveShadow = true;

    const mattress = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 1.80), sheetMat);
    mattress.position.set(sideX, 0.32, -0.76);
    mattress.castShadow = true;

    const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.05, 1.25), sheetTrimMat);
    duvet.position.set(sideX, 0.39, -0.46);

    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.11, 0.32), sheetMat);
    pillow.position.set(sideX, 0.44, -1.44);
    pillow.rotation.x = 0.22;

    roomGroup.add(platform, mattress, duvet, pillow);
  }

  // Central Recessed Wood Nightstand Console between the twin beds (top surface at y = 0.34, z = -1.25)
  const consoleTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.72), warmWoodMat);
  consoleTop.position.set(0, 0.315, -1.32);
  consoleTop.castShadow = true;
  consoleTop.receiveShadow = true;
  const consoleBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.30, 0.06), warmWoodMat);
  consoleBack.position.set(0, 0.15, -1.66);
  roomGroup.add(consoleTop, consoleBack);

  // Wall outlet & switch plates above central nightstand console (matching Gambar 1)
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 });
  for (let p = 0; p < 3; p++) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.02), plateMat);
    plate.position.set(-0.11 + p * 0.11, 0.44, -1.69);
    roomGroup.add(plate);
  }

  // DND Door Indicator Light on front pillar
  const dndLedMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    emissive: 0x166534,
    emissiveIntensity: 0.35,
  });
  const dndIndicator = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), dndLedMat);
  dndIndicator.position.set(-1.15, 0.76, -1.80);
  roomGroup.add(dndIndicator);

  return { lampMat, lampLight, dndLedMat };
}

function buildRestaurantFurniture(
  roomGroup: THREE.Group,
  maxAnisotropy: number
): {
  lampMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  statusLedMat: THREE.MeshStandardMaterial;
} {
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.52 });
  const marbleBarMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });

  // Host & Service Counter on left-back (holds phone 104 at local -0.95, 0.56, -0.55)
  const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 0.72), darkWoodMat);
  barBase.position.set(-0.95, 0.26, -0.55);
  barBase.castShadow = true;
  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.05, 0.78), marbleBarMat);
  barTop.position.set(-0.95, 0.54, -0.55);
  roomGroup.add(barBase, barTop);

  // Espresso / Kitchen Pass behind counter
  const espresso = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.34, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.25 })
  );
  espresso.position.set(-1.15, 0.74, -1.45);
  const kitchenPass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.50, 0.36), darkWoodMat);
  kitchenPass.position.set(-0.90, 0.25, -1.50);
  roomGroup.add(espresso, kitchenPass);

  const kitchenSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.16),
    new THREE.MeshBasicMaterial({
      map: createHardwareLabelTexture('SAMUDRA BISTRO', '#1e293b', '#fde68a', maxAnisotropy, 24),
    })
  );
  kitchenSign.position.set(-0.90, 0.90, -1.80);
  roomGroup.add(kitchenSign);

  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.9,
  });
  const kitchenLed = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), statusLedMat);
  kitchenLed.position.set(-0.35, 0.90, -1.78);
  roomGroup.add(kitchenLed);

  // Two Dining Tables with Chairs on right side
  const tableCoords: [number, number][] = [
    [0.75, -0.65],
    [0.75, 0.75],
  ];
  for (const [tx, tz] of tableCoords) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.42, 10), darkWoodMat);
    leg.position.set(tx, 0.21, tz);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 18), marbleBarMat);
    top.position.set(tx, 0.43, tz);
    top.castShadow = true;
    roomGroup.add(leg, top);

    const chairOffsets: [number, number][] = [
      [-0.56, 0],
      [0.56, 0],
      [0, -0.56],
      [0, 0.56],
    ];
    for (const [ox, oz] of chairOffsets) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), chairMat);
      seat.position.set(tx + ox, 0.14, tz + oz);
      roomGroup.add(seat);
    }
  }

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.15,
  });
  const p1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 14), lampMat);
  p1.position.set(0.75, 1.35, -0.65);
  const p2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 14), lampMat);
  p2.position.set(0.75, 1.35, 0.75);
  const light = new THREE.PointLight(0xffd08a, 1.25, 5.2, 2);
  light.position.set(0.55, 1.25, 0.05);
  roomGroup.add(p1, p2, light);

  return { lampMat, light, statusLedMat };
}

export function buildHotelCampus(
  isDark: boolean,
  maxAnisotropy: number
): HotelCampusVisual {
  const group = new THREE.Group();

  // Courtyard paved walkways & central cable trench bridge connecting all 7 separated rooms
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x1e293b : 0xcbd5e1,
    roughness: 0.85,
  });
  const cableRunway = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.04, 1.25), walkwayMat);
  cableRunway.position.set(0, -0.02, -1.02);
  cableRunway.receiveShadow = true;
  group.add(cableRunway);

  // Trunk cable bridge between Ruang PABX and Ruang Telko
  const trunkBridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.85), walkwayMat);
  trunkBridge.position.set(-2.5, -0.02, -4.45);
  trunkBridge.receiveShadow = true;
  group.add(trunkBridge);

  // Front Hotel Entrance Signboard (Spanduk Hotel Samudra)
  const bannerTex = createBannerTexture(
    HOTEL_BUILDING.pabxNumber,
    HOTEL_BUILDING.name,
    HOTEL_BUILDING.rackLocation,
    '#d97706',
    maxAnisotropy
  );
  const bannerStand = new THREE.Group();
  bannerStand.position.set(0, 0, 5.35);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 10), postMat);
  pL.position.set(-1.55, 0.36, 0);
  const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 10), postMat);
  pR.position.set(1.55, 0.36, 0);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.96, 0.07), [
    boardMat,
    boardMat,
    boardMat,
    boardMat,
    new THREE.MeshBasicMaterial({ map: bannerTex }),
    boardMat,
  ]);
  boardMesh.position.set(0, 0.78, 0.02);
  boardMesh.rotation.x = -0.32;
  boardMesh.castShadow = true;
  bannerStand.add(pL, pR, boardMesh);
  group.add(bannerStand);

  const roomPads = {} as HotelCampusVisual['roomPads'];
  const roomGroups = {} as Record<RoomId, THREE.Group>;

  for (const rId of ROOM_ORDER) {
    const cfg = ROOM_LAYOUTS[rId];
    const rGroup = new THREE.Group();
    rGroup.position.set(cfg.x, 0, cfg.z);

    const floorMat = new THREE.MeshStandardMaterial({
      color: isDark ? cfg.floorDark : cfg.floorLight,
      roughness: 0.82,
      metalness: 0.04,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(cfg.width, 0.14, cfg.depth), floorMat);
    slab.position.y = -0.07;
    slab.receiveShadow = true;
    rGroup.add(slab);

    // Selection halo around active separated room
    const activeBorderMat = new THREE.MeshBasicMaterial({
      color: cfg.accentHex,
      transparent: true,
      opacity: 0,
    });
    const border = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.width + 0.22, cfg.depth + 0.22),
      activeBorderMat
    );
    border.rotation.x = -Math.PI / 2;
    border.position.y = -0.135;
    rGroup.add(border);

    // Low cutaway perimeter walls with clear entry facing central cable walkway
    const wallMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x334155 : 0xf1f5f9,
      roughness: 0.65,
      metalness: 0.06,
    });
    const hw = cfg.width / 2 - 0.05;
    const hd = cfg.depth / 2 - 0.05;
    const isBackRow = cfg.z < 0;

    if (isBackRow) {
      addWall(rGroup, wallMat, -hw, -hd, hw, -hd, 0.76);
      addWall(rGroup, wallMat, -hw, -hd, -hw, hd, 0.76);
      addWall(rGroup, wallMat, hw, -hd, hw, hd, 0.76);
      // Front doorway facing cable runway
      addWall(rGroup, wallMat, -hw, hd, -0.55, hd, 0.56);
      addWall(rGroup, wallMat, 0.55, hd, hw, hd, 0.56);
    } else {
      addWall(rGroup, wallMat, -hw, -hd, -0.55, -hd, 0.62);
      addWall(rGroup, wallMat, 0.55, -hd, hw, -hd, 0.62);
      addWall(rGroup, wallMat, -hw, -hd, -hw, hd, 0.62);
      addWall(rGroup, wallMat, hw, -hd, hw, hd, 0.62);
      addWall(rGroup, wallMat, -hw, hd, hw, hd, 0.22); // low front sill so room interior stays visible
    }

    // Floor nameplate placed cleanly at entrance apron of each standalone room
    const fpTex = createFloorPlateTexture(cfg.title, cfg.subtitle, isDark, maxAnisotropy);
    const floorPlateMat = new THREE.MeshBasicMaterial({
      map: fpTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const fpMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.44), floorPlateMat);
    fpMesh.rotation.x = -Math.PI / 2;
    fpMesh.position.set(0, 0.015, isBackRow ? hd - 0.34 : hd - 0.32);
    rGroup.add(fpMesh);

    // Clickable room floor hit-box on Layer 1
    const roomHit = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.width, 0.16, cfg.depth),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    roomHit.position.y = -0.06;
    roomHit.layers.set(1);
    roomHit.userData = { roomId: rId };
    rGroup.add(roomHit);

    roomPads[rId] = {
      config: cfg,
      floorMat,
      wallMat,
      activeBorderMat,
      floorPlateMat,
    };
    roomGroups[rId] = rGroup;
    group.add(rGroup);
  }

  // 1. Ruang PABX -> Gambar 3 Modular Slate-Blue PABX Rack
  const pabxRack = buildModularPabxRack(maxAnisotropy);
  pabxRack.group.position.set(0, 0, -0.42);
  roomGroups.pabx.add(pabxRack.group);

  // 2. Ruang Telko / MDF -> Gambar 1 Twin Tall Steel MDF Racks
  const mdfRack = buildMdfSteelRack(maxAnisotropy);
  mdfRack.group.position.set(0, 0, -0.35);
  roomGroups.telco.add(mdfRack.group);

  // 3. Ruang UPS & Daya -> UPS Tower + Battery Bank + Inverter Meter
  const upsGroup = roomGroups.ups;
  const upsBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.36,
    metalness: 0.62,
  });
  const upsTower = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.64), upsBodyMat);
  upsTower.position.set(-0.42, 0.575, -0.45);
  upsTower.castShadow = true;
  const batteryBank = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.62), upsBodyMat);
  batteryBank.position.set(0.50, 0.46, -0.45);
  batteryBank.castShadow = true;

  const upsMeter = createUpsMeterTexture(maxAnisotropy);
  const upsMeterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.33),
    new THREE.MeshBasicMaterial({ map: upsMeter.texture })
  );
  upsMeterScreen.position.set(-0.42, 0.86, -0.125);

  const upsLedMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 0.5,
  });
  const upsLedBar = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.06, 0.03), upsLedMat);
  upsLedBar.position.set(-0.42, 0.62, -0.12);

  const batLbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.14),
    new THREE.MeshBasicMaterial({
      map: createHardwareLabelTexture('BANK BATERAI 48V', '#0f172a', '#93c5fd', maxAnisotropy, 22),
    })
  );
  batLbl.position.set(0.50, 0.72, -0.135);
  upsGroup.add(upsTower, batteryBank, upsMeterScreen, upsLedBar, batLbl);

  // 4. Bilik 101 · Resepsionis -> Gambar 4 Luxury Backlit Marble Lobby + Coiled Phone 101
  const lobby = buildReceptionLobbyInterior(maxAnisotropy);
  roomGroups['101'].add(lobby.group);

  const phones = {} as Record<ExtensionId, RealisticPhoneVisual>;

  phones['101'] = buildRealisticPhone('101', ROOM_LAYOUTS['101'].accentHex, maxAnisotropy, 1.15);
  phones['101'].rootGroup.position.set(0.95, 0.59, -0.35);
  roomGroups['101'].add(phones['101'].rootGroup);

  // 5. Bilik 102 · Kamar 201 (phone seated cleanly on central wood console between twin beds)
  const r201 = buildGuestRoomFurniture(roomGroups['102'], true);
  phones['102'] = buildRealisticPhone('102', ROOM_LAYOUTS['102'].accentHex, maxAnisotropy, 1.02);
  phones['102'].rootGroup.position.set(0, 0.34, -1.25);
  roomGroups['102'].add(phones['102'].rootGroup);

  // 6. Bilik 103 · Kamar 202 (phone seated cleanly on central wood console between twin beds)
  const r202 = buildGuestRoomFurniture(roomGroups['103'], false);
  phones['103'] = buildRealisticPhone('103', ROOM_LAYOUTS['103'].accentHex, maxAnisotropy, 1.02);
  phones['103'].rootGroup.position.set(0, 0.34, -1.25);
  roomGroups['103'].add(phones['103'].rootGroup);

  // 7. Bilik 104 · Restoran
  const rest = buildRestaurantFurniture(roomGroups['104'], maxAnisotropy);
  phones['104'] = buildRealisticPhone('104', ROOM_LAYOUTS['104'].accentHex, maxAnisotropy, 1.15);
  phones['104'].rootGroup.position.set(-0.95, 0.565, -0.55);
  roomGroups['104'].add(phones['104'].rootGroup);

  // 8. Non-Crossing Orthogonal Cables connecting separated rooms
  const cables = {} as Record<ExtensionId | TrunkId, CableVisual>;

  cables['101'] = buildOrthogonalCable(
    '101',
    [
      [-5.45, 0.42, -4.25],
      [-5.45, 0.03, -4.25],
      [-5.45, 0.03, -0.65],
      [-5.35, 0.03, -0.65],
      [-5.35, 0.03, 2.45],
      [-5.35, 0.59, 2.45],
    ],
    [-5.65, 0.028, 0.25],
    maxAnisotropy
  );

  cables['102'] = buildOrthogonalCable(
    '102',
    [
      [-5.15, 0.42, -4.25],
      [-5.15, 0.03, -4.25],
      [-5.15, 0.03, -0.90],
      [-2.10, 0.03, -0.90],
      [-2.10, 0.03, 1.55],
      [-2.10, 0.34, 1.55],
    ],
    [-2.40, 0.028, 0.25],
    maxAnisotropy
  );

  cables['103'] = buildOrthogonalCable(
    '103',
    [
      [-4.85, 0.42, -4.25],
      [-4.85, 0.03, -4.25],
      [-4.85, 0.03, -1.15],
      [2.10, 0.03, -1.15],
      [2.10, 0.03, 1.55],
      [2.10, 0.34, 1.55],
    ],
    [1.80, 0.028, 0.25],
    maxAnisotropy
  );

  cables['104'] = buildOrthogonalCable(
    '104',
    [
      [-4.55, 0.42, -4.25],
      [-4.55, 0.03, -4.25],
      [-4.55, 0.03, -1.40],
      [5.35, 0.03, -1.40],
      [5.35, 0.03, 2.25],
      [5.35, 0.56, 2.25],
    ],
    [5.05, 0.028, 0.25],
    maxAnisotropy
  );

  // Trunk cables across the walkway bridge between Ruang PABX (-4.2) and Ruang Telko/MDF (0.0)
  cables.T1 = buildOrthogonalCable(
    'T1',
    [
      [-4.22, 0.65, -4.35],
      [-4.05, 0.03, -4.35],
      [-0.14, 0.03, -4.35],
      [-0.14, 0.16, -4.25],
    ],
    [-2.5, 0.028, -4.20],
    maxAnisotropy
  );

  cables.T2 = buildOrthogonalCable(
    'T2',
    [
      [-4.22, 0.65, -4.65],
      [-4.05, 0.03, -4.65],
      [0.14, 0.03, -4.65],
      [0.14, 0.03, -4.25],
      [0.14, 0.16, -4.25],
    ],
    [-2.5, 0.028, -4.82],
    maxAnisotropy
  );

  for (const key of [...EXTENSION_IDS, ...TRUNK_IDS]) {
    group.add(cables[key].group);
  }

  return {
    group,
    roomPads,
    pabxRack,
    mdfRack,
    lobby,
    room201LampMat: r201.lampMat,
    room201LampLight: r201.lampLight,
    room201DndLedMat: r201.dndLedMat,
    room202LampMat: r202.lampMat,
    room202LampLight: r202.lampLight,
    room202DndLedMat: r202.dndLedMat,
    restaurantLampMat: rest.lampMat,
    restaurantLight: rest.light,
    restaurantStatusLedMat: rest.statusLedMat,
    upsLedMat,
    upsMeter,
    phones,
    cables,
  };
}

export function updateHotelTheme(
  vis: HotelCampusVisual,
  isDark: boolean,
  maxAnisotropy: number
): void {
  for (const rId of ROOM_ORDER) {
    const pad = vis.roomPads[rId];
    pad.floorMat.color.set(isDark ? pad.config.floorDark : pad.config.floorLight);
    pad.wallMat.color.setHex(isDark ? 0x334155 : 0xf1f5f9);
    const oldTex = pad.floorPlateMat.map;
    pad.floorPlateMat.map = createFloorPlateTexture(
      pad.config.title,
      pad.config.subtitle,
      isDark,
      maxAnisotropy
    );
    pad.floorPlateMat.needsUpdate = true;
    oldTex?.dispose();
  }
}

export function updateHotelCampusVisual(
  vis: HotelCampusVisual,
  state: SimulationState,
  elapsed: number,
  timeStr: string
): void {
  const { features } = state;
  const pabxOnline =
    features.pabxPowerSwitchOn && (features.gridPowerOn || features.upsBatteryPct > 0);

  // Room selection border halos
  for (const rId of ROOM_ORDER) {
    vis.roomPads[rId].activeBorderMat.opacity = state.selectedRoom === rId ? 0.68 : 0;
  }

  // Count active calls & used trunks
  let activeExts = 0;
  let hasRinging = false;
  let hasHold = false;
  for (const extId of EXTENSION_IDS) {
    const s = state.extensions[extId].status;
    if (s !== 'idle' && s !== 'offline') activeExts++;
    if (s === 'ringing' || s === 'calling') hasRinging = true;
    if (s === 'hold') hasHold = true;
  }
  const usedTrunks = TRUNK_IDS.filter(
    (t) => state.trunks[t].status !== 'idle' && state.trunks[t].status !== 'fault'
  ).length;

  // Rack power switch & LCD
  vis.pabxRack.powerSwitchMesh.rotation.x = features.pabxPowerSwitchOn ? -0.25 : 0.25;
  if (pabxOnline) {
    setLed(vis.pabxRack.powerLedMat, 0x22c55e, 1.0);
    setLed(vis.pabxRack.cpuLedMat, 0x22c55e, 0.9);
    updateRackLcdTexture(
      vis.pabxRack.rackLcd,
      state.pabxNumber,
      state.buildingName,
      timeStr,
      Math.ceil(activeExts / 2),
      usedTrunks
    );
  } else {
    setLed(vis.pabxRack.powerLedMat, 0x334155, 0.05);
    setLed(vis.pabxRack.cpuLedMat, 0xef4444, 0.4);
    updateRackLcdTexture(vis.pabxRack.rackLcd, state.pabxNumber, 'PABX MATI', timeStr, 0, 0);
  }

  // IVR & MOH LEDs
  if (pabxOnline && activeExts > 0) {
    setLed(vis.pabxRack.ivrLedMat, 0x38bdf8, Math.sin(elapsed * 8) > 0 ? 1.3 : 0.2);
  } else {
    setLed(vis.pabxRack.ivrLedMat, 0x166534, pabxOnline ? 0.25 : 0.02);
  }
  setLed(vis.pabxRack.mohLedMat, hasHold ? 0xfacc15 : 0x166534, hasHold ? 1.3 : pabxOnline ? 0.25 : 0.02);

  // UPS status & meter
  updateUpsMeter(vis.upsMeter, features.gridPowerOn, features.upsBatteryPct, activeExts);
  if (!features.gridPowerOn && features.upsBatteryPct > 0) {
    setLed(vis.upsLedMat, 0xf59e0b, 1.35); // Battery backup mode!
  } else if (features.upsBatteryPct === 0 && !features.gridPowerOn) {
    setLed(vis.upsLedMat, 0xef4444, 0.8);
  } else if (activeExts > 0 || usedTrunks > 0) {
    setLed(vis.upsLedMat, hasRinging ? 0xf59e0b : 0x0ea5e9, 1.2);
  } else {
    setLed(vis.upsLedMat, 0x22c55e, 0.45);
  }

  // Interactive Room Features: Lobby lights + bell bounce
  vis.lobby.lightMat.emissiveIntensity = features.lobbyLightsOn ? 1.35 : 0.08;
  vis.lobby.lobbyPointLight.intensity = features.lobbyLightsOn ? 1.7 : 0.15;
  const sinceBell = (Date.now() - features.bellTriggeredAt) / 1000;
  if (sinceBell >= 0 && sinceBell < 0.7) {
    vis.lobby.bellCap.position.y = 0.605 + Math.abs(Math.sin(sinceBell * 24)) * 0.03 * (1 - sinceBell / 0.7);
  } else {
    vis.lobby.bellCap.position.y = 0.605;
  }

  // Interactive Room Features: Kamar 201 & 202 lights + DND LEDs
  vis.room201LampMat.emissiveIntensity = features.room201LightOn ? 1.15 : 0.05;
  vis.room201LampLight.intensity = features.room201LightOn ? 1.05 : 0.05;
  setLed(vis.room201DndLedMat, features.room201Dnd ? 0xef4444 : 0x166534, features.room201Dnd ? 1.3 : 0.25);

  vis.room202LampMat.emissiveIntensity = features.room202LightOn ? 1.15 : 0.05;
  vis.room202LampLight.intensity = features.room202LightOn ? 1.05 : 0.05;
  setLed(vis.room202DndLedMat, features.room202Dnd ? 0xef4444 : 0x166534, features.room202Dnd ? 1.3 : 0.25);

  // Interactive Room Features: Restoran lights & busy status
  vis.restaurantLampMat.emissiveIntensity = features.restaurantLightsOn ? 1.2 : 0.05;
  vis.restaurantLight.intensity = features.restaurantLightsOn ? 1.3 : 0.1;
  setLed(
    vis.restaurantStatusLedMat,
    features.restaurantBusy ? 0xf59e0b : 0x22c55e,
    1.1
  );

  // Update each extension phone, FXS LED, and cable
  for (const extId of EXTENSION_IDS) {
    const ext = state.extensions[extId];
    const phone = vis.phones[extId];
    const meta = EXTENSION_STATUS_META[ext.status];
    const blinkScale = meta.blink ? (Math.sin(elapsed * 9) > 0 ? 1.3 : 0.2) : 1.0;
    const ledIntensity = ext.status === 'idle' || ext.status === 'offline' ? 0.3 : 1.25 * blinkScale;

    setLed(vis.pabxRack.fxsLedMats[extId], meta.threeColor, ledIntensity);
    setLed(phone.ledMat, meta.threeColor, ledIntensity);

    const ringMat = phone.selectionRing.material as THREE.MeshBasicMaterial;
    ringMat.opacity = state.selectedExt === extId ? 0.9 : 0;

    // Lift & tilt handset when active (unless offline/idle)
    const lifted = ext.status !== 'idle' && ext.status !== 'offline';
    const targetY = lifted ? 0.235 : 0.148;
    const targetRotZ = lifted ? 0.32 : 0;
    const targetRotX = lifted ? -0.25 : 0;
    phone.handsetGroup.position.y += (targetY - phone.handsetGroup.position.y) * 0.22;
    phone.handsetGroup.rotation.z += (targetRotZ - phone.handsetGroup.rotation.z) * 0.22;
    phone.handsetGroup.rotation.x += (targetRotX - phone.handsetGroup.rotation.x) * 0.22;

    // Vibration when ringing
    if (ext.status === 'ringing') {
      phone.bodyGroup.position.x = Math.sin(elapsed * 42) * 0.011;
      phone.bodyGroup.rotation.z = Math.cos(elapsed * 42) * 0.035;
    } else {
      phone.bodyGroup.position.x = 0;
      phone.bodyGroup.rotation.z = 0;
    }

    updatePhoneScreenTexture(
      phone.screen,
      extId,
      meta.shortLabel,
      meta.hex,
      ext.dialBuffer || (ext.peerId ? `-> ${ext.peerId}` : '')
    );

    let flowMode: 'none' | 'forward' | 'reverse' | 'bidirectional' | 'hold' = 'none';
    if (ext.status === 'connected') flowMode = 'bidirectional';
    else if (ext.status === 'calling' || ext.status === 'dialing') flowMode = 'reverse';
    else if (ext.status === 'ringing') flowMode = 'forward';
    else if (ext.status === 'hold') flowMode = 'hold';

    updateCableVisual(
      vis.cables[extId],
      elapsed,
      ext.status === 'idle' || ext.status === 'offline' ? null : meta.threeColor,
      meta.blink,
      flowMode
    );
  }

  // Update trunks (FXO LEDs, MDF LEDs, and T1/T2 cables)
  for (const tId of TRUNK_IDS) {
    const trunk = state.trunks[tId];
    const tMeta = TRUNK_STATUS_META[trunk.status];
    const blinkScale = tMeta.blink ? (Math.sin(elapsed * 9) > 0 ? 1.3 : 0.2) : 1.0;
    const ledIntensity = trunk.status === 'idle' ? 0.35 : 1.25 * blinkScale;

    setLed(vis.pabxRack.fxoLedMats[tId], tMeta.threeColor, ledIntensity);
    setLed(vis.mdfRack.telcoLedMats[tId], tMeta.threeColor, ledIntensity);

    let flowMode: 'none' | 'forward' | 'reverse' | 'bidirectional' | 'hold' = 'none';
    if (trunk.status === 'connected') flowMode = 'bidirectional';
    else if (trunk.status === 'outbound') flowMode = 'forward';
    else if (trunk.status === 'ringing') flowMode = 'reverse';
    else if (trunk.status === 'hold') flowMode = 'hold';

    updateCableVisual(
      vis.cables[tId],
      elapsed,
      trunk.status === 'idle' ? null : tMeta.threeColor,
      tMeta.blink,
      flowMode
    );
  }
}

export function disposeHotelCampus(vis: HotelCampusVisual): void {
  vis.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshBasicMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      }
    }
  });
}
