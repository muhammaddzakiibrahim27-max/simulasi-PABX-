import * as THREE from 'three';
import { EXTENSION_IDS, TRUNK_IDS } from '../data/buildings';
import { ExtensionId, TrunkId } from '../types/pabx';
import {
  createHardwareLabelTexture,
  createMarbleTexture,
  createPhoneScreenTexture,
  createRackLcdTexture,
  DynamicCanvasTexture,
} from './textures';

export interface RealisticPhoneVisual {
  extId: ExtensionId;
  rootGroup: THREE.Group;
  bodyGroup: THREE.Group;
  handsetGroup: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  screen: DynamicCanvasTexture;
  selectionRing: THREE.Mesh;
}

export interface RealisticPabxRackVisual {
  group: THREE.Group;
  rackLcd: DynamicCanvasTexture;
  powerSwitchMesh: THREE.Mesh;
  powerLedMat: THREE.MeshStandardMaterial;
  cpuLedMat: THREE.MeshStandardMaterial;
  ivrLedMat: THREE.MeshStandardMaterial;
  mohLedMat: THREE.MeshStandardMaterial;
  fxsLedMats: Record<ExtensionId, THREE.MeshStandardMaterial>;
  fxoLedMats: Record<TrunkId, THREE.MeshStandardMaterial>;
}

export interface RealisticMdfVisual {
  group: THREE.Group;
  telcoLedMats: Record<TrunkId, THREE.MeshStandardMaterial>;
}

function createLedMat(hex = 0x166534): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
  });
}

