import type {
  DailyHealthRecord,
  DiscoveredService,
  HrHistoryPoint,
  LiveTelemetry,
  NotificationFilterConfig,
  ScreenShape,
  SmartAlertSettings,
  WatchFaceConfig,
  WatchProfile,
} from '../types/watch'
import { BLE_CHARS, BLE_SERVICES, describeUuid, shortenUuid } from '../ble/uuids'

export interface WatchResolutionPreset {
  id: string
  label: string
  width: number
  height: number
  shape: ScreenShape
  note: string
}

export const WATCH_RESOLUTION_PRESETS: WatchResolutionPreset[] = [
  {
    id: 'b55',
    label: 'B55 Smartwatch (Da Fit)',
    width: 240,
    height: 280,
    shape: 'squircle',
    note: 'Default layar B55 / Colmi P28',
  },
  {
    id: 'square240',
    label: 'Classic Square 240×240',
    width: 240,
    height: 240,
    shape: 'square',
    note: 'Colmi P8 / PineTime / FitPro',
  },
  {
    id: 'round360',
    label: 'Round AMOLED 360×360',
    width: 360,
    height: 360,
    shape: 'round',
    note: 'Layar bulat standar Da Fit',
  },
  {
    id: 'round454',
    label: 'Round HD 454×454',
    width: 454,
    height: 454,
    shape: 'round',
    note: 'AMOLED resolusi tinggi',
  },
  {
    id: 'band172',
    label: 'Smart Band 172×320',
    width: 172,
    height: 320,
    shape: 'squircle',
    note: 'Mi Band / gelang layar tinggi',
  },
]

export const DEFAULT_WATCH_PROFILES: WatchProfile[] = [
  {
    id: 'b55-default',
    name: 'B55 Smartwatch',
    brand: 'Da Fit / MoYoung',
    driverId: 'dafit',
    screenWidth: 240,
    screenHeight: 280,
    screenShape: 'squircle',
    firmwareVersion: 'MOY-B55-2.4.1',
    chipGuess: 'Realtek RTL8762D (Da Fit Gen-2)',
    lastConnected: 'Baru saja',
  },
  {
    id: 'miband-profile',
    name: 'Mi Smart Band 7',
    brand: 'Huami / Xiaomi',
    driverId: 'huami',
    screenWidth: 172,
    screenHeight: 320,
    screenShape: 'squircle',
    firmwareVersion: 'V1.28.0.4',
    chipGuess: 'Huami / Dialog DA1469x',
    lastConnected: '2 hari lalu',
  },
  {
    id: 'pinetime-profile',
    name: 'InfiniTime Watch',
    brand: 'Standard BLE SIG',
    driverId: 'standard',
    screenWidth: 240,
    screenHeight: 240,
    screenShape: 'square',
    firmwareVersion: 'InfiniTime 1.14.0',
    chipGuess: 'Nordic nRF52832 (Open-Source Mod Friendly)',
    lastConnected: '5 hari lalu',
  },
]

