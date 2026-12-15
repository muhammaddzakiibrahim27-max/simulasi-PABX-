import * as THREE from 'three';
import { CABLE_BASE_COLORS, CABLE_BASE_HEX } from '../data/buildings';
import { ExtensionId, TrunkId } from '../types/pabx';
import { createCableLabelTexture } from './textures';

export interface CableVisual {
  id: ExtensionId | TrunkId;
  group: THREE.Group;
  material: THREE.MeshStandardMaterial;
  waypoints: THREE.Vector3[];
  segmentLengths: number[];
  totalLength: number;
  particles: THREE.Mesh[];
  particleMat: THREE.MeshBasicMaterial;
}

const _tmpVec = new THREE.Vector3();

function samplePolyline(
  waypoints: THREE.Vector3[],
  segmentLengths: number[],
  totalLength: number,
  t: number,
  out: THREE.Vector3
): void {
  const clamped = ((t % 1) + 1) % 1;
  let dist = clamped * totalLength;
  for (let i = 0; i < segmentLengths.length; i++) {
    const segLen = segmentLengths[i];
    if (dist <= segLen || i === segmentLengths.length - 1) {
      const alpha = segLen > 0 ? dist / segLen : 0;
      out.lerpVectors(waypoints[i], waypoints[i + 1], alpha);
      return;
    }
    dist -= segLen;
  }
}

export function buildOrthogonalCable(
  id: ExtensionId | TrunkId,
  rawPoints: [number, number, number][],
  labelPos: [number, number, number],
  maxAnisotropy: number
): CableVisual {
  const group = new THREE.Group();
  const baseColor = CABLE_BASE_COLORS[id];
  const material = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: 0.08,
    roughness: 0.4,
    metalness: 0.25,
  });

  const radius = id.startsWith('T') ? 0.022 : 0.019;
  const waypoints = rawPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const segmentLengths: number[] = [];
  let totalLength = 0;

  const yAxis = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    segmentLengths.push(len);
    totalLength += len;

    if (len > 0.001) {
      const cylGeo = new THREE.CylinderGeometry(radius, radius, len, 8);
      const cyl = new THREE.Mesh(cylGeo, material);
      cyl.position.copy(a).add(b).multiplyScalar(0.5);
      cyl.quaternion.setFromUnitVectors(yAxis, dir.clone().normalize());
      cyl.receiveShadow = true;
      group.add(cyl);
    }

    // Crisp elbow joint sphere at interior bend corners
    if (i > 0) {
      const elbowGeo = new THREE.SphereGeometry(radius * 1.15, 8, 8);
      const elbow = new THREE.Mesh(elbowGeo, material);
      elbow.position.copy(a);
      group.add(elbow);
    }
  }

  // Floor cable label plaque (PRD V1)
  const labelTex = createCableLabelTexture(id, CABLE_BASE_HEX[id], maxAnisotropy);
  const labelGeo = new THREE.PlaneGeometry(0.24, 0.12);
  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTex,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const labelMesh = new THREE.Mesh(labelGeo, labelMat);
  labelMesh.rotation.x = -Math.PI / 2;
  labelMesh.position.set(labelPos[0], labelPos[1], labelPos[2]);
  group.add(labelMesh);

  // Signal flow spheres (up to 4 particles per cable, reused with zero GC)
  const particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particleGeo = new THREE.SphereGeometry(0.036, 10, 10);
  const particles: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(particleGeo, particleMat);
    p.visible = false;
    group.add(p);
    particles.push(p);
  }

  return {
    id,
    group,
    material,
    waypoints,
    segmentLengths,
    totalLength,
    particles,
    particleMat,
  };
}

export function updateCableVisual(
  cable: CableVisual,
  elapsed: number,
  activeStatusColor: number | null,
  isBlinking: boolean,
  flowMode: 'none' | 'forward' | 'reverse' | 'bidirectional' | 'hold'
): void {
  const baseColor = CABLE_BASE_COLORS[cable.id];

  if (activeStatusColor === null) {
    cable.material.color.setHex(baseColor);
    cable.material.emissive.setHex(baseColor);
    cable.material.emissiveIntensity = 0.08;
    for (let i = 0; i < cable.particles.length; i++) {
      cable.particles[i].visible = false;
    }
    return;
  }

  const blinkFactor = isBlinking ? (Math.sin(elapsed * 9) > 0 ? 1.0 : 0.22) : 1.0;
  cable.material.color.setHex(activeStatusColor);
  cable.material.emissive.setHex(activeStatusColor);
  cable.material.emissiveIntensity = 0.55 * blinkFactor + 0.15;
  cable.particleMat.color.setHex(activeStatusColor);

  if (flowMode === 'none') {
    for (let i = 0; i < cable.particles.length; i++) {
      cable.particles[i].visible = false;
    }
    return;
  }

  if (flowMode === 'hold') {
    // Gentle stationary pulse near rack end while on hold
    const pulse = 0.75 + 0.25 * Math.sin(elapsed * 3.5);
    for (let i = 0; i < cable.particles.length; i++) {
      const p = cable.particles[i];
      if (i < 2) {
        p.visible = true;
        samplePolyline(cable.waypoints, cable.segmentLengths, cable.totalLength, 0.15 + i * 0.2, _tmpVec);
        p.position.copy(_tmpVec);
        p.position.y += 0.015;
        p.scale.setScalar(pulse);
      } else {
        p.visible = false;
      }
    }
    return;
  }

  const speed = 0.45;
  for (let i = 0; i < cable.particles.length; i++) {
    const p = cable.particles[i];
    p.visible = true;
    p.scale.setScalar(1.0);
    const offset = i / cable.particles.length;
    let t: number;
    if (flowMode === 'bidirectional') {
      t = i % 2 === 0 ? elapsed * speed + offset : 1 - (elapsed * speed + offset);
    } else if (flowMode === 'reverse') {
      t = 1 - (elapsed * speed + offset);
    } else {
      t = elapsed * speed + offset;
    }
    samplePolyline(cable.waypoints, cable.segmentLengths, cable.totalLength, t, _tmpVec);
    p.position.copy(_tmpVec);
    p.position.y += 0.015;
  }
}