// Gambar 2: Realistic coiled-cord desk telephone with 3x4 raised keypad, cradle & helical cord
export function buildRealisticPhone(
  extId: ExtensionId,
  accentHex: string,
  maxAnisotropy: number,
  scale = 1.0
): RealisticPhoneVisual {
  const rootGroup = new THREE.Group();
  rootGroup.scale.setScalar(scale);

  const bodyGroup = new THREE.Group();

  const glossBodyMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.22,
    metalness: 0.18,
  });
  const matteFaceMat = new THREE.MeshStandardMaterial({
    color: 0x262a33,
    roughness: 0.72,
    metalness: 0.08,
  });
  const keycapMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.45,
    metalness: 0.12,
  });

  // Main angled chassis base (wedge profile via ExtrudeGeometry)
  const baseShape = new THREE.Shape();
  baseShape.moveTo(-0.14, 0);
  baseShape.lineTo(0.15, 0);
  baseShape.lineTo(0.15, 0.035);
  baseShape.lineTo(-0.08, 0.11);
  baseShape.lineTo(-0.14, 0.11);
  baseShape.closePath();

  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  baseGeo.translate(0, 0, -0.12);
  baseGeo.rotateY(-Math.PI / 2); // face front (+Z)
  const chassis = new THREE.Mesh(baseGeo, glossBodyMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Textured keypad bezel
  const keypadDeck = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.16), matteFaceMat);
  keypadDeck.position.set(0, 0.068, 0.045);
  keypadDeck.rotation.x = 0.31;
  bodyGroup.add(keypadDeck);

  // 3x4 tactile raised buttons
  const keyGeo = new THREE.BoxGeometry(0.032, 0.014, 0.024);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const btn = new THREE.Mesh(keyGeo, keycapMat);
      const lx = (col - 1) * 0.044;
      const lz = (row - 1.5) * 0.031;
      btn.position.set(lx, 0.076 - lz * 0.31, 0.046 + lz * 0.94);
      btn.rotation.x = 0.31;
      bodyGroup.add(btn);
    }
  }

  // Silver extension designation plate below keypad (like Gambar 2)
  const plateTex = createHardwareLabelTexture(`EXT ${extId}`, '#e2e8f0', '#0f172a', maxAnisotropy, 28);
  const namePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.12, 0.028),
    new THREE.MeshBasicMaterial({ map: plateTex })
  );
  namePlate.position.set(0, 0.046, 0.122);
  namePlate.rotation.x = -Math.PI / 2 + 0.31;
  bodyGroup.add(namePlate);

  // Mini backlit LCD display mounted cleanly above the keypad for live status readability
  const screen = createPhoneScreenTexture(maxAnisotropy);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.065),
    new THREE.MeshBasicMaterial({ map: screen.texture })
  );
  screenMesh.position.set(0, 0.118, -0.042);
  screenMesh.rotation.x = -0.35;
  bodyGroup.add(screenMesh);

  // Status LED lamp above keypad
  const ledMat = createLedMat(0x166534);
  const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), ledMat);
  statusLed.position.set(0.088, 0.115, -0.02);
  bodyGroup.add(statusLed);

  // Cradle forks behind top edge
  const forkGeo = new THREE.BoxGeometry(0.028, 0.045, 0.04);
  const forkL = new THREE.Mesh(forkGeo, glossBodyMat);
  forkL.position.set(-0.06, 0.125, -0.095);
  const forkR = new THREE.Mesh(forkGeo, glossBodyMat);
  forkR.position.set(0.06, 0.125, -0.095);
  bodyGroup.add(forkL, forkR);

  // Helical coiled spiral cord on the left side (TubeGeometry along a 3D helix!)
  const coilPoints: THREE.Vector3[] = [];
  const coilTurns = 11;
  const steps = 88;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * coilTurns * Math.PI * 2;
    // Sag arc from phone side (-0.13, 0.06, 0.03) looping out & up to handset left cup (-0.12, 0.145, -0.095)
    const arcX = -0.145 - Math.sin(t * Math.PI) * 0.055;
    const arcY = 0.055 + t * 0.085 - Math.sin(t * Math.PI) * 0.045;
    const arcZ = 0.03 - t * 0.125;
    const r = 0.014;
    coilPoints.push(
      new THREE.Vector3(
        arcX + Math.cos(angle) * r,
        arcY + Math.sin(angle) * r * 0.65,
        arcZ + Math.sin(angle) * r * 0.65
      )
    );
  }
  const coilCurve = new THREE.CatmullRomCurve3(coilPoints);
  const coilGeo = new THREE.TubeGeometry(coilCurve, 72, 0.0045, 6, false);
  const coilMesh = new THREE.Mesh(coilGeo, glossBodyMat);
  bodyGroup.add(coilMesh);

  // Sculpted ergonomic Handset (pivoted horizontally across cradle)
  const handsetGroup = new THREE.Group();
  handsetGroup.position.set(0, 0.148, -0.095);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.026, 0.042), glossBodyMat);
  bridge.position.y = 0.012;
  bridge.castShadow = true;

  const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.042, 14), glossBodyMat);
  earCup.position.set(-0.095, -0.008, 0);
  earCup.rotation.z = 0.25;
  earCup.castShadow = true;

  const mouthCup = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.042, 14), glossBodyMat);
  mouthCup.position.set(0.095, -0.008, 0);
  mouthCup.rotation.z = -0.25;
  mouthCup.castShadow = true;

  handsetGroup.add(bridge, earCup, mouthCup);
  bodyGroup.add(handsetGroup);

  rootGroup.add(bodyGroup);

  // Desk selection halo ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const selectionRing = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.26, 28), ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.006;
  rootGroup.add(selectionRing);

  // Clickable proxy hit-box on Layer 1
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.55, 0.72),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBox.position.set(0, 0.16, 0);
  hitBox.layers.set(1);
  hitBox.userData = { roomId: extId, extId };
  rootGroup.add(hitBox);

  return {
    extId,
    rootGroup,
    bodyGroup,
    handsetGroup,
    ledMat,
    screen,
    selectionRing,
  };
}

