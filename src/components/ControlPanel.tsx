import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BatteryCharging,
  Bell,
  Camera,
  Delete,
  Lightbulb,
  Moon,
  Pause,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Play,
  Power,
  ShieldAlert,
  Sun,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  CABLE_BASE_HEX,
  EXTENSION_IDS,
  EXTENSION_STATUS_META,
  ROOM_LAYOUTS,
  TRUNK_IDS,
  TRUNK_STATUS_META,
} from '../data/buildings';
import { formatDuration } from '../engine/usePabxSimulation';
import { CameraPreset, ExtensionId, RoomId, SimulationState } from '../types/pabx';

interface ControlPanelProps {
  state: SimulationState;
  cameraPreset: CameraPreset;
  isDark: boolean;
  onToggleTheme: () => void;
  onSelectRoom: (roomId: RoomId) => void;
  onSelectExtension: (extId: ExtensionId) => void;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  onPressDigit: (digit: string) => void;
  onBackspace: () => void;
  onStartCall: () => void;
  onAnswer: () => void;
  onToggleHold: () => void;
  onEnterTransfer: () => void;
  onHangup: () => void;
  onIncomingPstn: () => void;
  onSetAutoAnswer: (enabled: boolean) => void;
  onTriggerBell: () => void;
  onToggleLobbyLights: () => void;
  onSendWakeupCall: (target: '102' | '103') => void;
  onToggleRoomLight: (extId: '102' | '103') => void;
  onToggleRoomDnd: (extId: '102' | '103') => void;
  onQuickDial: (fromExt: ExtensionId, toExt: ExtensionId) => void;
  onToggleRestaurantLights: () => void;
  onToggleRestaurantBusy: () => void;
  onTogglePabxPower: () => void;
  onToggleGridPower: () => void;
  onToggleTrunkT1Fault: () => void;
  onClearLogs: () => void;
}

const CAMERA_ITEMS: { id: CameraPreset; label: string }[] = [
  { id: 'all', label: 'Semua ruangan' },
  { id: '101', label: '101 Resepsionis' },
  { id: '102', label: '102 Kamar 201' },
  { id: '103', label: '103 Kamar 202' },
  { id: '104', label: '104 Restoran' },
  { id: 'pabx', label: 'Ruang PABX' },
  { id: 'telco', label: 'Ruang Telko/MDF' },
  { id: 'ups', label: 'Ruang UPS' },
];

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

