import {
  ExtensionId,
  ExtensionStatus,
  RoomId,
  RoomLayoutConfig,
  TrunkId,
  TrunkStatus,
} from '../types/pabx';

export const EXTENSION_IDS: ExtensionId[] = ['101', '102', '103', '104'];
export const TRUNK_IDS: TrunkId[] = ['T1', 'T2'];

export const HOTEL_BUILDING = {
  id: 'pabx-1',
  pabxNumber: 1,
  name: 'Hotel Samudra',
  rackLocation: 'Belakang Resepsionis',
  extensions: {
    '101': 'Resepsionis',
    '102': 'Kamar 201',
    '103': 'Kamar 202',
    '104': 'Restoran',
  } as Record<ExtensionId, string>,
};

// 7 physically separated standalone rooms with generous courtyard walkways between them
export const ROOM_LAYOUTS: Record<RoomId, RoomLayoutConfig> = {
  pabx: {
    id: 'pabx',
    title: 'Ruang PABX',
    subtitle: 'Belakang Resepsionis',
    x: -5.0,
    z: -4.2,
    width: 3.6,
    depth: 3.2,
    floorLight: '#e2e8f0',
    floorDark: '#1e293b',
    accentHex: '#0284c7',
  },
  telco: {
    id: 'telco',
    title: 'Ruang Telko / MDF',
    subtitle: 'Rak MDF & Node PSTN',
    x: 0.0,
    z: -4.2,
    width: 3.4,
    depth: 3.2,
    floorLight: '#e5e7eb',
    floorDark: '#1f2937',
    accentHex: '#475569',
  },
  ups: {
    id: 'ups',
    title: 'Ruang UPS & Daya',
    subtitle: 'Catu Daya Cadangan',
    x: 5.0,
    z: -4.2,
    width: 3.2,
    depth: 3.2,
    floorLight: '#e0e7ff',
    floorDark: '#1e2436',
    accentHex: '#0d9488',
  },
  '101': {
    id: '101',
    title: '101 · Resepsionis',
    subtitle: 'Lobi Utama Hotel',
    x: -6.3,
    z: 2.8,
    width: 3.8,
    depth: 4.0,
    floorLight: '#efe6d8',
    floorDark: '#26211c',
    accentHex: '#d97706',
  },
  '102': {
    id: '102',
    title: '102 · Kamar 201',
    subtitle: 'Suite Lantai 2',
    x: -2.1,
    z: 2.8,
    width: 3.0,
    depth: 4.0,
    floorLight: '#f3ece4',
    floorDark: '#2b2623',
    accentHex: '#a855f7',
  },
  '103': {
    id: '103',
    title: '103 · Kamar 202',
    subtitle: 'Deluxe Lantai 2',
    x: 2.1,
    z: 2.8,
    width: 3.0,
    depth: 4.0,
    floorLight: '#eef2eb',
    floorDark: '#232b26',
    accentHex: '#eab308',
  },
  '104': {
    id: '104',
    title: '104 · Restoran',
    subtitle: 'Samudra Dining',
    x: 6.3,
    z: 2.8,
    width: 3.8,
    depth: 4.0,
    floorLight: '#f2e4df',
    floorDark: '#2e2120',
    accentHex: '#ec4899',
  },
};

export const ROOM_ORDER: RoomId[] = ['101', '102', '103', '104', 'pabx', 'telco', 'ups'];

// Cable physical colors (PRD V1)
export const CABLE_BASE_COLORS: Record<ExtensionId | TrunkId, number> = {
  '101': 0x3b82f6, // Biru
  '102': 0xa855f7, // Ungu
  '103': 0xeab308, // Kuning
  '104': 0xec4899, // Merah muda
  T1: 0xf8fafc, // Putih
  T2: 0x94a3b8, // Abu-abu
};

export const CABLE_BASE_HEX: Record<ExtensionId | TrunkId, string> = {
  '101': '#3b82f6',
  '102': '#a855f7',
  '103': '#eab308',
  '104': '#ec4899',
  T1: '#f8fafc',
  T2: '#94a3b8',
};

export const EXTENSION_STATUS_META: Record<
  ExtensionStatus,
  {
    label: string;
    shortLabel: string;
    hex: string;
    threeColor: number;
    blink: boolean;
    badgeText: string;
  }
> = {
  idle: {
    label: 'Siaga',
    shortLabel: 'SIAGA',
    hex: '#15803d',
    threeColor: 0x166534,
    blink: false,
    badgeText: 'text-emerald-700 dark:text-emerald-400',
  },
  dialing: {
    label: 'Memutar nomor',
    shortLabel: 'PUTAR',
    hex: '#14b8a6',
    threeColor: 0x14b8a6,
    blink: false,
    badgeText: 'text-teal-700 dark:text-teal-300',
  },
  calling: {
    label: 'Menghubungi tujuan',
    shortLabel: 'HUBUNGI',
    hex: '#f97316',
    threeColor: 0xf97316,
    blink: true,
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  ringing: {
    label: 'Berdering',
    shortLabel: 'DERING',
    hex: '#f97316',
    threeColor: 0xf97316,
    blink: true,
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  connected: {
    label: 'Sedang bicara',
    shortLabel: 'BICARA',
    hex: '#22c55e',
    threeColor: 0x4ade80,
    blink: false,
    badgeText: 'text-green-700 dark:text-green-300',
  },
  hold: {
    label: 'Ditahan',
    shortLabel: 'TAHAN',
    hex: '#eab308',
    threeColor: 0xfacc15,
    blink: false,
    badgeText: 'text-amber-700 dark:text-amber-300',
  },
  busy: {
    label: 'Nada sibuk',
    shortLabel: 'SIBUK',
    hex: '#ef4444',
    threeColor: 0xef4444,
    blink: false,
    badgeText: 'text-red-700 dark:text-red-400',
  },
  offline: {
    label: 'PABX Mati',
    shortLabel: 'MATI',
    hex: '#64748b',
    threeColor: 0x475569,
    blink: false,
    badgeText: 'text-slate-500 dark:text-slate-400',
  },
};

export const TRUNK_STATUS_META: Record<
  TrunkStatus,
  {
    label: string;
    hex: string;
    threeColor: number;
    blink: boolean;
    badgeText: string;
  }
> = {
  idle: {
    label: 'Siaga',
    hex: '#15803d',
    threeColor: 0x166534,
    blink: false,
    badgeText: 'text-emerald-700 dark:text-emerald-400',
  },
  ringing: {
    label: 'Berdering',
    hex: '#f97316',
    threeColor: 0xf97316,
    blink: true,
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  outbound: {
    label: 'Keluar',
    hex: '#f97316',
    threeColor: 0xf97316,
    blink: true,
    badgeText: 'text-orange-700 dark:text-orange-300',
  },
  connected: {
    label: 'Bicara',
    hex: '#22c55e',
    threeColor: 0x4ade80,
    blink: false,
    badgeText: 'text-green-700 dark:text-green-300',
  },
  hold: {
    label: 'Ditahan',
    hex: '#eab308',
    threeColor: 0xfacc15,
    blink: false,
    badgeText: 'text-amber-700 dark:text-amber-300',
  },
  fault: {
    label: 'Gangguan',
    hex: '#ef4444',
    threeColor: 0xef4444,
    blink: true,
    badgeText: 'text-red-700 dark:text-red-400',
  },
};
