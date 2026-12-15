import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOM_LAYOUTS } from '../data/buildings';
import { CameraPreset, ExtensionId, RoomId, SimulationState } from '../types/pabx';
import {
  buildHotelCampus,
  disposeHotelCampus,
  HotelCampusVisual,
  updateHotelCampusVisual,
  updateHotelTheme,
} from './buildingBuilder';

interface PabxViewportProps {
  stateRef: React.MutableRefObject<SimulationState>;
  cameraPreset: CameraPreset;
  presetTrigger: number;
  isDark: boolean;
  onSelectRoom: (roomId: RoomId) => void;
  onSelectExtension: (extId: ExtensionId) => void;
}

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function getPresetTargets(
  preset: CameraPreset,
  aspect = 1.2
): { pos: [number, number, number]; look: [number, number, number] } {
  if (preset === 'all') {
    const distScale = aspect < 1.3 ? Math.min(1.55, 1.3 / Math.max(aspect, 0.65)) : 1.0;
    return {
      pos: [0, 12.6 * distScale, 13.8 * distScale],
      look: [0, 0, -0.35],
    };
  }

  const room = ROOM_LAYOUTS[preset];
  if (preset === 'pabx') {
    return { pos: [room.x + 0.55, 2.15, room.z + 2.75], look: [room.x + 0.12, 0.74, room.z - 0.38] };
  }
  if (preset === 'telco') {
    return { pos: [room.x + 0.35, 2.3, room.z + 2.7], look: [room.x, 0.75, room.z - 0.35] };
  }
  if (preset === 'ups') {
    return { pos: [room.x - 0.3, 2.1, room.z + 2.5], look: [room.x, 0.55, room.z - 0.35] };
  }
  if (preset === '101') {
    // Frame the luxury backlit marble hotel reception lobby (Gambar 4 angle!)
    return { pos: [room.x - 1.35, 2.25, room.z + 3.25], look: [room.x + 0.15, 0.55, room.z - 0.55] };
  }
  if (preset === '102' || preset === '103') {
    return { pos: [room.x + 0.12, 2.05, room.z + 2.75], look: [room.x, 0.46, room.z - 0.95] };
  }
  // Restaurant 104
  return { pos: [room.x + 0.4, 2.75, room.z + 3.35], look: [room.x, 0.4, room.z - 0.25] };
}

export const PabxViewport: React.FC<PabxViewportProps> = ({
  stateRef,
  cameraPreset,
  presetTrigger,
  isDark,
  onSelectRoom,
  onSelectExtension,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const callbacksRef = useRef({ onSelectRoom, onSelectExtension });
  callbacksRef.current = { onSelectRoom, onSelectExtension };

  const themeRef = useRef(isDark);
  themeRef.current = isDark;

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    campus: HotelCampusVisual;
    plazaMat: THREE.MeshStandardMaterial;
    maxAnisotropy: number;
    transition: {
      active: boolean;
      pos: THREE.Vector3;
      look: THREE.Vector3;
    };
  } | null>(null);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const { pos, look } = getPresetTargets(cameraPreset, refs.camera.aspect);
    refs.transition.pos.set(pos[0], pos[1], pos[2]);
    refs.transition.look.set(look[0], look[1], look[2]);
    refs.transition.active = true;
  }, [cameraPreset, presetTrigger]);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const bgHex = isDark ? 0x0b1120 : 0xeef2f6;
    refs.scene.background = new THREE.Color(bgHex);
    refs.scene.fog = new THREE.FogExp2(bgHex, 0.014);
    refs.plazaMat.color.setHex(isDark ? 0x111827 : 0xdce3ec);
    updateHotelTheme(refs.campus, isDark, refs.maxAnisotropy);
  }, [isDark]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    const initialBg = themeRef.current ? 0x0b1120 : 0xeef2f6;
    scene.background = new THREE.Color(initialBg);
    scene.fog = new THREE.FogExp2(initialBg, 0.014);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 160);
    const initTarget = getPresetTargets('all', width / height);
    camera.position.set(...initTarget.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 1.4;
    controls.maxDistance = 32;
    controls.target.set(...initTarget.look);
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.3);
    keyLight.position.set(10, 16, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.4);
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    const plazaMat = new THREE.MeshStandardMaterial({
      color: themeRef.current ? 0x111827 : 0xdce3ec,
      roughness: 0.92,
      metalness: 0.02,
    });
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), plazaMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = -0.145;
    plaza.receiveShadow = true;
    scene.add(plaza);

    const gridHelper = new THREE.GridHelper(40, 40, 0x64748b, 0x475569);
    gridHelper.position.y = -0.14;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.15;
    scene.add(gridHelper);

    const campus = buildHotelCampus(themeRef.current, maxAnisotropy);
    scene.add(campus.group);

    const transition = {
      active: false,
      pos: new THREE.Vector3(...initTarget.pos),
      look: new THREE.Vector3(...initTarget.look),
    };

    const onControlStart = () => {
      transition.active = false;
    };
    controls.addEventListener('start', onControlStart);

    sceneRefs.current = {
      scene,
      camera,
      controls,
      renderer,
      campus,
      plazaMat,
      maxAnisotropy,
      transition,
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      if (hits.length === 0) return;

      const phoneHit = hits.find((h) => h.object.userData?.extId);
      if (phoneHit) {
        const { extId } = phoneHit.object.userData as { extId: ExtensionId };
        callbacksRef.current.onSelectExtension(extId);
        return;
      }

      const roomHit = hits.find((h) => h.object.userData?.roomId);
      if (roomHit) {
        const { roomId } = roomHit.object.userData as { roomId: RoomId };
        callbacksRef.current.onSelectRoom(roomId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 60) return;
      lastHoverCheck = now;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 200);
      const h = Math.max(Math.floor(entry.contentRect.height), 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      if (transition.active) {
        _targetPos.copy(transition.pos);
        _targetLook.copy(transition.look);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 6.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 6.5, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 6.5, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.5, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.5, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.5, delta);

        if (
          camera.position.distanceTo(_targetPos) < 0.03 &&
          controls.target.distanceTo(_targetLook) < 0.03
        ) {
          camera.position.copy(_targetPos);
          controls.target.copy(_targetLook);
          transition.active = false;
        }
      }

      controls.update();

      const nowStr = new Date().toTimeString().slice(0, 8);
      updateHotelCampusVisual(campus, stateRef.current, elapsed, nowStr);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      disposeHotelCampus(campus);
      plaza.geometry.dispose();
      plazaMat.dispose();
      gridHelper.geometry.dispose();
      (gridHelper.material as THREE.Material).dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, [stateRef]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={mountRef} className="w-full h-full touch-none" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Konteks WebGL 3D Terhenti
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Peramban menangguhkan tampilan 3D sementara. Muat ulang halaman jika tampilan tidak pulih otomatis.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