export const DEMO_B55_SERVICES: DiscoveredService[] = [
  {
    uuid: BLE_SERVICES.MOYOUNG_DAFIT,
    shortUuid: shortenUuid(BLE_SERVICES.MOYOUNG_DAFIT),
    label: describeUuid(BLE_SERVICES.MOYOUNG_DAFIT),
    characteristics: [
      {
        uuid: BLE_CHARS.DAFIT_WRITE,
        shortUuid: shortenUuid(BLE_CHARS.DAFIT_WRITE),
        properties: ['WRITE', 'WRITE_NR'],
        label: describeUuid(BLE_CHARS.DAFIT_WRITE),
      },
      {
        uuid: BLE_CHARS.DAFIT_NOTIFY,
        shortUuid: shortenUuid(BLE_CHARS.DAFIT_NOTIFY),
        properties: ['NOTIFY'],
        label: describeUuid(BLE_CHARS.DAFIT_NOTIFY),
      },
      {
        uuid: BLE_CHARS.DAFIT_OTA_DATA,
        shortUuid: shortenUuid(BLE_CHARS.DAFIT_OTA_DATA),
        properties: ['WRITE_NR'],
        label: describeUuid(BLE_CHARS.DAFIT_OTA_DATA),
      },
    ],
  },
  {
    uuid: BLE_SERVICES.REALTEK_OTA,
    shortUuid: shortenUuid(BLE_SERVICES.REALTEK_OTA),
    label: describeUuid(BLE_SERVICES.REALTEK_OTA),
    characteristics: [
      {
        uuid: BLE_CHARS.DAFIT_AUX_WRITE,
        shortUuid: shortenUuid(BLE_CHARS.DAFIT_AUX_WRITE),
        properties: ['WRITE', 'WRITE_NR'],
        label: describeUuid(BLE_CHARS.DAFIT_AUX_WRITE),
      },
    ],
  },
  {
    uuid: BLE_SERVICES.HEART_RATE,
    shortUuid: shortenUuid(BLE_SERVICES.HEART_RATE),
    label: describeUuid(BLE_SERVICES.HEART_RATE),
    characteristics: [
      {
        uuid: BLE_CHARS.HR_MEASUREMENT,
        shortUuid: shortenUuid(BLE_CHARS.HR_MEASUREMENT),
        properties: ['NOTIFY'],
        label: describeUuid(BLE_CHARS.HR_MEASUREMENT),
      },
    ],
  },
  {
    uuid: BLE_SERVICES.BATTERY,
    shortUuid: shortenUuid(BLE_SERVICES.BATTERY),
    label: describeUuid(BLE_SERVICES.BATTERY),
    characteristics: [
      {
        uuid: BLE_CHARS.BATTERY_LEVEL,
        shortUuid: shortenUuid(BLE_CHARS.BATTERY_LEVEL),
        properties: ['READ', 'NOTIFY'],
        label: describeUuid(BLE_CHARS.BATTERY_LEVEL),
      },
    ],
  },
  {
    uuid: BLE_SERVICES.IMMEDIATE_ALERT,
    shortUuid: shortenUuid(BLE_SERVICES.IMMEDIATE_ALERT),
    label: describeUuid(BLE_SERVICES.IMMEDIATE_ALERT),
    characteristics: [
      {
        uuid: BLE_CHARS.ALERT_LEVEL,
        shortUuid: shortenUuid(BLE_CHARS.ALERT_LEVEL),
        properties: ['WRITE_NR'],
        label: describeUuid(BLE_CHARS.ALERT_LEVEL),
      },
    ],
  },
]

export const DEFAULT_TELEMETRY: LiveTelemetry = {
  heartRate: 74,
  spo2: 98,
  steps: 6842,
  stepsGoal: 8500,
  calories: 312,
  distanceKm: 5.14,
  battery: 82,
  batteryDrainPerDay: 11.5,
  rssi: -58,
  stress: 28,
  sleepHours: 7.4,
  sleepScore: 86,
  measuringHr: false,
  lastSyncedAt: 'Baru saja',
}

export const INITIAL_WEEKLY_HEALTH: DailyHealthRecord[] = [
  { date: '2026-12-03', dayLabel: 'Kam', steps: 7420, goal: 8500, avgHr: 72, maxHr: 124, minHr: 56, sleepHours: 6.9, deepSleepHours: 1.8, spo2Avg: 98, batteryEnd: 94, waterMl: 1750 },
  { date: '2026-12-04', dayLabel: 'Jum', steps: 9180, goal: 8500, avgHr: 76, maxHr: 138, minHr: 58, sleepHours: 7.5, deepSleepHours: 2.2, spo2Avg: 98, batteryEnd: 83, waterMl: 2250 },
  { date: '2026-12-05', dayLabel: 'Sab', steps: 11240, goal: 8500, avgHr: 79, maxHr: 149, minHr: 55, sleepHours: 8.1, deepSleepHours: 2.5, spo2Avg: 99, batteryEnd: 71, waterMl: 2500 },
  { date: '2026-12-06', dayLabel: 'Min', steps: 5890, goal: 8500, avgHr: 69, maxHr: 112, minHr: 54, sleepHours: 7.8, deepSleepHours: 2.3, spo2Avg: 98, batteryEnd: 60, waterMl: 1500 },
  { date: '2026-12-07', dayLabel: 'Sen', steps: 8640, goal: 8500, avgHr: 74, maxHr: 131, minHr: 57, sleepHours: 6.6, deepSleepHours: 1.7, spo2Avg: 97, batteryEnd: 48, waterMl: 2000 },
  { date: '2026-12-08', dayLabel: 'Sel', steps: 8010, goal: 8500, avgHr: 73, maxHr: 127, minHr: 56, sleepHours: 7.2, deepSleepHours: 2.0, spo2Avg: 98, batteryEnd: 94, waterMl: 2000 },
  { date: '2026-12-09', dayLabel: 'Rab', steps: 6842, goal: 8500, avgHr: 74, maxHr: 119, minHr: 57, sleepHours: 7.4, deepSleepHours: 2.1, spo2Avg: 98, batteryEnd: 82, waterMl: 1500 },
]

