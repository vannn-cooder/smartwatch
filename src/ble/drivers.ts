import type { DriverId, VibrationPattern } from '../types/watch'
import { BLE_CHARS, BLE_SERVICES } from './uuids'

export interface WatchDriverMeta {
  id: Exclude<DriverId, 'auto'>
  name: string
  ecosystem: string
  description: string
  supportedModels: string[]
  primaryService: string
  writeChar: string
  notifyChar: string
  supportsCustomWatchFace: boolean
  supportsNotifications: boolean
  supportsHeartRateTrigger: boolean
}

export interface WatchProtocolDriver {
  meta: WatchDriverMeta
  buildSyncTimePacket: (date: Date) => Uint8Array
  buildFindWatchPacket: (pattern?: VibrationPattern) => Uint8Array
  buildHeartRateControlPacket: (enable: boolean) => Uint8Array
  buildNotificationPackets: (
    app: string,
    title: string,
    body: string,
    pattern?: VibrationPattern,
  ) => Uint8Array[]
  buildWatchFaceHeaderPacket: (
    width: number,
    height: number,
    byteLength: number,
    clockPosition: 'top' | 'center' | 'bottom',
  ) => Uint8Array
  parseIncomingNotification: (data: Uint8Array) => {
    heartRate?: number
    steps?: number
    battery?: number
    spo2?: number
    note?: string
  }
}

/**
 * Helper to frame MoYoung / Da Fit protocol packets:
 * [0xFE, 0xEA, 0x10, totalLength, commandId, ...payload]
 */
function buildDaFitFrame(commandId: number, payload: number[]): Uint8Array {
  const totalLen = 5 + payload.length
  return new Uint8Array([0xfe, 0xea, 0x10, totalLen & 0xff, commandId & 0xff, ...payload])
}

function appNameToDaFitType(app: string): number {
  const lower = app.toLowerCase()
  if (lower.includes('call') || lower.includes('telepon')) return 0x00
  if (lower.includes('sms')) return 0x01
  if (lower.includes('wechat')) return 0x02
  if (lower.includes('whatsapp')) return 0x07
  if (lower.includes('instagram')) return 0x0a
  if (lower.includes('telegram')) return 0x0c
  if (lower.includes('gmail') || lower.includes('mail')) return 0x0d
  return 0x08 // Other / Universal alert
}

function chunkBytes(data: Uint8Array, chunkSize = 18): Uint8Array[] {
  const chunks: Uint8Array[] = []
  for (let i = 0; i < data.length; i += chunkSize) {
    chunks.push(data.slice(i, i + chunkSize))
  }
  return chunks
}

/**
 * 1. Da Fit / MoYoung Protocol Driver (B55, Colmi P8/P28/P71, Da Fit Ecosystem)
 */
export const daFitDriver: WatchProtocolDriver = {
  meta: {
    id: 'dafit',
    name: 'Da Fit / MoYoung Engine',
    ecosystem: 'Da Fit (MoYoung)',
    description:
      'Driver utama untuk smartwatch B55, Colmi P8/P28/P71, dan jam kompatibel Da Fit via GATT 0xFEEA.',
    supportedModels: ['B55 Smartwatch', 'Colmi P8 / P28 / P71', 'Haylou Solar Clone', 'Senbono / Zeblaze Da Fit'],
    primaryService: BLE_SERVICES.MOYOUNG_DAFIT,
    writeChar: BLE_CHARS.DAFIT_WRITE,
    notifyChar: BLE_CHARS.DAFIT_NOTIFY,
    supportsCustomWatchFace: true,
    supportsNotifications: true,
    supportsHeartRateTrigger: true,
  },

  buildSyncTimePacket(date: Date) {
    const year = Math.max(0, date.getFullYear() - 2000)
    const month = date.getMonth() + 1
    const day = date.getDate()
    const hour = date.getHours()
    const min = date.getMinutes()
    const sec = date.getSeconds()
    const weekday = date.getDay() === 0 ? 7 : date.getDay()
    return buildDaFitFrame(0x21, [year, month, day, hour, min, sec, weekday])
  },

  buildFindWatchPacket(pattern: VibrationPattern = 'double') {
    const repeat = pattern === 'sos' ? 0x05 : pattern === 'heartbeat' ? 0x03 : pattern === 'double' ? 0x02 : 0x01
    return buildDaFitFrame(0x61, [repeat])
  },

  buildHeartRateControlPacket(enable: boolean) {
    return buildDaFitFrame(0x69, [enable ? 0x01 : 0x00])
  },

  buildNotificationPackets(app: string, title: string, body: string) {
    const typeByte = appNameToDaFitType(app)
    const text = `${title}: ${body}`.slice(0, 120)
    const encoded = new TextEncoder().encode(text)
    const fullFrame = buildDaFitFrame(0x64, [typeByte, ...encoded])
    return chunkBytes(fullFrame, 20)
  },

  buildWatchFaceHeaderPacket(width, height, byteLength, clockPosition) {
    const posCode = clockPosition === 'top' ? 0x01 : clockPosition === 'bottom' ? 0x02 : 0x00
    return buildDaFitFrame(0x7a, [
      (width >> 8) & 0xff,
      width & 0xff,
      (height >> 8) & 0xff,
      height & 0xff,
      (byteLength >> 16) & 0xff,
      (byteLength >> 8) & 0xff,
      byteLength & 0xff,
      posCode,
    ])
  },

  parseIncomingNotification(data: Uint8Array) {
    // MoYoung packet check: FE EA 10 <len> <cmd> <payload...>
    if (data.length >= 6 && data[0] === 0xfe && data[1] === 0xea) {
      const cmd = data[4]
      if (cmd === 0x69 || cmd === 0x6a) {
        const hr = data[5]
        if (hr >= 35 && hr <= 220) {
          return { heartRate: hr, note: `Da Fit Live HR: ${hr} BPM` }
        }
      }
      if (cmd === 0x51 && data.length >= 9) {
        const steps = (data[5] << 16) | (data[6] << 8) | data[7]
        return { steps, note: `Da Fit Step Sync: ${steps} langkah` }
      }
      if (cmd === 0x71 && data.length >= 6) {
        const spo2 = data[5]
        if (spo2 >= 70 && spo2 <= 100) {
          return { spo2, note: `Da Fit SpO2: ${spo2}%` }
        }
      }
    }
    return {}
  },
}