export const ControlPanel: React.FC<ControlPanelProps> = ({
  state,
  cameraPreset,
  isDark,
  onToggleTheme,
  onSelectRoom,
  onSelectExtension,
  onSelectCameraPreset,
  onPressDigit,
  onBackspace,
  onStartCall,
  onAnswer,
  onToggleHold,
  onEnterTransfer,
  onHangup,
  onIncomingPstn,
  onSetAutoAnswer,
  onTriggerBell,
  onToggleLobbyLights,
  onSendWakeupCall,
  onToggleRoomLight,
  onToggleRoomDnd,
  onQuickDial,
  onToggleRestaurantLights,
  onToggleRestaurantBusy,
  onTogglePabxPower,
  onToggleGridPower,
  onToggleTrunkT1Fault,
  onClearLogs,
}) => {
  const selectedExtId = state.selectedExt;
  const selectedExt = state.extensions[selectedExtId];
  const extMeta = EXTENSION_STATUS_META[selectedExt.status];
  const activeRoomCfg = ROOM_LAYOUTS[state.selectedRoom];
  const { features } = state;
  const pabxOnline =
    features.pabxPowerSwitchOn && (features.gridPowerOn || features.upsBatteryPct > 0);

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const hasConnected = EXTENSION_IDS.some((id) => {
      const s = state.extensions[id].status;
      return s === 'connected' || s === 'hold';
    });
    if (!hasConnected) return;
    const iv = window.setInterval(() => setNowTick(Date.now()), 500);
    return () => window.clearInterval(iv);
  }, [state.extensions]);

  const canDial =
    pabxOnline &&
    (selectedExt.status === 'idle' ||
      selectedExt.status === 'dialing' ||
      (selectedExt.transferMode &&
        (selectedExt.status === 'connected' || selectedExt.status === 'hold')));

  const canCall =
    pabxOnline &&
    (selectedExt.status === 'idle' ||
      selectedExt.status === 'dialing' ||
      selectedExt.transferMode);

  const canAnswer = pabxOnline && selectedExt.status === 'ringing';
  const canHold =
    pabxOnline && (selectedExt.status === 'connected' || selectedExt.status === 'hold');
  const canTransfer =
    pabxOnline && (selectedExt.status === 'connected' || selectedExt.status === 'hold');
  const canHangup = selectedExt.status !== 'idle' && selectedExt.status !== 'offline';

  const callTimerStr =
    selectedExt.connectedAt &&
    (selectedExt.status === 'connected' || selectedExt.status === 'hold')
      ? formatDuration(nowTick - selectedExt.connectedAt)
      : null;

  return (
    <aside
      aria-label="Panel Kendali Simulator PABX"
      className="flex flex-col w-full lg:w-[410px] xl:w-[436px] shrink-0 h-auto lg:h-full bg-white dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 overflow-y-auto thin-scroll"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="min-w-0">
          <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 truncate">
            Simulator PABX 3D · Hotel Samudra
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            7 Ruangan Terpisah · Rak {state.rackLocation}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          title={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
          aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* 1. Sudut Kamera & Ruangan Terpisah */}
        <section aria-labelledby="sec-kamera">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <h2
                id="sec-kamera"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Ruangan & Sudut Kamera
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Klik untuk fokus
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {CAMERA_ITEMS.map((item) => {
              const active = cameraPreset === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectCameraPreset(item.id);
                    if (item.id !== 'all') onSelectRoom(item.id);
                  }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium text-left truncate border transition-colors min-h-[36px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    active
                      ? 'bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-600'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Fitur Interaktif Ruangan Terpilih */}
        <section
          aria-labelledby="sec-fitur-ruang"
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="sec-fitur-ruang"
              className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate"
            >
              Fitur Ruangan · {activeRoomCfg.title}
            </h2>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              {activeRoomCfg.subtitle}
            </span>
          </div>

          {state.selectedRoom === '101' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onTriggerBell}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Bel Resepsionis</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleLobbyLights}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                  <span>{features.lobbyLightsOn ? 'Redupkan Lobi' : 'Nyalakan Lobi'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSendWakeupCall('102')}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Wake-up Call 201
                </button>
                <button
                  type="button"
                  onClick={() => onSendWakeupCall('103')}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Wake-up Call 202
                </button>
              </div>
            </div>
          )}

          {(state.selectedRoom === '102' || state.selectedRoom === '103') && (() => {
            const roomExt = state.selectedRoom;
            const lightOn =
              roomExt === '102' ? features.room201LightOn : features.room202LightOn;
            const dndOn = roomExt === '102' ? features.room201Dnd : features.room202Dnd;
            return (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleRoomLight(roomExt)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                    <span>{lightOn ? 'Matikan Lampu' : 'Nyalakan Lampu'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleRoomDnd(roomExt)}
                    className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      dndOn
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>{dndOn ? 'DND Aktif' : 'Mode DND'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onQuickDial(roomExt, '101')}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium"
                  >
                    Panggil Resepsionis
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickDial(roomExt, '104')}
                    className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium"
                  >
                    Layanan Kamar (104)
                  </button>
                </div>
              </div>
            );
          })()}

          {state.selectedRoom === '104' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleRestaurantLights}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                  <span>{features.restaurantLightsOn ? 'Lampu Terang' : 'Lampu Redup'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleRestaurantBusy}
                  className={`inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold ${
                    features.restaurantBusy
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Utensils className="w-3.5 h-3.5" />
                  <span>{features.restaurantBusy ? 'Dapur Sibuk' : 'Dapur Normal'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onQuickDial('104', '102')}
                className="w-full min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium"
              >
                Antar Pesanan → Hubungi Kamar 201 (102)
              </button>
            </div>
          )}

          {state.selectedRoom === 'pabx' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onTogglePabxPower}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  features.pabxPowerSwitchOn
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>
                  Saklar Daya PABX: {features.pabxPowerSwitchOn ? 'ON (Menyala)' : 'OFF (Mati)'}
                </span>
              </button>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Modul terpasang: CPU/VOIP · FXO (T1–T2) · FXS (101–104) · IVR · Musik Tunggu
              </p>
            </div>
          )}

          {state.selectedRoom === 'telco' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onToggleTrunkT1Fault}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                  features.trunkT1Fault
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  {features.trunkT1Fault
                    ? 'Pulihkan Jalur Trunk T1'
                    : 'Simulasikan Gangguan Trunk T1'}
                </span>
              </button>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Rak MDF mengakhiri kabel trunk PSTN T1 & T2 di blok terminal Krone sebelum masuk ke kartu FXO.
              </p>
            </div>
          )}

          {state.selectedRoom === 'ups' && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={onToggleGridPower}
                className={`w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  features.gridPowerOn
                    ? 'bg-sky-600 hover:bg-sky-700 text-white'
                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                }`}
              >
                <BatteryCharging className="w-3.5 h-3.5" />
                <span>
                  {features.gridPowerOn
                    ? 'Simulasikan Listrik PLN Padam'
                    : 'Nyalakan Kembali Listrik PLN'}
                </span>
              </button>
              <div className="flex items-center justify-between text-xs font-mono text-slate-700 dark:text-slate-300">
                <span>PLN: {features.gridPowerOn ? 'NORMAL' : 'PADAM (BACKUP UPS)'}</span>
                <span>Baterai: {features.upsBatteryPct}%</span>
              </div>
            </div>
          )}
        </section>

        {/* 3. Daftar Ekstensi */}
        <section aria-labelledby="sec-ekstensi">
          <div className="flex items-center justify-between mb-2">
            <h2
              id="sec-ekstensi"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Daftar Ekstensi
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Klik pesawat di 3D atau daftar
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {EXTENSION_IDS.map((extId) => {
              const ext = state.extensions[extId];
              const meta = EXTENSION_STATUS_META[ext.status];
              const isSelected = extId === selectedExtId;
              const dnd =
                (extId === '102' && features.room201Dnd) ||
                (extId === '103' && features.room202Dnd);
              return (
                <button
                  key={extId}
                  type="button"
                  onClick={() => onSelectExtension(extId)}
                  className={`flex flex-col gap-1 p-2.5 rounded-lg border text-left transition-colors min-h-[56px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isSelected
                      ? 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-500'
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 w-full">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: CABLE_BASE_HEX[extId] }}
                      />
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {extId}
                      </span>
                    </div>
                    <span className={`text-[11px] font-semibold ${meta.badgeText}`}>
                      {dnd ? 'DND' : meta.shortLabel}
                    </span>
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-300 truncate w-full">
                    {ext.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Layar LCD & Papan Tombol */}
        <section aria-labelledby="sec-pesawat" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2
              id="sec-pesawat"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Pesawat Aktif · Ext {selectedExtId}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {selectedExt.label}
            </span>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="rounded-lg bg-slate-950 border border-slate-800 px-3.5 py-2.5 font-mono text-emerald-300"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>
                PABX {state.pabxNumber} · EXT {selectedExtId}
              </span>
              <span className="tabular-nums">
                {callTimerStr ? `DURASI ${callTimerStr}` : extMeta.label.toUpperCase()}
              </span>
            </div>
            <div className="text-lg font-bold tracking-wider text-emerald-200 min-h-[28px] flex items-center justify-between gap-2">
              <span className="truncate">
                {selectedExt.transferMode
                  ? `TRANSFER -> ${selectedExt.dialBuffer || '_'}`
                  : selectedExt.dialBuffer || selectedExt.statusNote}
              </span>
              {canDial && selectedExt.dialBuffer.length > 0 && (
                <button
                  type="button"
                  onClick={onBackspace}
                  aria-label="Hapus satu digit"
                  className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-slate-200"
                >
                  <Delete className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {selectedExt.transferMode
                ? 'Ketik ekstensi tujuan (101–104), lalu tekan Panggil'
                : 'Internal: 101–104 · Keluar PSTN: 9 + min. 5 digit'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {KEYPAD_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                disabled={!canDial}
                onClick={() => onPressDigit(key)}
                className="min-h-[42px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                {key}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!canCall}
              onClick={onStartCall}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{selectedExt.transferMode ? 'Kirim Transfer' : 'Panggil'}</span>
            </button>

            <button
              type="button"
              disabled={!canAnswer}
              onClick={onAnswer}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Jawab</span>
            </button>

            <button
              type="button"
              disabled={!canHold}
              onClick={onToggleHold}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {selectedExt.status === 'hold' ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Lanjutkan</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Tahan</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!canTransfer}
              onClick={onEnterTransfer}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors disabled:opacity-40 disabled:pointer-events-none ${
                selectedExt.transferMode
                  ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>
          </div>

          <button
            type="button"
            disabled={!canHangup}
            onClick={onHangup}
            className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold whitespace-nowrap transition-colors"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>{selectedExt.transferMode ? 'Batal Transfer' : 'Tutup'}</span>
          </button>

          <div className="pt-1 space-y-2">
            <button
              type="button"
              onClick={onIncomingPstn}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <PhoneIncoming className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Telepon masuk dari PSTN</span>
            </button>

            <label className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={state.autoAnswer}
                onChange={(e) => onSetAutoAnswer(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-sky-600 focus:ring-sky-500"
              />
              <span className="text-xs leading-snug text-slate-700 dark:text-slate-300">
                <span className="font-semibold block">Jawab otomatis</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  3 dtk internal · 4 dtk PSTN masuk · 2,5 dtk transfer
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* 5. Status Trunk */}
        <section aria-labelledby="sec-trunk">
          <h2
            id="sec-trunk"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2"
          >
            Status Trunk PSTN
          </h2>
          <div className="grid grid-cols-2 gap-1.5">
            {TRUNK_IDS.map((tId) => {
              const trunk = state.trunks[tId];
              const tMeta = TRUNK_STATUS_META[trunk.status];
              return (
                <div
                  key={tId}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-slate-400/50 shrink-0"
                        style={{ backgroundColor: CABLE_BASE_HEX[tId] }}
                      />
                      <span className="font-mono text-xs font-bold">{tId}</span>
                    </div>
                    <span className={`text-[11px] font-semibold ${tMeta.badgeText}`}>
                      {tMeta.label}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {trunk.status === 'fault'
                      ? 'Kabel putus / gangguan'
                      : trunk.extId
                        ? `Ext ${trunk.extId} · ${trunk.remoteNumber ?? ''}`
                        : 'Saluran kosong'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Log Kejadian */}
        <section aria-labelledby="sec-log">
          <div className="flex items-center justify-between mb-2">
            <h2
              id="sec-log"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Log Kejadian
            </h2>
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded px-1.5 py-0.5"
            >
              <Trash2 className="w-3 h-3" />
              <span>Bersihkan</span>
            </button>
          </div>
          <div className="h-44 overflow-y-auto thin-scroll rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5 space-y-1.5">
            {state.logs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Belum ada catatan kejadian.
              </p>
            ) : (
              state.logs.map((entry) => {
                const levelColor =
                  entry.level === 'error'
                    ? 'text-red-700 dark:text-red-400'
                    : entry.level === 'warn'
                      ? 'text-amber-700 dark:text-amber-300'
                      : entry.level === 'success'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-700 dark:text-slate-300';
                return (
                  <div
                    key={entry.id}
                    className="text-xs leading-relaxed border-b border-slate-200/70 dark:border-slate-800/70 last:border-b-0 pb-1.5 last:pb-0"
                  >
                    <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {entry.timestamp}
                    </div>
                    <p className={levelColor}>{entry.message}</p>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <footer className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <p>
            Pintasan: <span className="font-mono">0–9 * #</span> putar ·{' '}
            <span className="font-mono">Enter</span> panggil ·{' '}
            <span className="font-mono">Esc</span> tutup
          </p>
          <p>
            Model simulasi pembelajaran — bukan konfigurasi perangkat keras PABX tertentu.
          </p>
        </footer>
      </div>
    </aside>
  );
};
