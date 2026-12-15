export type ExtensionId = '101' | '102' | '103' | '104';
export type TrunkId = 'T1' | 'T2';
export type RoomId = ExtensionId | 'pabx' | 'telco' | 'ups';
export type CameraPreset = 'all' | RoomId;

export type ExtensionStatus =
  | 'idle'
  | 'dialing'
  | 'calling'
  | 'ringing'
  | 'connected'
  | 'hold'
  | 'busy'
  | 'offline';

export type TrunkStatus =
  | 'idle'
  | 'ringing'
  | 'outbound'
  | 'connected'
  | 'hold'
  | 'fault';

export interface RoomLayoutConfig {
  id: RoomId;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  floorLight: string;
  floorDark: string;
  accentHex: string;
}

export interface ExtensionState {
  id: ExtensionId;
  label: string;
  status: ExtensionStatus;
  dialBuffer: string;
  peerType: 'ext' | 'trunk' | null;
  peerId: string | null;
  dialedExternal: string | null;
  connectedAt: number | null;
  ringStartedAt: number | null;
  transferMode: boolean;
  statusNote: string;
}

export interface TrunkState {
  id: TrunkId;
  status: TrunkStatus;
  extId: ExtensionId | null;
  remoteNumber: string | null;
  direction: 'inbound' | 'outbound' | null;
  connectedAt: number | null;
}

export interface RoomFeaturesState {
  lobbyLightsOn: boolean;
  bellTriggeredAt: number;
  room201LightOn: boolean;
  room201Dnd: boolean;
  room202LightOn: boolean;
  room202Dnd: boolean;
  restaurantLightsOn: boolean;
  restaurantBusy: boolean;
  pabxPowerSwitchOn: boolean;
  gridPowerOn: boolean;
  upsBatteryPct: number;
  trunkT1Fault: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  level: 'info' | 'success' | 'warn' | 'error';
}

export interface SimulationState {
  buildingName: string;
  pabxNumber: number;
  rackLocation: string;
  selectedRoom: RoomId;
  selectedExt: ExtensionId;
  autoAnswer: boolean;
  extensions: Record<ExtensionId, ExtensionState>;
  trunks: Record<TrunkId, TrunkState>;
  features: RoomFeaturesState;
  logs: LogEntry[];
}