export const INITIAL_HR_HISTORY: HrHistoryPoint[] = [
  { time: '06:00', bpm: 59 },
  { time: '08:00', bpm: 78 },
  { time: '10:00', bpm: 72 },
  { time: '12:00', bpm: 84 },
  { time: '14:00', bpm: 75 },
  { time: '16:00', bpm: 74 },
]

export const DEFAULT_NOTIFICATION_CONFIG: NotificationFilterConfig = {
  vipKeywords: ['OTP', 'Transfer', 'Urgent', 'Darurat', 'Bos', 'Ibu'],
  muteKeywords: ['Promo', 'Diskon', 'Cashback', 'Voucher', 'Flash Sale'],
  dndEnabled: true,
  dndStart: '22:30',
  dndEnd: '06:30',
  allowVipInDnd: true,
  channels: [
    { id: 'wa', app: 'WhatsApp', enabled: true, pattern: 'double' },
    { id: 'tg', app: 'Telegram', enabled: true, pattern: 'short' },
    { id: 'call', app: 'Panggilan Masuk', enabled: true, pattern: 'sos' },
    { id: 'bank', app: 'Mobile Banking / OTP', enabled: true, pattern: 'heartbeat' },
    { id: 'ig', app: 'Instagram', enabled: false, pattern: 'short' },
    { id: 'mail', app: 'Gmail', enabled: true, pattern: 'short' },
  ],
}

export const DEFAULT_SMART_ALERTS: SmartAlertSettings = {
  antiLostEnabled: true,
  rssiThreshold: -80,
  highHrAlertEnabled: true,
  highHrThreshold: 125,
  lowHrThreshold: 48,
  hydrationEnabled: true,
  hydrationIntervalMin: 60,
  eyeRestEnabled: true,
  postureEnabled: false,
}

export const DEFAULT_WATCHFACE_CONFIG: WatchFaceConfig = {
  presetId: 'b55',
  clockStyle: 'split-stacked',
  clockPosition: 'center',
  textColor: '#ffffff',
  accentColor: '#10b981',
  glassBackdrop: true,
  showDate: true,
  showBattery: true,
  showSteps: true,
  showHeartRate: true,
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  brightness: 100,
  contrast: 105,
  saturation: 110,
  vignette: 32,
  endianness: 'big',
  backgroundPreset: 'emerald-aurora',
}

export const BUILTIN_BACKGROUNDS = [
  { id: 'emerald-aurora', name: 'Emerald Aurora', swatch: 'linear-gradient(135deg, #064e3b, #0284c7, #020617)' },
  { id: 'carbon-grid', name: 'Sport Carbon', swatch: 'linear-gradient(135deg, #0f172a, #1e293b, #090d16)' },
  { id: 'solar-flare', name: 'Solar Flare', swatch: 'linear-gradient(135deg, #7c2d12, #ea580c, #0f172a)' },
  { id: 'cyber-violet', name: 'Cyber Nebula', swatch: 'linear-gradient(135deg, #312e81, #a21caf, #020617)' },
  { id: 'ocean-depth', name: 'Abyssal Cyan', swatch: 'linear-gradient(135deg, #083344, #06b6d4, #020617)' },
] as const
