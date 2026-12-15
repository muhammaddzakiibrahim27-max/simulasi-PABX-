import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EXTENSION_IDS,
  EXTENSION_STATUS_META,
  HOTEL_BUILDING,
  TRUNK_IDS,
} from '../data/buildings';
import {
  ExtensionId,
  ExtensionState,
  LogEntry,
  RoomId,
  SimulationState,
  TrunkId,
  TrunkState,
} from '../types/pabx';

const RING_TIMEOUT_MS = 25_000;
const BUSY_DURATION_MS = 2_000;
const AUTO_ANSWER_INTERNAL_MS = 3_000;
const AUTO_ANSWER_PSTN_IN_MS = 4_000;
const AUTO_ANSWER_TRANSFER_MS = 2_500;
const PSTN_OUTBOUND_ANSWER_MS = 2_500;

function formatClock(date = new Date()): string {
  return date.toTimeString().slice(0, 8);
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, '0');
  const secs = (totalSec % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

function resetExt(ext: ExtensionState, offline = false): ExtensionState {
  return {
    ...ext,
    status: offline ? 'offline' : 'idle',
    dialBuffer: '',
    peerType: null,
    peerId: null,
    dialedExternal: null,
    connectedAt: null,
    ringStartedAt: null,
    transferMode: false,
    statusNote: offline ? 'PABX Mati' : 'Siaga',
  };
}

function resetTrunk(trunk: TrunkState, fault = false): TrunkState {
  return {
    ...trunk,
    status: fault ? 'fault' : 'idle',
    extId: null,
    remoteNumber: null,
    direction: null,
    connectedAt: null,
  };
}

function isPabxOnline(state: SimulationState): boolean {
  const { pabxPowerSwitchOn, gridPowerOn, upsBatteryPct } = state.features;
  return pabxPowerSwitchOn && (gridPowerOn || upsBatteryPct > 0);
}

function createInitialState(): SimulationState {
  const extensions = {} as Record<ExtensionId, ExtensionState>;
  for (const extId of EXTENSION_IDS) {
    extensions[extId] = {
      id: extId,
      label: HOTEL_BUILDING.extensions[extId],
      status: 'idle',
      dialBuffer: '',
      peerType: null,
      peerId: null,
      dialedExternal: null,
      connectedAt: null,
      ringStartedAt: null,
      transferMode: false,
      statusNote: 'Siaga',
    };
  }

  const trunks = {} as Record<TrunkId, TrunkState>;
  for (const tId of TRUNK_IDS) {
    trunks[tId] = {
      id: tId,
      status: 'idle',
      extId: null,
      remoteNumber: null,
      direction: null,
      connectedAt: null,
    };
  }

  return {
    buildingName: HOTEL_BUILDING.name,
    pabxNumber: HOTEL_BUILDING.pabxNumber,
    rackLocation: HOTEL_BUILDING.rackLocation,
    selectedRoom: '101',
    selectedExt: '101',
    autoAnswer: false,
    extensions,
    trunks,
    features: {
      lobbyLightsOn: true,
      bellTriggeredAt: 0,
      room201LightOn: true,
      room201Dnd: false,
      room202LightOn: true,
      room202Dnd: false,
      restaurantLightsOn: true,
      restaurantBusy: false,
      pabxPowerSwitchOn: true,
      gridPowerOn: true,
      upsBatteryPct: 100,
      trunkT1Fault: false,
    },
    logs: [
      {
        id: 'init-1',
        timestamp: formatClock(),
        message:
          'PABX 1 Hotel Samudra siap. Klik ruangan atau pesawat telepon 3D untuk memantau dan menguji panggilan.',
        level: 'info',
      },
    ],
  };
}

export function usePabxSimulation() {
  const [state, setState] = useState<SimulationState>(createInitialState);
  const stateRef = useRef<SimulationState>(state);
  stateRef.current = state;

  const timersRef = useRef<Map<string, number>>(new Map());

  const clearTimer = useCallback((key: string) => {
    const existing = timersRef.current.get(key);
    if (existing !== undefined) {
      window.clearTimeout(existing);
      timersRef.current.delete(key);
    }
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  }, []);

  const scheduleTimer = useCallback(
    (key: string, delayMs: number, fn: () => void) => {
      clearTimer(key);
      const id = window.setTimeout(() => {
        timersRef.current.delete(key);
        fn();
      }, delayMs);
      timersRef.current.set(key, id);
    },
    [clearTimer]
  );

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current.clear();
    };
  }, []);

  // UPS battery discharge / recharge tick when PLN grid power changes
  useEffect(() => {
    const iv = window.setInterval(() => {
      const cur = stateRef.current;
      const { gridPowerOn, pabxPowerSwitchOn, upsBatteryPct } = cur.features;
      if (!gridPowerOn && pabxPowerSwitchOn && upsBatteryPct > 0) {
        setState((prev) => {
          if (prev.features.gridPowerOn || !prev.features.pabxPowerSwitchOn) return prev;
          const activeCount = EXTENSION_IDS.filter(
            (id) => prev.extensions[id].status !== 'idle' && prev.extensions[id].status !== 'offline'
          ).length;
          const drain = activeCount > 0 ? 2 : 1;
          const nextPct = Math.max(0, prev.features.upsBatteryPct - drain);
          if (nextPct === 0 && prev.features.upsBatteryPct > 0) {
            const nextExts = { ...prev.extensions };
            const nextTrunks = { ...prev.trunks };
            for (const id of EXTENSION_IDS) nextExts[id] = resetExt(nextExts[id], true);
            for (const t of TRUNK_IDS) {
              nextTrunks[t] = resetTrunk(nextTrunks[t], t === 'T1' && prev.features.trunkT1Fault);
            }
            return {
              ...prev,
              extensions: nextExts,
              trunks: nextTrunks,
              features: { ...prev.features, upsBatteryPct: 0 },
              logs: [
                {
                  id: `${Date.now()}-ups0`,
                  timestamp: formatClock(),
                  message: 'Baterai UPS habis! Unit PABX padam hingga listrik PLN kembali menyala.',
                  level: 'error' as const,
                },
                ...prev.logs,
              ].slice(0, 120),
            };
          }
          return {
            ...prev,
            features: { ...prev.features, upsBatteryPct: nextPct },
          };
        });
      } else if (gridPowerOn && upsBatteryPct < 100) {
        setState((prev) => {
          if (!prev.features.gridPowerOn || prev.features.upsBatteryPct >= 100) return prev;
          return {
            ...prev,
            features: {
              ...prev.features,
              upsBatteryPct: Math.min(100, prev.features.upsBatteryPct + 3),
            },
          };
        });
      }
    }, 1500);
    return () => window.clearInterval(iv);
  }, []);

  const pushLog = (
    prev: SimulationState,
    message: string,
    level: LogEntry['level'] = 'info'
  ): LogEntry[] => {
    const entry: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: formatClock(),
      message,
      level,
    };
    return [entry, ...prev.logs].slice(0, 120);
  };

  const triggerBusy = useCallback(
    (extId: ExtensionId, reasonNote: string) => {
      setState((prev) => {
        if (!isPabxOnline(prev)) return prev;
        return {
          ...prev,
          extensions: {
            ...prev.extensions,
            [extId]: {
              ...resetExt(prev.extensions[extId]),
              status: 'busy',
              statusNote: reasonNote,
            },
          },
        };
      });

      scheduleTimer(`busy:${extId}`, BUSY_DURATION_MS, () => {
        setState((prev) => {
          const ext = prev.extensions[extId];
          if (ext.status !== 'busy') return prev;
          return {
            ...prev,
            extensions: {
              ...prev.extensions,
              [extId]: resetExt(ext, !isPabxOnline(prev)),
            },
          };
        });
      });
    },
    [scheduleTimer]
  );

  const selectRoom = useCallback((roomId: RoomId) => {
    setState((prev) => ({
      ...prev,
      selectedRoom: roomId,
      selectedExt: EXTENSION_IDS.includes(roomId as ExtensionId)
        ? (roomId as ExtensionId)
        : prev.selectedExt,
    }));
  }, []);

  const selectExtension = useCallback((extId: ExtensionId) => {
    setState((prev) => ({
      ...prev,
      selectedRoom: extId,
      selectedExt: extId,
    }));
  }, []);

  const setAutoAnswer = useCallback((enabled: boolean) => {
    setState((prev) => ({
      ...prev,
      autoAnswer: enabled,
      logs: pushLog(
        prev,
        enabled ? 'Jawab otomatis diaktifkan.' : 'Jawab otomatis dimatikan.',
        'info'
      ),
    }));
  }, []);

  const pressDigit = useCallback((digit: string) => {
    setState((prev) => {
      if (!isPabxOnline(prev)) return prev;
      const extId = prev.selectedExt;
      const ext = prev.extensions[extId];
      const canDial =
        ext.status === 'idle' ||
        ext.status === 'dialing' ||
        (ext.transferMode && (ext.status === 'connected' || ext.status === 'hold'));

      if (!canDial || ext.dialBuffer.length >= 16) return prev;
      const nextBuffer = ext.dialBuffer + digit;
      return {
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: {
            ...ext,
            status: ext.transferMode ? ext.status : 'dialing',
            dialBuffer: nextBuffer,
            statusNote: ext.transferMode
              ? `Transfer ke ${nextBuffer}`
              : `Memutar ${nextBuffer}`,
          },
        },
      };
    });
  }, []);

  const backspaceDigit = useCallback(() => {
    setState((prev) => {
      const extId = prev.selectedExt;
      const ext = prev.extensions[extId];
      if (ext.status !== 'dialing' && !ext.transferMode) return prev;
      if (ext.dialBuffer.length === 0) return prev;

      const nextBuffer = ext.dialBuffer.slice(0, -1);
      const nextStatus =
        !ext.transferMode && nextBuffer.length === 0 ? 'idle' : ext.status;

      return {
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: {
            ...ext,
            status: nextStatus,
            dialBuffer: nextBuffer,
            statusNote:
              nextStatus === 'idle'
                ? 'Siaga'
                : ext.transferMode
                  ? `Transfer ke ${nextBuffer}`
                  : `Memutar ${nextBuffer}`,
          },
        },
      };
    });
  }, []);

  const clearRingTimers = useCallback(
    (extId: ExtensionId) => {
      clearTimer(`ringTimeout:${extId}`);
      clearTimer(`autoAnswer:${extId}`);
    },
    [clearTimer]
  );

  const answerExtension = useCallback(
    (targetExtId?: ExtensionId) => {
      const current = stateRef.current;
      if (!isPabxOnline(current)) return;
      const extId = targetExtId ?? current.selectedExt;
      const ext = current.extensions[extId];
      if (ext.status !== 'ringing') return;

      clearRingTimers(extId);

      setState((prev) => {
        const pExt = prev.extensions[extId];
        if (pExt.status !== 'ringing') return prev;
        const now = Date.now();
        const nextExts = { ...prev.extensions };
        const nextTrunks = { ...prev.trunks };
        let logMsg = '';

        if (pExt.peerType === 'ext' && pExt.peerId) {
          const callerId = pExt.peerId as ExtensionId;
          const caller = nextExts[callerId];
          nextExts[extId] = {
            ...pExt,
            status: 'connected',
            connectedAt: now,
            ringStartedAt: null,
            statusNote: `Bicara dgn ${callerId}`,
          };
          if (caller && caller.peerId === extId) {
            nextExts[callerId] = {
              ...caller,
              status: 'connected',
              connectedAt: now,
              statusNote: `Bicara dgn ${extId}`,
            };
          }
          logMsg = `Ext ${extId} (${pExt.label}) menjawab panggilan dari Ext ${callerId}.`;
        } else if (pExt.peerType === 'trunk' && pExt.peerId) {
          const trunkId = pExt.peerId as TrunkId;
          const trunk = nextTrunks[trunkId];
          nextExts[extId] = {
            ...pExt,
            status: 'connected',
            connectedAt: now,
            ringStartedAt: null,
            statusNote: `Bicara (${trunkId})`,
          };
          if (trunk) {
            nextTrunks[trunkId] = {
              ...trunk,
              status: 'connected',
              extId,
              connectedAt: trunk.connectedAt ?? now,
            };
          }
          logMsg = `Ext ${extId} (${pExt.label}) tersambung dengan PSTN melalui ${trunkId}.`;
        }

        return {
          ...prev,
          extensions: nextExts,
          trunks: nextTrunks,
          logs: logMsg ? pushLog(prev, logMsg, 'success') : prev.logs,
        };
      });
    },
    [clearRingTimers]
  );

  const scheduleRingLifecycle = useCallback(
    (targetExtId: ExtensionId, autoAnswerDelayMs: number | null) => {
      scheduleTimer(`ringTimeout:${targetExtId}`, RING_TIMEOUT_MS, () => {
        clearTimer(`autoAnswer:${targetExtId}`);
        setState((prev) => {
          const target = prev.extensions[targetExtId];
          if (target.status !== 'ringing') return prev;
          const nextExts = { ...prev.extensions };
          const nextTrunks = { ...prev.trunks };

          if (target.peerType === 'ext' && target.peerId) {
            const peerId = target.peerId as ExtensionId;
            if (nextExts[peerId]?.peerId === targetExtId) {
              nextExts[peerId] = resetExt(nextExts[peerId]);
            }
          } else if (target.peerType === 'trunk' && target.peerId) {
            const tId = target.peerId as TrunkId;
            if (nextTrunks[tId]) {
              nextTrunks[tId] = resetTrunk(
                nextTrunks[tId],
                tId === 'T1' && prev.features.trunkT1Fault
              );
            }
          }
          nextExts[targetExtId] = resetExt(target);

          return {
            ...prev,
            extensions: nextExts,
            trunks: nextTrunks,
            logs: pushLog(
              prev,
              `Dering di Ext ${targetExtId} berakhir tanpa jawaban (batas 25 detik).`,
              'warn'
            ),
          };
        });
      });

      if (autoAnswerDelayMs !== null) {
        scheduleTimer(`autoAnswer:${targetExtId}`, autoAnswerDelayMs, () => {
          const latest = stateRef.current;
          if (latest.autoAnswer && latest.extensions[targetExtId].status === 'ringing') {
            answerExtension(targetExtId);
          }
        });
      }
    },
    [answerExtension, clearTimer, scheduleTimer]
  );

  const isExtDnd = (s: SimulationState, extId: ExtensionId): boolean => {
    if (extId === '102') return s.features.room201Dnd;
    if (extId === '103') return s.features.room202Dnd;
    return false;
  };

  const initiateInternalCall = useCallback(
    (callerId: ExtensionId, targetId: ExtensionId) => {
      const current = stateRef.current;
      if (!isPabxOnline(current)) {
        setState((prev) => ({
          ...prev,
          logs: pushLog(prev, 'PABX dalam kondisi mati. Nyalakan saklar daya atau PLN.', 'error'),
        }));
        return;
      }

      const caller = current.extensions[callerId];
      if (caller.status !== 'idle' && caller.status !== 'dialing') {
        setState((prev) => ({
          ...prev,
          logs: pushLog(prev, `Ext ${callerId} sedang sibuk dan tidak dapat memanggil.`, 'warn'),
        }));
        return;
      }

      if (targetId === callerId) {
        setState((prev) => ({
          ...prev,
          logs: pushLog(prev, `Ext ${callerId} tidak dapat memanggil nomor sendiri.`, 'warn'),
        }));
        triggerBusy(callerId, 'Nomor sendiri');
        return;
      }

      if (isExtDnd(current, targetId)) {
        setState((prev) => ({
          ...prev,
          logs: pushLog(
            prev,
            `Panggilan ke Ext ${targetId} (${current.extensions[targetId].label}) ditolak: mode Jangan Ganggu (DND) aktif.`,
            'warn'
          ),
        }));
        triggerBusy(callerId, 'Mode DND');
        return;
      }

      const targetExt = current.extensions[targetId];
      if (targetExt.status !== 'idle') {
        setState((prev) => ({
          ...prev,
          logs: pushLog(
            prev,
            `Ext ${callerId} memanggil Ext ${targetId}: tujuan sibuk (${EXTENSION_STATUS_META[targetExt.status].label}).`,
            'warn'
          ),
        }));
        triggerBusy(callerId, `${targetId} sibuk`);
        return;
      }

      setState((prev) => ({
        ...prev,
        extensions: {
          ...prev.extensions,
          [callerId]: {
            ...prev.extensions[callerId],
            status: 'calling',
            dialBuffer: '',
            peerType: 'ext',
            peerId: targetId,
            statusNote: `Menghubungi ${targetId}`,
          },
          [targetId]: {
            ...prev.extensions[targetId],
            status: 'ringing',
            dialBuffer: '',
            peerType: 'ext',
            peerId: callerId,
            ringStartedAt: Date.now(),
            statusNote: `Dering dr ${callerId}`,
          },
        },
        logs: pushLog(
          prev,
          `Ext ${callerId} (${caller.label}) memanggil Ext ${targetId} (${targetExt.label}).`,
          'info'
        ),
      }));

      scheduleRingLifecycle(targetId, current.autoAnswer ? AUTO_ANSWER_INTERNAL_MS : null);
    },
    [scheduleRingLifecycle, triggerBusy]
  );

  const startCall = useCallback(() => {
    const current = stateRef.current;
    if (!isPabxOnline(current)) {
      setState((prev) => ({
        ...prev,
        logs: pushLog(prev, 'PABX dalam kondisi mati. Nyalakan saklar daya di Ruang PABX.', 'error'),
      }));
      return;
    }

    const extId = current.selectedExt;
    const ext = current.extensions[extId];

    // Blind transfer completion
    if (ext.transferMode && (ext.status === 'connected' || ext.status === 'hold')) {
      const targetRaw = ext.dialBuffer.trim();
      if (!EXTENSION_IDS.includes(targetRaw as ExtensionId)) {
        setState((prev) => ({
          ...prev,
          extensions: {
            ...prev.extensions,
            [extId]: {
              ...prev.extensions[extId],
              transferMode: false,
              dialBuffer: '',
              statusNote: ext.status === 'hold' ? 'Ditahan (MOH)' : `Bicara dgn ${ext.peerId}`,
            },
          },
          logs: pushLog(
            prev,
            `Transfer gagal: tujuan '${targetRaw || '(kosong)'}' tidak valid. Pilih 101–104.`,
            'error'
          ),
        }));
        return;
      }

      const targetId = targetRaw as ExtensionId;
      if (targetId === extId || (ext.peerType === 'ext' && ext.peerId === targetId)) {
        setState((prev) => ({
          ...prev,
          extensions: {
            ...prev.extensions,
            [extId]: {
              ...prev.extensions[extId],
              transferMode: false,
              dialBuffer: '',
              statusNote: ext.status === 'hold' ? 'Ditahan (MOH)' : `Bicara dgn ${ext.peerId}`,
            },
          },
          logs: pushLog(prev, `Transfer gagal: tidak dapat mentransfer ke Ext ${targetId}.`, 'error'),
        }));
        return;
      }

      const targetExt = current.extensions[targetId];
      if (targetExt.status !== 'idle' || isExtDnd(current, targetId)) {
        setState((prev) => ({
          ...prev,
          extensions: {
            ...prev.extensions,
            [extId]: {
              ...prev.extensions[extId],
              transferMode: false,
              dialBuffer: '',
              statusNote: ext.status === 'hold' ? 'Ditahan (MOH)' : `Bicara dgn ${ext.peerId}`,
            },
          },
          logs: pushLog(
            prev,
            `Transfer gagal: Ext ${targetId} (${targetExt.label}) sedang sibuk atau mode DND.`,
            'warn'
          ),
        }));
        return;
      }

      const remoteType = ext.peerType;
      const remoteId = ext.peerId;
      const externalInfo = ext.dialedExternal;

      setState((prev) => {
        const nextExts = { ...prev.extensions };
        const nextTrunks = { ...prev.trunks };
        nextExts[extId] = resetExt(nextExts[extId]);

        if (remoteType === 'trunk' && remoteId) {
          const tId = remoteId as TrunkId;
          nextTrunks[tId] = {
            ...nextTrunks[tId],
            status: 'ringing',
            extId: targetId,
          };
          nextExts[targetId] = {
            ...nextExts[targetId],
            status: 'ringing',
            peerType: 'trunk',
            peerId: tId,
            dialedExternal: externalInfo ?? 'PSTN Transfer',
            ringStartedAt: Date.now(),
            statusNote: `Transfer PSTN (${tId})`,
          };
        } else if (remoteType === 'ext' && remoteId) {
          const otherId = remoteId as ExtensionId;
          nextExts[otherId] = {
            ...nextExts[otherId],
            status: 'calling',
            peerType: 'ext',
            peerId: targetId,
            statusNote: `Ditransfer ke ${targetId}`,
          };
          nextExts[targetId] = {
            ...nextExts[targetId],
            status: 'ringing',
            peerType: 'ext',
            peerId: otherId,
            ringStartedAt: Date.now(),
            statusNote: `Transfer dr ${otherId}`,
          };
        }

        return {
          ...prev,
          extensions: nextExts,
          trunks: nextTrunks,
          logs: pushLog(
            prev,
            `Ext ${extId} mentransfer panggilan ke Ext ${targetId} (${targetExt.label}).`,
            'info'
          ),
        };
      });

      scheduleRingLifecycle(targetId, current.autoAnswer ? AUTO_ANSWER_TRANSFER_MS : null);
      return;
    }

    if (ext.status !== 'idle' && ext.status !== 'dialing') return;

    const dialed = ext.dialBuffer.trim();
    if (!dialed) {
      setState((prev) => ({
        ...prev,
        logs: pushLog(
          prev,
          `Ext ${extId}: ketik nomor ekstensi (101–104) atau nomor keluar (9 + minimal 5 digit).`,
          'warn'
        ),
      }));
      triggerBusy(extId, 'Nomor kosong');
      return;
    }

    if (EXTENSION_IDS.includes(dialed as ExtensionId)) {
      initiateInternalCall(extId, dialed as ExtensionId);
      return;
    }

    // Outbound PSTN call (starts with 9, >= 5 digits)
    if (/^9\d{4,}$/.test(dialed)) {
      const freeTrunk = TRUNK_IDS.find((t) => current.trunks[t].status === 'idle');
      if (!freeTrunk) {
        setState((prev) => ({
          ...prev,
          logs: pushLog(
            prev,
            `Ext ${extId} memutar ${dialed} ditolak: tidak ada trunk PSTN yang tersedia.`,
            'error'
          ),
        }));
        triggerBusy(extId, 'Trunk penuh');
        return;
      }

      setState((prev) => ({
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: {
            ...prev.extensions[extId],
            status: 'calling',
            dialBuffer: '',
            peerType: 'trunk',
            peerId: freeTrunk,
            dialedExternal: dialed,
            statusNote: `Keluar ${freeTrunk}`,
          },
        },
        trunks: {
          ...prev.trunks,
          [freeTrunk]: {
            id: freeTrunk,
            status: 'outbound',
            extId,
            remoteNumber: dialed,
            direction: 'outbound',
            connectedAt: null,
          },
        },
        logs: pushLog(
          prev,
          `Ext ${extId} menghubungi PSTN (${dialed}) melalui Trunk ${freeTrunk}.`,
          'info'
        ),
      }));

      scheduleTimer(`pstnOut:${freeTrunk}`, PSTN_OUTBOUND_ANSWER_MS, () => {
        setState((prev) => {
          const trunk = prev.trunks[freeTrunk];
          const caller = prev.extensions[extId];
          if (trunk.status !== 'outbound' || trunk.extId !== extId || caller.status !== 'calling') {
            return prev;
          }
          const now = Date.now();
          return {
            ...prev,
            extensions: {
              ...prev.extensions,
              [extId]: {
                ...caller,
                status: 'connected',
                connectedAt: now,
                statusNote: `Bicara (${freeTrunk})`,
              },
            },
            trunks: {
              ...prev.trunks,
              [freeTrunk]: {
                ...trunk,
                status: 'connected',
                connectedAt: now,
              },
            },
            logs: pushLog(
              prev,
              `PSTN (${dialed}) menjawab di Trunk ${freeTrunk}, tersambung ke Ext ${extId}.`,
              'success'
            ),
          };
        });
      });
      return;
    }

    setState((prev) => ({
      ...prev,
      logs: pushLog(
        prev,
        `Nomor '${dialed}' tidak valid. Gunakan 101–104 untuk internal atau awalan 9 minimal 5 digit untuk PSTN.`,
        'error'
      ),
    }));
    triggerBusy(extId, 'Nomor invalid');
  }, [initiateInternalCall, scheduleRingLifecycle, scheduleTimer, triggerBusy]);

  const toggleHold = useCallback(() => {
    setState((prev) => {
      const extId = prev.selectedExt;
      const ext = prev.extensions[extId];
      if (ext.status !== 'connected' && ext.status !== 'hold') return prev;

      const nextHold = ext.status === 'connected';
      const nextTrunks = { ...prev.trunks };
      if (ext.peerType === 'trunk' && ext.peerId) {
        const tId = ext.peerId as TrunkId;
        if (nextTrunks[tId] && nextTrunks[tId].status !== 'fault') {
          nextTrunks[tId] = {
            ...nextTrunks[tId],
            status: nextHold ? 'hold' : 'connected',
          };
        }
      }

      return {
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: {
            ...ext,
            status: nextHold ? 'hold' : 'connected',
            transferMode: false,
            dialBuffer: '',
            statusNote: nextHold ? 'Ditahan (MOH)' : `Bicara (${ext.peerId})`,
          },
        },
        trunks: nextTrunks,
        logs: pushLog(
          prev,
          nextHold
            ? `Ext ${extId} menahan panggilan (Musik Tunggu aktif).`
            : `Ext ${extId} melanjutkan panggilan.`,
          'info'
        ),
      };
    });
  }, []);

  const enterTransferMode = useCallback(() => {
    setState((prev) => {
      const extId = prev.selectedExt;
      const ext = prev.extensions[extId];
      if (ext.status !== 'connected' && ext.status !== 'hold') return prev;
      const nextTransfer = !ext.transferMode;
      return {
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: {
            ...ext,
            transferMode: nextTransfer,
            dialBuffer: '',
            statusNote: nextTransfer
              ? 'Ketik tujuan transfer...'
              : ext.status === 'hold'
                ? 'Ditahan (MOH)'
                : `Bicara (${ext.peerId})`,
          },
        },
      };
    });
  }, []);

  const hangupExtension = useCallback(() => {
    const current = stateRef.current;
    const extId = current.selectedExt;
    const ext = current.extensions[extId];

    if (ext.transferMode) {
      setState((prev) => {
        const pExt = prev.extensions[extId];
        return {
          ...prev,
          extensions: {
            ...prev.extensions,
            [extId]: {
              ...pExt,
              transferMode: false,
              dialBuffer: '',
              statusNote: pExt.status === 'hold' ? 'Ditahan (MOH)' : `Bicara (${pExt.peerId})`,
            },
          },
        };
      });
      return;
    }

    if (ext.status === 'idle' || ext.status === 'offline') return;

    if (ext.status === 'dialing' || ext.status === 'busy') {
      clearTimer(`busy:${extId}`);
      setState((prev) => ({
        ...prev,
        extensions: {
          ...prev.extensions,
          [extId]: resetExt(prev.extensions[extId]),
        },
      }));
      return;
    }

    clearRingTimers(extId);
    if (ext.peerType === 'ext' && ext.peerId) {
      clearRingTimers(ext.peerId as ExtensionId);
    }
    if (ext.peerType === 'trunk' && ext.peerId) {
      clearTimer(`pstnOut:${ext.peerId}`);
    }

    let remoteExtToBusy: ExtensionId | null = null;

    setState((prev) => {
      const pExt = prev.extensions[extId];
      const nextExts = { ...prev.extensions };
      const nextTrunks = { ...prev.trunks };
      let logMsg = '';
      let level: LogEntry['level'] = 'info';

      if (pExt.status === 'calling') {
        if (pExt.peerType === 'ext' && pExt.peerId) {
          const targetId = pExt.peerId as ExtensionId;
          if (nextExts[targetId]?.peerId === extId) {
            nextExts[targetId] = resetExt(nextExts[targetId]);
          }
        } else if (pExt.peerType === 'trunk' && pExt.peerId) {
          const tId = pExt.peerId as TrunkId;
          if (nextTrunks[tId]?.extId === extId) {
            nextTrunks[tId] = resetTrunk(
              nextTrunks[tId],
              tId === 'T1' && prev.features.trunkT1Fault
            );
          }
        }
        nextExts[extId] = resetExt(pExt);
        logMsg = `Ext ${extId} membatalkan panggilan keluar.`;
      } else if (pExt.status === 'ringing') {
        if (pExt.peerType === 'ext' && pExt.peerId) {
          const callerId = pExt.peerId as ExtensionId;
          if (nextExts[callerId]?.peerId === extId) {
            remoteExtToBusy = callerId;
          }
        } else if (pExt.peerType === 'trunk' && pExt.peerId) {
          const tId = pExt.peerId as TrunkId;
          if (nextTrunks[tId]?.extId === extId) {
            nextTrunks[tId] = resetTrunk(
              nextTrunks[tId],
              tId === 'T1' && prev.features.trunkT1Fault
            );
          }
        }
        nextExts[extId] = resetExt(pExt);
        logMsg = `Ext ${extId} menolak panggilan masuk.`;
        level = 'warn';
      } else if (pExt.status === 'connected' || pExt.status === 'hold') {
        const durStr = pExt.connectedAt ? formatDuration(Date.now() - pExt.connectedAt) : '00:00';
        if (pExt.peerType === 'ext' && pExt.peerId) {
          const peerId = pExt.peerId as ExtensionId;
          if (nextExts[peerId]?.peerId === extId) {
            remoteExtToBusy = peerId;
          }
        } else if (pExt.peerType === 'trunk' && pExt.peerId) {
          const tId = pExt.peerId as TrunkId;
          if (nextTrunks[tId]?.extId === extId) {
            nextTrunks[tId] = resetTrunk(
              nextTrunks[tId],
              tId === 'T1' && prev.features.trunkT1Fault
            );
          }
        }
        nextExts[extId] = resetExt(pExt);
        logMsg = `Panggilan Ext ${extId} ditutup (Durasi ${durStr}).`;
      }

      return {
        ...prev,
        extensions: nextExts,
        trunks: nextTrunks,
        logs: logMsg ? pushLog(prev, logMsg, level) : prev.logs,
      };
    });

    if (remoteExtToBusy) {
      triggerBusy(remoteExtToBusy, 'Pihak lawan menutup');
    }
  }, [clearRingTimers, clearTimer, triggerBusy]);

  const simulateIncomingPstn = useCallback(() => {
    const current = stateRef.current;
    if (!isPabxOnline(current)) {
      setState((prev) => ({
        ...prev,
        logs: pushLog(prev, 'Panggilan masuk PSTN gagal: sistem PABX sedang mati.', 'error'),
      }));
      return;
    }

    const freeTrunk = TRUNK_IDS.find((t) => current.trunks[t].status === 'idle');
    if (!freeTrunk) {
      setState((prev) => ({
        ...prev,
        logs: pushLog(
          prev,
          'Panggilan masuk dari PSTN ditolak: tidak ada trunk kosong.',
          'error'
        ),
      }));
      return;
    }

    const freeExt = EXTENSION_IDS.find(
      (e) => current.extensions[e].status === 'idle' && !isExtDnd(current, e)
    );
    if (!freeExt) {
      setState((prev) => ({
        ...prev,
        logs: pushLog(
          prev,
          'Panggilan masuk dari PSTN ditolak: semua ekstensi sibuk atau mode DND.',
          'warn'
        ),
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      extensions: {
        ...prev.extensions,
        [freeExt]: {
          ...prev.extensions[freeExt],
          status: 'ringing',
          dialBuffer: '',
          peerType: 'trunk',
          peerId: freeTrunk,
          dialedExternal: 'PSTN Masuk',
          ringStartedAt: Date.now(),
          statusNote: `PSTN Masuk (${freeTrunk})`,
        },
      },
      trunks: {
        ...prev.trunks,
        [freeTrunk]: {
          id: freeTrunk,
          status: 'ringing',
          extId: freeExt,
          remoteNumber: 'PSTN Masuk',
          direction: 'inbound',
          connectedAt: null,
        },
      },
      logs: pushLog(
        prev,
        `Telepon masuk dari PSTN (${freeTrunk}) berdering di Ext ${freeExt} (${prev.extensions[freeExt].label}).`,
        'info'
      ),
    }));

    scheduleRingLifecycle(freeExt, current.autoAnswer ? AUTO_ANSWER_PSTN_IN_MS : null);
  }, [scheduleRingLifecycle]);

  // --- Interactive Room Features ---
  const triggerReceptionBell = useCallback(() => {
    setState((prev) => ({
      ...prev,
      features: { ...prev.features, bellTriggeredAt: Date.now() },
      logs: pushLog(prev, 'Resepsionis (101): Tamu menekan bel meja resepsionis.', 'info'),
    }));
  }, []);

  const toggleLobbyLights = useCallback(() => {
    setState((prev) => {
      const next = !prev.features.lobbyLightsOn;
      return {
        ...prev,
        features: { ...prev.features, lobbyLightsOn: next },
        logs: pushLog(
          prev,
          `Resepsionis: Lampu lobi & chandelier ${next ? 'dinyalakan' : 'diredupkan'}.`,
          'info'
        ),
      };
    });
  }, []);

  const sendWakeupCall = useCallback(
    (targetExt: '102' | '103') => {
      setState((prev) => ({ ...prev, selectedExt: '101', selectedRoom: '101' }));
      initiateInternalCall('101', targetExt);
    },
    [initiateInternalCall]
  );

  const toggleRoomLight = useCallback((extId: '102' | '103') => {
    setState((prev) => {
      const is201 = extId === '102';
      const next = is201 ? !prev.features.room201LightOn : !prev.features.room202LightOn;
      return {
        ...prev,
        features: {
          ...prev.features,
          room201LightOn: is201 ? next : prev.features.room201LightOn,
          room202LightOn: is201 ? prev.features.room202LightOn : next,
        },
        logs: pushLog(
          prev,
          `${prev.extensions[extId].label}: Lampu kamar ${next ? 'dinyalakan' : 'dimatikan'}.`,
          'info'
        ),
      };
    });
  }, []);

  const toggleRoomDnd = useCallback((extId: '102' | '103') => {
    setState((prev) => {
      const is201 = extId === '102';
      const next = is201 ? !prev.features.room201Dnd : !prev.features.room202Dnd;
      return {
        ...prev,
        features: {
          ...prev.features,
          room201Dnd: is201 ? next : prev.features.room201Dnd,
          room202Dnd: is201 ? prev.features.room202Dnd : next,
        },
        logs: pushLog(
          prev,
          `${prev.extensions[extId].label}: Mode Jangan Ganggu (DND) ${next ? 'aktif' : 'nonaktif'}.`,
          next ? 'warn' : 'info'
        ),
      };
    });
  }, []);

  const quickDial = useCallback(
    (fromExt: ExtensionId, toExt: ExtensionId) => {
      setState((prev) => ({ ...prev, selectedExt: fromExt, selectedRoom: fromExt }));
      initiateInternalCall(fromExt, toExt);
    },
    [initiateInternalCall]
  );

  const toggleRestaurantLights = useCallback(() => {
    setState((prev) => {
      const next = !prev.features.restaurantLightsOn;
      return {
        ...prev,
        features: { ...prev.features, restaurantLightsOn: next },
        logs: pushLog(
          prev,
          `Restoran (104): Lampu ruang makan ${next ? 'dinyalakan' : 'dimatikan'}.`,
          'info'
        ),
      };
    });
  }, []);

  const toggleRestaurantBusy = useCallback(() => {
    setState((prev) => {
      const next = !prev.features.restaurantBusy;
      return {
        ...prev,
        features: { ...prev.features, restaurantBusy: next },
        logs: pushLog(
          prev,
          `Restoran (104): Status dapur diubah menjadi ${next ? 'Jam Sibuk' : 'Normal'}.`,
          'info'
        ),
      };
    });
  }, []);

  const togglePabxPower = useCallback(() => {
    const cur = stateRef.current;
    const nextSwitch = !cur.features.pabxPowerSwitchOn;
    const nextOnline = nextSwitch && (cur.features.gridPowerOn || cur.features.upsBatteryPct > 0);
    if (!nextOnline) clearAllTimers();

    setState((prev) => {
      const nextExts = { ...prev.extensions };
      const nextTrunks = { ...prev.trunks };
      for (const id of EXTENSION_IDS) {
        nextExts[id] = resetExt(nextExts[id], !nextOnline);
      }
      for (const t of TRUNK_IDS) {
        nextTrunks[t] = resetTrunk(nextTrunks[t], t === 'T1' && prev.features.trunkT1Fault);
      }
      return {
        ...prev,
        extensions: nextExts,
        trunks: nextTrunks,
        features: { ...prev.features, pabxPowerSwitchOn: nextSwitch },
        logs: pushLog(
          prev,
          nextSwitch
            ? nextOnline
              ? 'Saklar daya PABX dinyalakan (ON). Semua ekstensi siaga.'
              : 'Saklar PABX ON, namun PLN padam dan baterai UPS kosong.'
            : 'Saklar daya PABX dimatikan (OFF). Seluruh panggilan terputus.',
          nextSwitch ? 'success' : 'error'
        ),
      };
    });
  }, [clearAllTimers]);

  const toggleGridPower = useCallback(() => {
    const cur = stateRef.current;
    const nextGrid = !cur.features.gridPowerOn;
    const nextOnline =
      cur.features.pabxPowerSwitchOn && (nextGrid || cur.features.upsBatteryPct > 0);
    if (!nextOnline) clearAllTimers();

    setState((prev) => {
      const nextExts = { ...prev.extensions };
      const nextTrunks = { ...prev.trunks };
      if (!nextOnline) {
        for (const id of EXTENSION_IDS) nextExts[id] = resetExt(nextExts[id], true);
        for (const t of TRUNK_IDS) {
          nextTrunks[t] = resetTrunk(nextTrunks[t], t === 'T1' && prev.features.trunkT1Fault);
        }
      } else if (!isPabxOnline(prev) && nextOnline) {
        for (const id of EXTENSION_IDS) nextExts[id] = resetExt(nextExts[id], false);
      }

      return {
        ...prev,
        extensions: nextExts,
        trunks: nextTrunks,
        features: { ...prev.features, gridPowerOn: nextGrid },
        logs: pushLog(
          prev,
          nextGrid
            ? 'Listrik PLN kembali menyala. UPS mulai mengisi ulang baterai.'
            : prev.features.upsBatteryPct > 0
              ? 'Listrik PLN padam! UPS mengambil alih daya cadangan PABX.'
              : 'Listrik PLN padam dan baterai UPS habis!',
          nextGrid ? 'success' : 'warn'
        ),
      };
    });
  }, [clearAllTimers]);

  const toggleTrunkT1Fault = useCallback(() => {
    clearTimer('pstnOut:T1');
    setState((prev) => {
      const nextFault = !prev.features.trunkT1Fault;
      const nextTrunks = { ...prev.trunks };
      const nextExts = { ...prev.extensions };

      if (nextFault && nextTrunks.T1.extId) {
        const affectedExt = nextTrunks.T1.extId;
        clearRingTimers(affectedExt);
        nextExts[affectedExt] = resetExt(nextExts[affectedExt], !isPabxOnline(prev));
      }
      nextTrunks.T1 = resetTrunk(nextTrunks.T1, nextFault);

      return {
        ...prev,
        extensions: nextExts,
        trunks: nextTrunks,
        features: { ...prev.features, trunkT1Fault: nextFault },
        logs: pushLog(
          prev,
          nextFault
            ? 'Ruang Telko / MDF: Gangguan simulasi pada kabel Trunk T1. Panggilan dialihkan ke T2.'
            : 'Ruang Telko / MDF: Jalur Trunk T1 pulih dan siap digunakan.',
          nextFault ? 'error' : 'success'
        ),
      };
    });
  }, [clearRingTimers, clearTimer]);

  const clearLogs = useCallback(() => {
    setState((prev) => ({ ...prev, logs: [] }));
  }, []);

  return {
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
  };
}
