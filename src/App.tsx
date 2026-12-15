import { useCallback, useEffect, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { EXTENSION_STATUS_META, ROOM_LAYOUTS } from './data/buildings';
import { usePabxSimulation } from './engine/usePabxSimulation';
import { PabxViewport } from './scene/PabxViewport';
import { CameraPreset, ExtensionId, RoomId } from './types/pabx';

export default function App() {
  const {
    state,
    stateRef,
    selectRoom,
    selectExtension,
    setAutoAnswer,
    pressDigit,
    backspaceDigit,
    startCall,
    answerExtension,
    toggleHold,
    enterTransferMode,
    hangupExtension,
    simulateIncomingPstn,
    triggerReceptionBell,
    toggleLobbyLights,
    sendWakeupCall,
    toggleRoomLight,
    toggleRoomDnd,
    quickDial,
    toggleRestaurantLights,
    toggleRestaurantBusy,
    togglePabxPower,
    toggleGridPower,
    toggleTrunkT1Fault,
    clearLogs,
  } = usePabxSimulation();

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('all');
  const [presetTrigger, setPresetTrigger] = useState(0);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setPresetTrigger((n) => n + 1);
  }, []);

  const handleSelectRoom = useCallback(
    (roomId: RoomId) => {
      selectRoom(roomId);
      setCameraPreset(roomId);
      setPresetTrigger((n) => n + 1);
    },
    [selectRoom]
  );

  const handleSelectExtension = useCallback(
    (extId: ExtensionId) => {
      selectExtension(extId);
    },
    [selectExtension]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if ((target as HTMLInputElement).type !== 'checkbox') return;
      }

      if (/^[0-9*#]$/.test(e.key)) {
        e.preventDefault();
        pressDigit(e.key);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        backspaceDigit();
        return;
      }

      if (e.key === 'Enter') {
        if (tag === 'BUTTON') return;
        e.preventDefault();
        startCall();
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        hangupExtension();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [backspaceDigit, hangupExtension, pressDigit, startCall]);

  const activeRoom = ROOM_LAYOUTS[state.selectedRoom];
  const legendStatuses: (keyof typeof EXTENSION_STATUS_META)[] = [
    'idle',
    'dialing',
    'ringing',
    'connected',
    'hold',
    'busy',
  ];

  return (
    <div className="flex flex-col lg:flex-row w-full min-h-screen lg:h-screen lg:overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <main className="relative w-full h-[52vh] min-h-[320px] lg:h-full lg:flex-1 overflow-hidden">
        <PabxViewport
          stateRef={stateRef}
          cameraPreset={cameraPreset}
          presetTrigger={presetTrigger}
          isDark={isDark}
          onSelectRoom={handleSelectRoom}
          onSelectExtension={handleSelectExtension}
        />

        {/* Viewport Top Header */}
        <div className="pointer-events-none absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 z-10">
          <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-sm text-xs">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: activeRoom.accentHex }}
              aria-hidden="true"
            />
            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
              PABX {state.pabxNumber} · {state.buildingName}
            </span>
            <span aria-hidden="true" className="text-slate-400">
              ·
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeRoom.title}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-800 shadow-sm text-[11px] text-slate-600 dark:text-slate-300">
            {legendStatuses.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: EXTENSION_STATUS_META[s].hex }}
                  aria-hidden="true"
                />
                <span>{EXTENSION_STATUS_META[s].label}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="pointer-events-none hidden md:block absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-md bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
          Seret untuk memutar · Gulir untuk zoom · Klik ruangan atau pesawat telepon
        </div>
      </main>

      <ControlPanel
        state={state}
        cameraPreset={cameraPreset}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onSelectRoom={selectRoom}
        onSelectExtension={handleSelectExtension}
        onSelectCameraPreset={handleSelectCameraPreset}
        onPressDigit={pressDigit}
        onBackspace={backspaceDigit}
        onStartCall={startCall}
        onAnswer={() => answerExtension()}
        onToggleHold={toggleHold}
        onEnterTransfer={enterTransferMode}
        onHangup={hangupExtension}
        onIncomingPstn={simulateIncomingPstn}
        onSetAutoAnswer={setAutoAnswer}
        onTriggerBell={triggerReceptionBell}
        onToggleLobbyLights={toggleLobbyLights}
        onSendWakeupCall={sendWakeupCall}
        onToggleRoomLight={toggleRoomLight}
        onToggleRoomDnd={toggleRoomDnd}
        onQuickDial={quickDial}
        onToggleRestaurantLights={toggleRestaurantLights}
        onToggleRestaurantBusy={toggleRestaurantBusy}
        onTogglePabxPower={togglePabxPower}
        onToggleGridPower={toggleGridPower}
        onToggleTrunkT1Fault={toggleTrunkT1Fault}
        onClearLogs={clearLogs}
      />
    </div>
  );
}