/**
 * 2. Universal Standard Bluetooth SIG Driver (Garmin, Polar, PineTime/InfiniTime, WearOS BLE)
 */
export const standardBleDriver: WatchProtocolDriver = {
  meta: {
    id: 'standard',
    name: 'Universal Standard BLE SIG',
    ecosystem: 'Standard GATT (0x180D / 0x180F / 0x1802)',
    description:
      'Kompatibel dengan hampir semua smartwatch & strap olahraga yang mendukung profil standar Bluetooth SIG.',
    supportedModels: ['PineTime (InfiniTime)', 'Garmin / Polar HR', 'Bangle.js', 'Generic BLE 5.0 Watch'],
    primaryService: BLE_SERVICES.IMMEDIATE_ALERT,
    writeChar: BLE_CHARS.ALERT_LEVEL,
    notifyChar: BLE_CHARS.HR_MEASUREMENT,
    supportsCustomWatchFace: false,
    supportsNotifications: true,
    supportsHeartRateTrigger: true,
  },

  buildSyncTimePacket(date: Date) {
    const year = date.getFullYear()
    return new Uint8Array([
      year & 0xff,
      (year >> 8) & 0xff,
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
      date.getDay() === 0 ? 7 : date.getDay(),
    ])
  },

  buildFindWatchPacket(pattern: VibrationPattern = 'double') {
    // Immediate Alert Level: 0x00 None, 0x01 Mild, 0x02 High
    return new Uint8Array([pattern === 'short' ? 0x01 : 0x02])
  },

  buildHeartRateControlPacket(enable: boolean) {
    return new Uint8Array([enable ? 0x01 : 0x00])
  },

  buildNotificationPackets(_app: string, title: string, body: string) {
    const text = `${title} - ${body}`.slice(0, 80)
    const encoded = new TextEncoder().encode(text)
    return chunkBytes(new Uint8Array([0x05, 0x01, ...encoded]), 20)
  },

  buildWatchFaceHeaderPacket(width, height, byteLength) {
    return new Uint8Array([
      0x57,
      0x46,
      (width >> 8) & 0xff,
      width & 0xff,
      (height >> 8) & 0xff,
      height & 0xff,
      (byteLength >> 8) & 0xff,
      byteLength & 0xff,
    ])
  },

  parseIncomingNotification(data: Uint8Array) {
    // Standard BLE Heart Rate Measurement (0x2A37)
    if (data.length >= 2) {
      const flags = data[0]
      const is16Bit = (flags & 0x01) !== 0
      const hr = is16Bit && data.length >= 3 ? data[1] | (data[2] << 8) : data[1]
      if (hr >= 30 && hr <= 230) {
        return { heartRate: hr, note: `Standard BLE HR: ${hr} BPM` }
      }
    }
    return {}
  },
}

/**
 * 3. Huami / Xiaomi Mi Band & Amazfit Driver
 */