// Gambar PABX Terbaru: Open-door industrial telecom blade chassis with vertical cards, ejector latches, yellow fiber/trunk patch cords, & perforated right door
export function buildModularPabxRack(maxAnisotropy: number): RealisticPabxRackVisual {
  const group = new THREE.Group();

  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0x263244,
    roughness: 0.42,
    metalness: 0.65,
  });
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x161e2b,
    roughness: 0.48,
    metalness: 0.4,
  });
  const bladeFaceMat = new THREE.MeshStandardMaterial({
    color: 0xdce2e8, // Crisp light gray-ivory vertical blades
    roughness: 0.45,
    metalness: 0.18,
  });
  const latchMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.1,
  });
  const darkPortMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.5,
    metalness: 0.2,
  });

  // Main dark steel cabinet housing
  const cabinetBox = new THREE.Mesh(new THREE.BoxGeometry(1.74, 1.24, 0.68), cabinetMat);
  cabinetBox.position.set(0, 0.64, -0.02);
  cabinetBox.castShadow = true;
  cabinetBox.receiveShadow = true;
  group.add(cabinetBox);

  // Overhead cable comb fingers along top front
  for (let c = 0; c < 11; c++) {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.07, 0.10), cabinetMat);
    finger.position.set(-0.70 + c * 0.14, 1.29, 0.25);
    group.add(finger);
  }

  // Bottom dark bezel with latch & green FAN STATUS LED
  const bottomBezel = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.12, 0.04), chassisDarkMat);
  bottomBezel.position.set(0, 0.11, 0.33);
  group.add(bottomBezel);

  const fanLedMat = createLedMat(0x22c55e);
  const fanLed = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), fanLedMat);
  fanLed.position.set(0.42, 0.11, 0.355);
  group.add(fanLed);

  const fanLabel = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.032),
    new THREE.MeshBasicMaterial({
      map: createHardwareLabelTexture('FAN STATUS', '#161e2b', '#cbd5e1', maxAnisotropy, 22),
    })
  );
  fanLabel.position.set(0.42, 0.14, 0.352);
  group.add(fanLabel);

  // Recessed interior bay containing 14 vertical blades
  const bayBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.94, 0.04), chassisDarkMat);
  bayBack.position.set(0, 0.68, 0.305);
  group.add(bayBack);

  const bladeHeaders = [
    'PWX',
    'TSS',
    'APM',
    'PV4',
    'PV4',
    'FXO',
    'FXS',
    'FXS',
    'FXS',
    'FXS',
    'IVR',
    'MOH',
    'xSL',
    'PWX',
  ];

  const fxsLedMats = {} as Record<ExtensionId, THREE.MeshStandardMaterial>;
  const fxoLedMats = {} as Record<TrunkId, THREE.MeshStandardMaterial>;
  let powerLedMat = createLedMat(0x22c55e);
  let cpuLedMat = createLedMat(0x22c55e);
  let ivrLedMat = createLedMat(0x166534);
  let mohLedMat = createLedMat(0x166534);

  const bladeCount = bladeHeaders.length;
  const bladeWidth = 1.54 / bladeCount;
  const startX = -0.77 + bladeWidth / 2;

  bladeHeaders.forEach((code, i) => {
    const bx = startX + i * bladeWidth;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(bladeWidth - 0.008, 0.88, 0.03),
      bladeFaceMat
    );
    blade.position.set(bx, 0.68, 0.325);
    group.add(blade);

    // Top & Bottom white ejector levers (characteristic of Gambar 2!)
    const topLatch = new THREE.Mesh(new THREE.BoxGeometry(bladeWidth * 0.55, 0.055, 0.032), latchMat);
    topLatch.position.set(bx, 1.07, 0.345);
    const botLatch = new THREE.Mesh(new THREE.BoxGeometry(bladeWidth * 0.55, 0.055, 0.032), latchMat);
    botLatch.position.set(bx, 0.29, 0.345);
    group.add(topLatch, botLatch);

    // Header strip at top of blade
    const hdr = new THREE.Mesh(
      new THREE.PlaneGeometry(bladeWidth * 0.85, 0.035),
      new THREE.MeshBasicMaterial({
        map: createHardwareLabelTexture(code, '#334155', '#f8fafc', maxAnisotropy, 24),
      })
    );
    hdr.position.set(bx, 1.135, 0.342);
    group.add(hdr);

    // Blade-specific functional hardware & LEDs
    if (i === 0) {
      // Left PWX power blade
      powerLedMat = createLedMat(0x22c55e);
      for (let l = 0; l < 4; l++) {
        const lMat = l === 0 ? powerLedMat : createLedMat(0x22c55e);
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), lMat);
        led.position.set(bx - 0.01, 0.94 - l * 0.065, 0.344);
        group.add(led);
      }
    } else if (code === 'APM') {
      // Controller / Optical uplink blade with blue LC connectors & yellow fiber patch cords
      cpuLedMat = createLedMat(0x22c55e);
      const runLed = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), cpuLedMat);
      runLed.position.set(bx, 0.96, 0.344);
      group.add(runLed);

      const sfpMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
      const sfp1 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.035), sfpMat);
      sfp1.position.set(bx, 0.80, 0.355);
      const sfp2 = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.045, 0.035), sfpMat);
      sfp2.position.set(bx, 0.74, 0.355);
      group.add(sfp1, sfp2);

      // Yellow fiber patch cords curving out from blue connectors to lower-left tray
      const cordMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
      for (let c = 0; c < 2; c++) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(bx, 0.80 - c * 0.06, 0.37),
          new THREE.Vector3(bx - 0.05, 0.62 - c * 0.05, 0.43),
          new THREE.Vector3(bx - 0.25, 0.42 - c * 0.04, 0.42),
          new THREE.Vector3(-0.84, 0.28 - c * 0.03, 0.38),
        ]);
        const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.009, 6, false), cordMat);
        group.add(cord);
      }

      // COM & ETH RJ45 ports
      for (let p = 0; p < 2; p++) {
        const port = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 0.025), darkPortMat);
        port.position.set(bx, 0.56 - p * 0.075, 0.344);
        group.add(port);
      }
    } else if (code === 'FXO') {
      // Trunk Loop Start FXO Blade (T1 & T2)
      TRUNK_IDS.forEach((tId, idx) => {
        const jy = 0.58 - idx * 0.11;
        const rj = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.025), darkPortMat);
        rj.position.set(bx, jy, 0.344);
        const lMat = createLedMat();
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), lMat);
        led.position.set(bx, jy + 0.045, 0.346);
        group.add(rj, led);
        fxoLedMats[tId] = lMat;
      });
    } else if (code === 'FXS') {
      // 4 FXS Blades -> 101, 102, 103, 104
      const extIndex = i - 6;
      const extId = EXTENSION_IDS[extIndex];
      if (extId) {
        const rj = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.025), darkPortMat);
        rj.position.set(bx, 0.54, 0.344);
        const lMat = createLedMat();
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), lMat);
        led.position.set(bx, 0.86, 0.346);
        const portLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), lMat);
        portLed.position.set(bx, 0.60, 0.346);
        group.add(rj, led, portLed);
        fxsLedMats[extId] = lMat;
      }
    } else if (code === 'IVR') {
      ivrLedMat = createLedMat(0x166534);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), ivrLedMat);
      led.position.set(bx, 0.86, 0.346);
      group.add(led);
    } else if (code === 'MOH') {
      mohLedMat = createLedMat(0x166534);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), mohLedMat);
      led.position.set(bx, 0.86, 0.346);
      group.add(led);
    } else {
      // Other status LEDs on PV4/xSL/right PWX blades
      for (let d = 0; d < 4; d++) {
        const led = new THREE.Mesh(
          new THREE.SphereGeometry(0.01, 6, 6),
          createLedMat(d === 0 ? 0x22c55e : 0x166534)
        );
        led.position.set(bx, 0.94 - d * 0.06, 0.344);
        group.add(led);
      }
    }
  });

  // Physical Power Rocker Switch (on left PWX blade)
  const powerSwitchMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.036, 0.058, 0.026),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 })
  );
  powerSwitchMesh.position.set(startX, 0.50, 0.352);
  powerSwitchMesh.rotation.x = -0.25;
  group.add(powerSwitchMesh);

  // Open Swung-Out Perforated Mesh Door on Right Side (matching Gambar 2!)
  const openDoorGroup = new THREE.Group();
  openDoorGroup.position.set(0.86, 0.64, 0.32);
  openDoorGroup.rotation.y = 0.52; // Swung open toward viewer-right

  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.04), cabinetMat);
  doorFrameTop.position.set(0.43, 0.58, 0);
  const doorFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.04), cabinetMat);
  doorFrameBot.position.set(0.43, -0.58, 0);
  const doorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.20, 0.04), cabinetMat);
  doorFrameL.position.set(0.02, 0, 0);
  const doorFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.20, 0.04), cabinetMat);
  doorFrameR.position.set(0.84, 0, 0);

  // Perforated honeycomb mesh screen inside door frame
  const meshCanvas = document.createElement('canvas');
  meshCanvas.width = 128;
  meshCanvas.height = 128;
  const mctx = meshCanvas.getContext('2d')!;
  mctx.fillStyle = '#0f172a';
  mctx.fillRect(0, 0, 128, 128);
  mctx.fillStyle = '#94a3b8';
  for (let y = 4; y < 128; y += 8) {
    for (let x = 4; x < 128; x += 8) {
      mctx.beginPath();
      mctx.arc(x + ((y / 8) % 2) * 4, y, 2.2, 0, Math.PI * 2);
      mctx.fill();
    }
  }
  const meshTex = new THREE.CanvasTexture(meshCanvas);
  meshTex.wrapS = THREE.RepeatWrapping;
  meshTex.wrapT = THREE.RepeatWrapping;
  meshTex.repeat.set(6, 8);

  const doorScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 1.12),
    new THREE.MeshBasicMaterial({
      map: meshTex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  doorScreen.position.set(0.43, 0, 0);
  openDoorGroup.add(doorFrameTop, doorFrameBot, doorFrameL, doorFrameR, doorScreen);
  group.add(openDoorGroup);

  // Live LCD Status Monitor mounted cleanly atop the cabinet
  const lcdBezel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.36, 0.16), cabinetMat);
  lcdBezel.position.set(0, 1.48, 0.04);
  group.add(lcdBezel);

  const rackLcd = createRackLcdTexture(maxAnisotropy);
  const lcdFront = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.30),
    new THREE.MeshBasicMaterial({ map: rackLcd.texture })
  );
  lcdFront.position.set(0, 1.48, 0.125);
  group.add(lcdFront);

  const lcdTop = new THREE.Mesh(
    new THREE.PlaneGeometry(1.04, 0.44),
    new THREE.MeshBasicMaterial({ map: rackLcd.texture })
  );
  lcdTop.position.set(0, 1.68, -0.02);
  lcdTop.rotation.x = -Math.PI / 3;
  group.add(lcdTop);

  return {
    group,
    rackLcd,
    powerSwitchMesh,
    powerLedMat,
    cpuLedMat,
    ivrLedMat,
    mohLedMat,
    fxsLedMats,
    fxoLedMats,
  };
}

