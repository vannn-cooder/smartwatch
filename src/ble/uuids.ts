/**
 * Known BLE GATT Service & Characteristic UUIDs across smartwatch ecosystems
 * (Da Fit / MoYoung, Standard BLE SIG, Huami/Mi Band, FitPro, Nordic/Realtek OTA).
 */

export const BLE_SERVICES = {
  // Standard Bluetooth SIG
  GENERIC_ACCESS: '00001800-0000-1000-8000-00805f9b34fb',
  GENERIC_ATTRIBUTE: '00001801-0000-1000-8000-00805f9b34fb',
  IMMEDIATE_ALERT: '00001802-0000-1000-8000-00805f9b34fb',
  DEVICE_INFO: '0000180a-0000-1000-8000-00805f9b34fb',
  HEART_RATE: '0000180d-0000-1000-8000-00805f9b34fb',
  BATTERY: '0000180f-0000-1000-8000-00805f9b34fb',
  ALERT_NOTIFICATION: '00001811-0000-1000-8000-00805f9b34fb',

  // MoYoung / Da Fit (B55, Colmi P8/P28/P71, Da Fit ecosystem)
  MOYOUNG_DAFIT: '0000feea-0000-1000-8000-00805f9b34fb',
  REALTEK_OTA: '0000d0ff-3c17-d293-8e48-14fe2e4da212',
  REALTEK_WATCHFACE: '00006287-3c17-d293-8e48-14fe2e4da212',

  // Nordic Semiconductor DFU / UART (PineTime, InfiniTime, Nordic-based Da Fit)
  NORDIC_DFU_SECURE: '0000fe59-0000-1000-8000-00805f9b34fb',
  NORDIC_DFU_LEGACY: '00001530-1212-efde-1523-785feabcd123',
  NORDIC_UART: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',

  // Huami / Xiaomi Mi Band / Amazfit
  HUAMI_MIBAND_1: '0000fee0-0000-1000-8000-00805f9b34fb',
  HUAMI_MIBAND_2: '0000fee1-0000-1000-8000-00805f9b34fb',

  // FitPro / LH719 / T500 / Jieli
  FITPRO_CUSTOM: '0000fff0-0000-1000-8000-00805f9b34fb',
  JIELI_CUSTOM: '0000ae00-0000-1000-8000-00805f9b34fb',
  GOODIX_OTA: 'a6ed0401-d344-460a-8075-b9e8ec90d71b',
} as const

export const BLE_CHARS = {
  // Standard
  BATTERY_LEVEL: '00002a19-0000-1000-8000-00805f9b34fb',
  HR_MEASUREMENT: '00002a37-0000-1000-8000-00805f9b34fb',
  ALERT_LEVEL: '00002a06-0000-1000-8000-00805f9b34fb',
  MODEL_NUMBER: '00002a24-0000-1000-8000-00805f9b34fb',
  FIRMWARE_REV: '00002a26-0000-1000-8000-00805f9b34fb',
  MANUFACTURER: '00002a29-0000-1000-8000-00805f9b34fb',

  // MoYoung / Da Fit
  DAFIT_WRITE: '0000fee2-0000-1000-8000-00805f9b34fb',
  DAFIT_NOTIFY: '0000fee3-0000-1000-8000-00805f9b34fb',
  DAFIT_AUX_WRITE: '0000fee1-0000-1000-8000-00805f9b34fb',
  DAFIT_OTA_DATA: '0000fee5-0000-1000-8000-00805f9b34fb',

  // Nordic UART (FitPro / Custom)
  NUS_RX: '6e400002-b5a3-f393-e0a9-e50e24dcca9e',
  NUS_TX: '6e400003-b5a3-f393-e0a9-e50e24dcca9e',

  // FitPro 0xFFF0
  FITPRO_WRITE: '0000fff2-0000-1000-8000-00805f9b34fb',
  FITPRO_NOTIFY: '0000fff1-0000-1000-8000-00805f9b34fb',
} as const

export const ALL_OPTIONAL_SERVICES: string[] = Object.values(BLE_SERVICES)

export function shortenUuid(uuid: string): string {
  const lower = uuid.toLowerCase()
  if (lower.endsWith('-0000-1000-8000-00805f9b34fb') && lower.startsWith('0000')) {
    return `0x${lower.slice(4, 8).toUpperCase()}`
  }
  return lower.length > 14 ? `${lower.slice(0, 8)}…${lower.slice(-4)}` : lower
}