export const huamiDriver: WatchProtocolDriver = {
  meta: {
    id: 'huami',
    name: 'Huami / Mi Band Bridge',
    ecosystem: 'Xiaomi Mi Band / Amazfit (0xFEE0)',
    description: 'Driver modular untuk seri Mi Band & Amazfit menggunakan layanan 0xFEE0 / 0x1802.',
    supportedModels: ['Mi Band 4 / 5 / 6 / 7', 'Amazfit Bip / GTS / GTR'],
    primaryService: BLE_SERVICES.HUAMI_MIBAND_1,
    writeChar: BLE_CHARS.ALERT_LEVEL,
    notifyChar: BLE_CHARS.HR_MEASUREMENT,
    supportsCustomWatchFace: true,
    supportsNotifications: true,
    supportsHeartRateTrigger: true,
  },

  buildSyncTimePacket(date: Date) {
    const year = date.getFullYear()
    return new Uint8Array([
      year & 0xff,
      (year >> 8) & 0xff,
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
      date.getDay() === 0 ? 7 : date.getDay(),
      0x00,
      0x00,
      0x1c,
    ])
  },

  buildFindWatchPacket() {
    return new Uint8Array([0x03]) // High alert vibrate on Mi Band
  },

  buildHeartRateControlPacket(enable: boolean) {
    return new Uint8Array([0x15, 0x01, enable ? 0x01 : 0x00])
  },

  buildNotificationPackets(_app: string, title: string, body: string) {
    const encoded = new TextEncoder().encode(`${title}\n${body}`.slice(0, 100))
    return chunkBytes(new Uint8Array([0x05, 0x01, ...encoded]), 20)
  },

  buildWatchFaceHeaderPacket(width, height, byteLength) {
    return new Uint8Array([
      0x01,
      0x08,
      (width >> 8) & 0xff,
      width & 0xff,
      (height >> 8) & 0xff,
      height & 0xff,
      (byteLength >> 16) & 0xff,
      (byteLength >> 8) & 0xff,
      byteLength & 0xff,
    ])
  },

  parseIncomingNotification(data: Uint8Array) {
    return standardBleDriver.parseIncomingNotification(data)
  },
}

/**
 * 4. FitPro / Y68 / T500 Universal Band Driver
 */
export const fitProDriver: WatchProtocolDriver = {
  meta: {
    id: 'fitpro',
    name: 'FitPro / Universal Band',
    ecosystem: 'FitPro / T500 / Y68 (0xFFF0 / NUS)',
    description: 'Driver untuk gelang & smartwatch populer berbasis aplikasi FitPro / HiWatch.',
    supportedModels: ['Y68 / D20', 'T500 / T55 / Watch 8 Ultra Clone', 'M6 / M7 Band'],
    primaryService: BLE_SERVICES.FITPRO_CUSTOM,
    writeChar: BLE_CHARS.FITPRO_WRITE,
    notifyChar: BLE_CHARS.FITPRO_NOTIFY,
    supportsCustomWatchFace: true,
    supportsNotifications: true,
    supportsHeartRateTrigger: true,
  },

  buildSyncTimePacket(date: Date) {
    const year = Math.max(0, date.getFullYear() - 2000)
    return new Uint8Array([
      0xcd,
      0x00,
      0x0b,
      0x12,
      0x01,
      0x01,
      0x00,
      0x04,
      year,
      date.getMonth() + 1,
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ])
  },

  buildFindWatchPacket() {
    return new Uint8Array([0xcd, 0x00, 0x06, 0x12, 0x01, 0x0b, 0x00, 0x01, 0x01])
  },

  buildHeartRateControlPacket(enable: boolean) {
    return new Uint8Array([0xcd, 0x00, 0x06, 0x18, 0x01, 0x01, 0x00, 0x01, enable ? 0x01 : 0x00])
  },

  buildNotificationPackets(_app: string, title: string, body: string) {
    const encoded = new TextEncoder().encode(`${title}: ${body}`.slice(0, 96))
    return chunkBytes(new Uint8Array([0xcd, 0x00, encoded.length + 5, 0x12, 0x01, 0x12, ...encoded]), 20)
  },

  buildWatchFaceHeaderPacket(width, height, byteLength) {
    return new Uint8Array([
      0xcd,
      0x00,
      0x0a,
      0x20,
      (width >> 8) & 0xff,
      width & 0xff,
      (height >> 8) & 0xff,
      height & 0xff,
      (byteLength >> 16) & 0xff,
      (byteLength >> 8) & 0xff,
      byteLength & 0xff,
    ])
  },

  parseIncomingNotification(data: Uint8Array) {
    if (data.length >= 9 && data[0] === 0xcd && data[3] === 0x18) {
      const hr = data[8]
      if (hr >= 35 && hr <= 220) return { heartRate: hr, note: `FitPro HR: ${hr} BPM` }
    }
    return {}
  },
}

export const WATCH_DRIVERS: Record<Exclude<DriverId, 'auto'>, WatchProtocolDriver> = {
  dafit: daFitDriver,
  standard: standardBleDriver,
  huami: huamiDriver,
  fitpro: fitProDriver,
}

export function autoSelectDriver(serviceUuids: string[]): Exclude<DriverId, 'auto'> {
  const lowerSet = new Set(serviceUuids.map((u) => u.toLowerCase()))
  if (lowerSet.has(BLE_SERVICES.MOYOUNG_DAFIT) || lowerSet.has(BLE_SERVICES.REALTEK_OTA)) {
    return 'dafit'
  }
  if (lowerSet.has(BLE_SERVICES.HUAMI_MIBAND_1) || lowerSet.has(BLE_SERVICES.HUAMI_MIBAND_2)) {
    return 'huami'
  }
  if (lowerSet.has(BLE_SERVICES.FITPRO_CUSTOM) || lowerSet.has(BLE_SERVICES.NORDIC_UART)) {
    return 'fitpro'
  }
  return 'standard'
}