// Gambar 1: Twin Tall Galvanized Steel MDF Racks with Vertical Krone Termination Strips & Guide Rings
export function buildMdfSteelRack(maxAnisotropy: number): RealisticMdfVisual {
  const group = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.34,
    metalness: 0.78,
  });
  const kroneIvoryMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.6,
    metalness: 0.12,
  });
  const contactBrassMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.3,
    metalness: 0.85,
  });

  // Build twin open steel MDF frames (left & right bays like Gambar 1)
  const bayOffsets = [-0.55, 0.55];
  for (const bx of bayOffsets) {
    const bay = new THREE.Group();
    bay.position.x = bx;

    // 4 upright open steel posts
    const postGeo = new THREE.BoxGeometry(0.04, 1.58, 0.04);
    const posts: [number, number][] = [
      [-0.32, -0.22],
      [0.32, -0.22],
      [-0.32, 0.22],
      [0.32, 0.22],
    ];
    for (const [px, pz] of posts) {
      const p = new THREE.Mesh(postGeo, steelMat);
      p.position.set(px, 0.79, pz);
      p.castShadow = true;
      bay.add(p);
    }

    // Top & bottom & mid horizontal frame rails
    for (const ry of [0.03, 0.78, 1.56]) {
      const barF = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.035), steelMat);
      barF.position.set(0, ry, 0.22);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.035), steelMat);
      barB.position.set(0, ry, -0.22);
      const barL = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.46), steelMat);
      barL.position.set(-0.32, ry, 0);
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.46), steelMat);
      barR.position.set(0.32, ry, 0);
      bay.add(barF, barB, barL, barR);
    }

    // Twin vertical Krone mounting channels inside each bay
    for (const cx of [-0.12, 0.12]) {
      const channel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.44, 0.05), steelMat);
      channel.position.set(cx, 0.79, 0.02);
      bay.add(channel);

      // Stacked Krone LSA-PLUS punch-down terminal strips
      for (let s = 0; s < 10; s++) {
        const sy = 0.20 + s * 0.125;
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.06), kroneIvoryMat);
        block.position.set(cx, sy, 0.07);
        bay.add(block);

        const pinBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.02), contactBrassMat);
        pinBar.position.set(cx, sy, 0.105);
        bay.add(pinBar);
      }
    }

    // Lateral jumper cable guide rings (like Gambar 1 right frame)
    for (let g = 0; g < 4; g++) {
      const gy = 0.30 + g * 0.34;
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12), steelMat);
      ringL.position.set(-0.26, gy, 0.14);
      ringL.rotation.y = Math.PI / 2;
      const ringR = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12), steelMat);
      ringR.position.set(0.26, gy, 0.14);
      ringR.rotation.y = Math.PI / 2;
      bay.add(ringL, ringR);
    }

    group.add(bay);
  }

  // Central PSTN Demarcation Node Box between/in front of twin racks
  const pstnBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.24, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.4 })
  );
  pstnBox.position.set(0, 0.22, 0.22);
  pstnBox.castShadow = true;
  group.add(pstnBox);

  const pstnLbl = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.10),
    new THREE.MeshBasicMaterial({
      map: createHardwareLabelTexture('NODE PSTN (T1/T2)', '#0f172a', '#f8fafc', maxAnisotropy, 22),
    })
  );
  pstnLbl.position.set(0, 0.27, 0.305);
  group.add(pstnLbl);

  const telcoLedMats = {} as Record<TrunkId, THREE.MeshStandardMaterial>;
  TRUNK_IDS.forEach((tId, idx) => {
    const lMat = createLedMat();
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 10), lMat);
    led.position.set(-0.14 + idx * 0.28, 0.16, 0.305);
    group.add(led);
    telcoLedMats[tId] = lMat;
  });

  return { group, telcoLedMats };
}

