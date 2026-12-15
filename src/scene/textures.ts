import * as THREE from 'three';

export interface DynamicCanvasTexture {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  lastKey: string;
}

export function createBannerTexture(
  pabxNumber: number,
  name: string,
  rackLocation: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  // Crisp slate signboard
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top accent bar
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, canvas.width, 12);

  // Border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  // PABX badge block
  ctx.fillStyle = accentHex;
  ctx.fillRect(20, 28, 118, 88);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PABX', 79, 54);
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.fillText(String(pabxNumber), 79, 92);

  // Building title
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(name, 156, 56, 336);

  // Rack location subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Rak: ${rackLocation}`, 156, 98, 336);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createFloorPlateTexture(
  title: string,
  subtitle: string | null,
  isDark: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = subtitle ? 112 : 84;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.90)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = isDark ? '#f1f5f9' : '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, canvas.width / 2, subtitle ? 38 : canvas.height / 2, canvas.width - 24);

  if (subtitle) {
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(subtitle, canvas.width / 2, 78, canvas.width - 24);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createCableLabelTexture(
  label: string,
  colorHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 64);

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 122, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 34);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createRackLcdTexture(maxAnisotropy: number): DynamicCanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const dyn: DynamicCanvasTexture = {
    canvas,
    ctx,
    texture,
    lastKey: '',
  };
  updateRackLcdTexture(dyn, 1, 'PABX', '00:00:00', 0, 0);
  return dyn;
}

export function updateRackLcdTexture(
  dyn: DynamicCanvasTexture,
  pabxNumber: number,
  buildingName: string,
  timeStr: string,
  activeCalls: number,
  usedTrunks: number
): void {
  const key = `${pabxNumber}|${timeStr}|${activeCalls}|${usedTrunks}`;
  if (dyn.lastKey === key) return;
  dyn.lastKey = key;

  const { ctx, canvas, texture } = dyn;
  // Backlit industrial green-teal LCD
  ctx.fillStyle = '#062c24';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = '#5eead4';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`PABX ${pabxNumber}`, 12, 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#99f6e4';
  ctx.fillText(timeStr, canvas.width - 12, 10);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ccfbf1';
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(buildingName, 12, 38, canvas.width - 24);

  ctx.fillStyle = '#2dd4bf';
  ctx.fillRect(12, 66, canvas.width - 24, 2);

  ctx.font = '700 17px "JetBrains Mono", monospace';
  ctx.fillStyle = activeCalls > 0 ? '#fde047' : '#5eead4';
  ctx.fillText(`AKTIF : ${activeCalls}`, 12, 76);

  ctx.fillStyle = usedTrunks > 0 ? '#fb923c' : '#5eead4';
  ctx.fillText(`TRUNK : ${usedTrunks}/2`, 12, 100);

  texture.needsUpdate = true;
}

export function createPhoneScreenTexture(maxAnisotropy: number): DynamicCanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const dyn: DynamicCanvasTexture = {
    canvas,
    ctx,
    texture,
    lastKey: '',
  };
  updatePhoneScreenTexture(dyn, '101', 'SIAGA', '#22c55e', '');
  return dyn;
}

export function updatePhoneScreenTexture(
  dyn: DynamicCanvasTexture,
  extId: string,
  statusShort: string,
  accentHex: string,
  dialDigits: string
): void {
  const key = `${extId}|${statusShort}|${accentHex}|${dialDigits}`;
  if (dyn.lastKey === key) return;
  dyn.lastKey = key;

  const { ctx, canvas, texture } = dyn;
  ctx.fillStyle = '#091526';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(extId, 12, 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = accentHex;
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(statusShort, canvas.width - 12, 14);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 24px "JetBrains Mono", monospace';
  const bottomLine = dialDigits ? dialDigits.slice(-10) : '---';
  ctx.fillText(bottomLine, 12, 54, canvas.width - 24);

  texture.needsUpdate = true;
}

export function createHardwareLabelTexture(
  text: string,
  bgHex: string,
  textHex: string,
  maxAnisotropy: number,
  fontSize = 24
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = textHex;
  ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 12, canvas.height / 2, canvas.width - 24);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createMarbleTexture(
  baseHex: string,
  veinHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural stone veining
  ctx.strokeStyle = veinHex;
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    let x = (i * 47) % canvas.width;
    let y = 0;
    ctx.moveTo(x, y);
    for (let step = 1; step <= 8; step++) {
      x += Math.sin(i * 1.7 + step * 0.9) * 32;
      y = (step / 8) * canvas.height;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

