export type DriverId = 'auto' | 'dafit' | 'standard' | 'huami' | 'fitpro'

export type ConnectionMode = 'disconnected' | 'demo' | 'ble'

export type ScreenShape = 'squircle' | 'square' | 'round'

export type VibrationPattern = 'short' | 'double' | 'heartbeat' | 'sos'

export type ActiveTab =
  | 'dashboard'
  | 'watchface'
  | 'tools'
  | 'notifications'
  | 'devices'

export interface WatchProfile {
  id: string
  name: string
  brand: string
  driverId: Exclude<DriverId, 'auto'>
  screenWidth: number
  screenHeight: number
  screenShape: ScreenShape
  firmwareVersion: string
  chipGuess: string
  lastConnected: string
}

export interface DiscoveredCharacteristic {
  uuid: string
  shortUuid: string
  properties: string[]
  label: string
}

export interface DiscoveredService {
  uuid: string
  shortUuid: string
  label: string
  characteristics: DiscoveredCharacteristic[]
}

export interface BlePacketLog {
  id: string
  timestamp: string
  direction: 'TX' | 'RX' | 'SYS'
  charUuid?: string
  hex: string
  note: string
}

export interface LiveTelemetry {
  heartRate: number
  spo2: number
  steps: number
  stepsGoal: number
  calories: number
  distanceKm: number
  battery: number
  batteryDrainPerDay: number
  rssi: number
  stress: number
  sleepHours: number
  sleepScore: number
  measuringHr: boolean
  lastSyncedAt: string
}

export interface DailyHealthRecord {
  date: string
  dayLabel: string
  steps: number
  goal: number
  avgHr: number
  maxHr: number
  minHr: number
  sleepHours: number
  deepSleepHours: number
  spo2Avg: number
  batteryEnd: number
  waterMl: number
}

export interface HrHistoryPoint {
  time: string
  bpm: number
}

export interface NotificationChannel {
  id: string
  app: string
  enabled: boolean
  pattern: VibrationPattern
}

export interface NotificationFilterConfig {
  vipKeywords: string[]
  muteKeywords: string[]
  dndEnabled: boolean
  dndStart: string
  dndEnd: string
  allowVipInDnd: boolean
  channels: NotificationChannel[]
}

export interface NotificationLogItem {
  id: string
  timestamp: string
  app: string
  sender: string
  message: string
  status: 'forwarded' | 'blocked_keyword' | 'blocked_dnd' | 'blocked_channel' | 'vip_bypass'
  reason: string
  pattern?: VibrationPattern
}

export interface SmartAlertSettings {
  antiLostEnabled: boolean
  rssiThreshold: number
  highHrAlertEnabled: boolean
  highHrThreshold: number
  lowHrThreshold: number
  hydrationEnabled: boolean
  hydrationIntervalMin: number
  eyeRestEnabled: boolean
  postureEnabled: boolean
}

export type ClockStyle = 'bold-digital' | 'split-stacked' | 'minimal-thin' | 'analog-sport'
export type ClockPosition = 'top' | 'center' | 'bottom'

export interface WatchFaceConfig {
  presetId: string
  clockStyle: ClockStyle
  clockPosition: ClockPosition
  textColor: string
  accentColor: string
  glassBackdrop: boolean
  showDate: boolean
  showBattery: boolean
  showSteps: boolean
  showHeartRate: boolean
  zoom: number
  offsetX: number
  offsetY: number
  brightness: number
  contrast: number
  saturation: number
  vignette: number
  endianness: 'big' | 'little'
  backgroundPreset: string
}

export interface SavedWatchFace {
  id: string
  name: string
  createdAt: string
  width: number
  height: number
  shape: ScreenShape
  previewDataUrl: string
  byteSize: number
  config: WatchFaceConfig
}