export function describeUuid(uuid: string): string {
  const lower = uuid.toLowerCase()
  const map: Record<string, string> = {
    [BLE_SERVICES.GENERIC_ACCESS]: 'Generic Access Profile',
    [BLE_SERVICES.GENERIC_ATTRIBUTE]: 'Generic Attribute',
    [BLE_SERVICES.IMMEDIATE_ALERT]: 'Immediate Alert (Find Watch)',
    [BLE_SERVICES.DEVICE_INFO]: 'Device Information',
    [BLE_SERVICES.HEART_RATE]: 'Heart Rate Service',
    [BLE_SERVICES.BATTERY]: 'Battery Service',
    [BLE_SERVICES.ALERT_NOTIFICATION]: 'Alert Notification Service',
    [BLE_SERVICES.MOYOUNG_DAFIT]: 'MoYoung / Da Fit Core Protocol',
    [BLE_SERVICES.REALTEK_OTA]: 'Realtek OTA / WatchFace Engine',
    [BLE_SERVICES.REALTEK_WATCHFACE]: 'Realtek Custom Dial Transfer',
    [BLE_SERVICES.NORDIC_DFU_SECURE]: 'Nordic Secure DFU (nRF52)',
    [BLE_SERVICES.NORDIC_DFU_LEGACY]: 'Nordic Legacy DFU (nRF52)',
    [BLE_SERVICES.NORDIC_UART]: 'Nordic UART Service (NUS)',
    [BLE_SERVICES.HUAMI_MIBAND_1]: 'Huami / Xiaomi Mi Band Core',
    [BLE_SERVICES.HUAMI_MIBAND_2]: 'Huami Auth / Da Fit Auxiliary Write',
    [BLE_SERVICES.FITPRO_CUSTOM]: 'FitPro / Generic Band Service',
    [BLE_SERVICES.JIELI_CUSTOM]: 'Jieli (JL7012) Watch Service',
    [BLE_SERVICES.GOODIX_OTA]: 'Goodix GR5515 OTA Service',
    [BLE_CHARS.BATTERY_LEVEL]: 'Battery Level (%)',
    [BLE_CHARS.HR_MEASUREMENT]: 'Heart Rate Measurement',
    [BLE_CHARS.ALERT_LEVEL]: 'Alert Level (Vibrate)',
    [BLE_CHARS.MODEL_NUMBER]: 'Model Number String',
    [BLE_CHARS.FIRMWARE_REV]: 'Firmware Revision',
    [BLE_CHARS.MANUFACTURER]: 'Manufacturer Name',
    [BLE_CHARS.DAFIT_WRITE]: 'Da Fit Command Write (TX)',
    [BLE_CHARS.DAFIT_NOTIFY]: 'Da Fit Telemetry Notify (RX)',
    [BLE_CHARS.DAFIT_OTA_DATA]: 'Da Fit Binary Stream Data',
    [BLE_CHARS.NUS_RX]: 'Nordic UART Write (TX)',
    [BLE_CHARS.NUS_TX]: 'Nordic UART Notify (RX)',
    [BLE_CHARS.FITPRO_WRITE]: 'FitPro Command Write',
    [BLE_CHARS.FITPRO_NOTIFY]: 'FitPro Telemetry Notify',
  }
  return map[lower] ?? 'Vendor Custom GATT'
}

export function detectChipsetFromServices(serviceUuids: string[]): string {
  const set = new Set(serviceUuids.map((u) => u.toLowerCase()))
  if (set.has(BLE_SERVICES.NORDIC_DFU_SECURE) || set.has(BLE_SERVICES.NORDIC_DFU_LEGACY)) {
    return 'Nordic nRF52 Series (Open-Source Mod Friendly)'
  }
  if (set.has(BLE_SERVICES.REALTEK_OTA) || set.has(BLE_SERVICES.REALTEK_WATCHFACE)) {
    return 'Realtek RTL8762C / RTL8762D (Da Fit Gen-2)'
  }
  if (set.has(BLE_SERVICES.GOODIX_OTA)) {
    return 'Goodix GR5515 (Low-Power BLE SoC)'
  }
  if (set.has(BLE_SERVICES.JIELI_CUSTOM)) {
    return 'Jieli JL7012 / AC701x'
  }
  if (set.has(BLE_SERVICES.MOYOUNG_DAFIT)) {
    return 'MoYoung / Da Fit Compatible SoC (RTL8762 / GR5515)'
  }
  if (set.has(BLE_SERVICES.HUAMI_MIBAND_1)) {
    return 'Huami / Dialog DA1469x / Apollo'
  }
  return 'Universal BLE 5.0 Smartwatch SoC'
}

export function toHexString(bytes: Uint8Array | ArrayBuffer | DataView): string {
  const arr =
    bytes instanceof Uint8Array
      ? bytes
      : bytes instanceof DataView
        ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
        : new Uint8Array(bytes)
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ')
}

export function parseHexString(hex: string): Uint8Array {
  const cleaned = hex.replace(/[^0-9a-fA-F]/g, '')
  if (cleaned.length === 0 || cleaned.length % 2 !== 0) {
    throw new Error('Format hex tidak valid (harus kelipatan 2 karakter hex, misal: FE EA 10 05 61)')
  }
  const result = new Uint8Array(cleaned.length / 2)
  for (let i = 0; i < result.length; i++) {
    result[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16)
  }
  return result
}