// Gambar 4: Luxury Hotel Reception Lobby (Backlit Marble Counter, Stone Wall, Chandelier, Lounge Seating, Brass Bell)
export interface ReceptionLobbyVisual {
  group: THREE.Group;
  lightMat: THREE.MeshStandardMaterial;
  lobbyPointLight: THREE.PointLight;
  bellCap: THREE.Mesh;
}

export function buildReceptionLobbyInterior(
  maxAnisotropy: number
): ReceptionLobbyVisual {
  const group = new THREE.Group();

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x2a1d17,
    roughness: 0.55,
    metalness: 0.08,
  });
  const marbleTex = createMarbleTexture('#d6cfc4', '#786e63', maxAnisotropy);
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.28,
    metalness: 0.05,
  });
  const darkGraniteMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    roughness: 0.25,
    metalness: 0.12,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0xa68973,
    roughness: 0.62,
    metalness: 0.04,
  });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });

  // Back marble feature wall & dark architectural pillars (Gambar 4 right-center)
  const featureWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 0.12), marbleMat);
  featureWall.position.set(0.55, 0.675, -1.78);
  featureWall.receiveShadow = true;
  group.add(featureWall);

  // Dark espresso architectural pillar
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.42, 0.28), darkWoodMat);
  pillar.position.set(-0.72, 0.71, -1.45);
  pillar.castShadow = true;
  group.add(pillar);

  // Wood louver vertical screen on left lounge backdrop
  for (let s = 0; s < 7; s++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.32, 0.08), darkWoodMat);
    slat.position.set(-1.68 + s * 0.13, 0.66, -1.78);
    group.add(slat);
  }

  // Backlit Marble Reception Counter (Gambar 4 hero counter)
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.54, 0.62), marbleMat);
  counterBase.position.set(0.55, 0.27, -0.35);
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 0.72), darkGraniteMat);
  counterTop.position.set(0.55, 0.56, -0.35);
  counterTop.castShadow = true;

  // Warm LED under-glow strip under the granite counter lip
  const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.025, 0.66), lightMat);
  ledStrip.position.set(0.55, 0.525, -0.35);

  group.add(counterBase, counterTop, ledStrip);

  // Brass Reception Bell sitting on counter left of phone
  const bellBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.065, 0.02, 16),
    new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.4 })
  );
  bellBase.position.set(0.05, 0.60, -0.25);
  const bellCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.85 })
  );
  bellCap.position.set(0.05, 0.605, -0.25);
  group.add(bellBase, bellCap);

  // Hanging Cluster Chandelier above counter (Gambar 4 warm gold drops)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.35), darkWoodMat);
  canopy.position.set(0.55, 1.56, -0.35);
  group.add(canopy);
  for (let d = 0; d < 8; d++) {
    const dx = 0.1 + (d % 4) * 0.3;
    const dz = d < 4 ? -0.44 : -0.26;
    const dropLen = 0.22 + ((d * 7) % 3) * 0.1;
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.004, dropLen, 6),
      darkGraniteMat
    );
    cord.position.set(dx, 1.54 - dropLen / 2, dz);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 8), lightMat);
    bulb.position.set(dx, 1.54 - dropLen - 0.045, dz);
    group.add(cord, bulb);
  }

  // Lounge Seating Corner (Sofa + 2 Armchairs + Coffee Tables on left, like Gambar 4)
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.44), leatherMat);
  sofaSeat.position.set(-1.12, 0.14, -1.25);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.12), leatherMat);
  sofaBack.position.set(-1.12, 0.36, -1.42);
  group.add(sofaSeat, sofaBack);

  const chairCoords: [number, number, number][] = [
    [-1.25, -0.32, 0.4],
    [-0.68, -0.32, -0.4],
  ];
  for (const [cx, cz, rotY] of chairCoords) {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz);
    ch.rotation.y = rotY;
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.20, 0.20, 14), leatherMat);
    seat.position.y = 0.13;
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.24, 14, 1, true, Math.PI * 0.7, Math.PI * 1.6),
      leatherMat
    );
    back.position.y = 0.32;
    ch.add(seat, back);
    group.add(ch);
  }

  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.18, 0.22, 14), darkGraniteMat);
  table.position.set(-1.05, 0.11, -0.78);
  group.add(table);

  // Warm ambient lobby PointLight (toggled by Lampu Lobi feature)
  const lobbyPointLight = new THREE.PointLight(0xffd28a, 1.6, 5.5, 2);
  lobbyPointLight.position.set(0.45, 1.25, -0.35);
  group.add(lobbyPointLight);

  return { group, lightMat, lobbyPointLight, bellCap };
}
