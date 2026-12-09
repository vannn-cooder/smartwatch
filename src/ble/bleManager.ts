import { Capacitor } from '@capacitor/core'
import { BleClient } from '@capacitor-community/bluetooth-le'
import type {
  BlePacketLog,
  DiscoveredCharacteristic,
  DiscoveredService,
  DriverId,
  VibrationPattern,
} from '../types/watch'
import { WATCH_DRIVERS, autoSelectDriver, type WatchProtocolDriver } from './drivers'
import {
  ALL_OPTIONAL_SERVICES,
  BLE_CHARS,
  describeUuid,
  detectChipsetFromServices,
  shortenUuid,
  toHexString,
} from './uuids'

export interface BleTelemetryUpdate {
  heartRate?: number
  steps?: number
  battery?: number
  spo2?: number
  rssi?: number
  firmwareVersion?: string
  manufacturer?: string
}

export interface BleManagerCallbacks {
  onLog: (log: BlePacketLog) => void
  onTelemetry: (update: BleTelemetryUpdate) => void
  onDisconnect: () => void
}

interface NativeCharEntry {
  serviceUuid: string
  charUuid: string
  read: boolean
  write: boolean
  writeWithoutResponse: boolean
  notify: boolean
  indicate: boolean
}

function nowTimeStr(): string {
  const d = new Date()
  return d.toTimeString().slice(0, 8)
}

function makeLog(
  direction: BlePacketLog['direction'],
  hex: string,
  note: string,
  charUuid?: string,
): BlePacketLog {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowTimeStr(),
    direction,
    charUuid,
    hex,
    note,
  }
}

export class UniversalBleManager {
  // Web Bluetooth state
  private device: BluetoothDevice | null = null
  private server: BluetoothRemoteGATTServer | null = null
  private webCharMap = new Map<string, BluetoothRemoteGATTCharacteristic>()

  // Native Android (Capacitor BLE) state
  private nativeDeviceId: string | null = null
  private nativeCharMap = new Map<string, NativeCharEntry>()
  private rssiTimer: ReturnType<typeof setInterval> | null = null

  private activeDriver: WatchProtocolDriver = WATCH_DRIVERS.dafit
  private callbacks: BleManagerCallbacks

  public discoveredServices: DiscoveredService[] = []
  public detectedChipset = 'Unknown'

  constructor(callbacks: BleManagerCallbacks) {
    this.callbacks = callbacks
  }

  public isNativePlatform(): boolean {
    return Capacitor.isNativePlatform()
  }

  public isWebBluetoothSupported(): boolean {
    if (this.isNativePlatform()) return true
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator
  }

  public isConnected(): boolean {
    if (this.isNativePlatform()) return this.nativeDeviceId !== null
    return Boolean(this.server && this.server.connected)
  }

  public getDriver(): WatchProtocolDriver {
    return this.activeDriver
  }

  public setDriver(driverId: Exclude<DriverId, 'auto'>): void {
    this.activeDriver = WATCH_DRIVERS[driverId]
    this.callbacks.onLog(
      makeLog('SYS', '--', `Driver aktif diubah ke: ${this.activeDriver.meta.name}`),
    )
  }

  public async connect(preferredDriver: DriverId = 'auto'): Promise<{
    deviceName: string
    deviceId: string
    driverId: Exclude<DriverId, 'auto'>
    chipset: string
    firmwareVersion: string
    services: DiscoveredService[]
  }> {
    if (this.isNativePlatform()) {
      return this.connectNative(preferredDriver)
    }
    return this.connectWeb(preferredDriver)
  }

  /**
   * Native Android / iOS BLE connection via @capacitor-community/bluetooth-le
   */
  private async connectNative(preferredDriver: DriverId): Promise<{
    deviceName: string
    deviceId: string
    driverId: Exclude<DriverId, 'auto'>
    chipset: string
    firmwareVersion: string
    services: DiscoveredService[]
  }> {
    this.callbacks.onLog(
      makeLog('SYS', '--', 'Menginisialisasi Native Android Bluetooth LE...'),
    )

    await BleClient.initialize({ androidNeverForLocation: false })
    const enabled = await BleClient.isEnabled()
    if (!enabled) {
      try {
        await BleClient.requestEnable()
      } catch {
        throw new Error('Aktifkan Bluetooth di HP Android kamu terlebih dahulu.')
      }
    }

    const bleDevice = await BleClient.requestDevice({
      optionalServices: ALL_OPTIONAL_SERVICES,
    })

    const deviceName = bleDevice.name || 'Smartwatch BLE'
    this.callbacks.onLog(makeLog('SYS', '--', `Menghubungkan Native BLE ke ${deviceName}...`))

    await BleClient.connect(bleDevice.deviceId, () => {
      this.stopRssiPolling()
      this.nativeDeviceId = null
      this.nativeCharMap.clear()
      this.callbacks.onLog(makeLog('SYS', '--', `Koneksi Native BLE terputus dari ${deviceName}`))
      this.callbacks.onDisconnect()
    })

    this.nativeDeviceId = bleDevice.deviceId
    this.nativeCharMap.clear()
    this.discoveredServices = []

    const services = await BleClient.getServices(bleDevice.deviceId)
    const serviceUuids: string[] = []

    for (const svc of services) {
      const svcUuid = svc.uuid.toLowerCase()
      serviceUuids.push(svcUuid)
      const chars: DiscoveredCharacteristic[] = []

      for (const ch of svc.characteristics) {
        const chUuid = ch.uuid.toLowerCase()
        const props: string[] = []
        if (ch.properties.read) props.push('READ')
        if (ch.properties.write) props.push('WRITE')
        if (ch.properties.writeWithoutResponse) props.push('WRITE_NR')
        if (ch.properties.notify) props.push('NOTIFY')
        if (ch.properties.indicate) props.push('INDICATE')

        this.nativeCharMap.set(chUuid, {
          serviceUuid: svc.uuid,
          charUuid: ch.uuid,
          read: Boolean(ch.properties.read),
          write: Boolean(ch.properties.write),
          writeWithoutResponse: Boolean(ch.properties.writeWithoutResponse),
          notify: Boolean(ch.properties.notify),
          indicate: Boolean(ch.properties.indicate),
        })

        chars.push({
          uuid: chUuid,
          shortUuid: shortenUuid(chUuid),
          properties: props,
          label: describeUuid(chUuid),
        })
      }

      this.discoveredServices.push({
        uuid: svcUuid,
        shortUuid: shortenUuid(svcUuid),
        label: describeUuid(svcUuid),
        characteristics: chars,
      })
    }

    this.detectedChipset = detectChipsetFromServices(serviceUuids)
    const selectedId =
      preferredDriver === 'auto' ? autoSelectDriver(serviceUuids) : preferredDriver
    this.activeDriver = WATCH_DRIVERS[selectedId]

    this.callbacks.onLog(
      makeLog(
        'SYS',
        '--',
        `Native BLE Terhubung! ${this.discoveredServices.length} Services. Driver: ${this.activeDriver.meta.name}. Chip: ${this.detectedChipset}`,
      ),
    )

    let firmwareVersion = 'v2.4-BLE'
    const decoder = new TextDecoder()

    const bat = this.nativeCharMap.get(BLE_CHARS.BATTERY_LEVEL)
    if (bat && bat.read) {
      try {
        const val = await BleClient.read(bleDevice.deviceId, bat.serviceUuid, bat.charUuid)
        const pct = val.getUint8(0)
        this.callbacks.onTelemetry({ battery: pct })
        this.callbacks.onLog(
          makeLog('RX', toHexString(val), `Battery Level dibaca: ${pct}%`, BLE_CHARS.BATTERY_LEVEL),
        )
      } catch {
        // ignore
      }
    }

    const fwEntry = this.nativeCharMap.get(BLE_CHARS.FIRMWARE_REV)
    if (fwEntry && fwEntry.read) {
      try {
        const val = await BleClient.read(bleDevice.deviceId, fwEntry.serviceUuid, fwEntry.charUuid)
        const fw = decoder.decode(val).replace(/\0/g, '').trim()
        if (fw) {
          firmwareVersion = fw
          this.callbacks.onTelemetry({ firmwareVersion: fw })
        }
      } catch {
        // ignore
      }
    }

    // Subscribe to notifications natively
    const notifyCandidates = [
      this.activeDriver.meta.notifyChar,
      BLE_CHARS.DAFIT_NOTIFY,
      BLE_CHARS.HR_MEASUREMENT,
      BLE_CHARS.BATTERY_LEVEL,
      BLE_CHARS.NUS_TX,
      BLE_CHARS.FITPRO_NOTIFY,
    ]
    const subscribed = new Set<string>()
    for (const uuid of notifyCandidates) {
      if (subscribed.has(uuid)) continue
      const entry = this.nativeCharMap.get(uuid)
      if (entry && (entry.notify || entry.indicate)) {
        try {
          await BleClient.startNotifications(
            bleDevice.deviceId,
            entry.serviceUuid,
            entry.charUuid,
            (val) => this.handleIncomingBytes(uuid, val),
          )
          subscribed.add(uuid)
          this.callbacks.onLog(
            makeLog('SYS', '--', `Native Notify aktif pada ${shortenUuid(uuid)}`, uuid),
          )
        } catch {
          // ignore
        }
      }
    }

    // Real-time native RSSI polling for Anti-Lost Proximity Radar
    this.startRssiPolling(bleDevice.deviceId)

    return {
      deviceName,
      deviceId: bleDevice.deviceId,
      driverId: selectedId,
      chipset: this.detectedChipset,
      firmwareVersion,
      services: this.discoveredServices,
    }
  }

  private startRssiPolling(deviceId: string): void {
    this.stopRssiPolling()
    const poll = async () => {
      if (this.nativeDeviceId !== deviceId) return
      try {
        const rssi = await BleClient.readRssi(deviceId)
        this.callbacks.onTelemetry({ rssi })
      } catch {
        // ignore transient rssi read errors
      }
    }
    poll().catch(() => {})
    this.rssiTimer = setInterval(() => {
      poll().catch(() => {})
    }, 2500)
  }

  private stopRssiPolling(): void {
    if (this.rssiTimer) {
      clearInterval(this.rssiTimer)
      this.rssiTimer = null
    }
  }

  /**
   * Browser Web Bluetooth API connection (Chrome / Edge PC & Android)
   */
  private async connectWeb(preferredDriver: DriverId): Promise<{
    deviceName: string
    deviceId: string
    driverId: Exclude<DriverId, 'auto'>
    chipset: string
    firmwareVersion: string
    services: DiscoveredService[]
  }> {
    if (!this.isWebBluetoothSupported()) {
      throw new Error(
        'Browser ini tidak mendukung Web Bluetooth. Gunakan Google Chrome / Edge di Windows, macOS, atau Android.',
      )
    }

    this.callbacks.onLog(
      makeLog('SYS', '--', 'Membuka pemindai Web Bluetooth (acceptAllDevices + semua GATT)...'),
    )

    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: ALL_OPTIONAL_SERVICES,
    })

    this.device = device
    device.addEventListener('gattserverdisconnected', () => {
      this.callbacks.onLog(
        makeLog('SYS', '--', `Koneksi BLE terputus dari ${device.name ?? 'Smartwatch'}`),
      )
      this.webCharMap.clear()
      this.callbacks.onDisconnect()
    })

    if (!device.gatt) {
      throw new Error('Perangkat ini tidak memiliki GATT server.')
    }

    this.callbacks.onLog(makeLog('SYS', '--', `Menghubungkan ke ${device.name ?? device.id}...`))
    const server = await device.gatt.connect()
    this.server = server
    this.webCharMap.clear()
    this.discoveredServices = []

    const services = await server.getPrimaryServices()
    const serviceUuids: string[] = []

    for (const svc of services) {
      const svcUuid = svc.uuid.toLowerCase()
      serviceUuids.push(svcUuid)
      const chars: DiscoveredCharacteristic[] = []
      try {
        const gattChars = await svc.getCharacteristics()
        for (const ch of gattChars) {
          const chUuid = ch.uuid.toLowerCase()
          this.webCharMap.set(chUuid, ch)
          const props: string[] = []
          if (ch.properties.read) props.push('READ')
          if (ch.properties.write) props.push('WRITE')
          if (ch.properties.writeWithoutResponse) props.push('WRITE_NR')
          if (ch.properties.notify) props.push('NOTIFY')
          if (ch.properties.indicate) props.push('INDICATE')

          chars.push({
            uuid: chUuid,
            shortUuid: shortenUuid(chUuid),
            properties: props,
            label: describeUuid(chUuid),
          })
        }
      } catch {
        // Some protected vendor services disallow listing characteristics
      }

      this.discoveredServices.push({
        uuid: svcUuid,
        shortUuid: shortenUuid(svcUuid),
        label: describeUuid(svcUuid),
        characteristics: chars,
      })
    }

    this.detectedChipset = detectChipsetFromServices(serviceUuids)
    const selectedId =
      preferredDriver === 'auto' ? autoSelectDriver(serviceUuids) : preferredDriver
    this.activeDriver = WATCH_DRIVERS[selectedId]

    this.callbacks.onLog(
      makeLog(
        'SYS',
        '--',
        `Terhubung! ${this.discoveredServices.length} GATT Services ditemukan. Driver: ${this.activeDriver.meta.name}. Chipset: ${this.detectedChipset}`,
      ),
    )

    let firmwareVersion = 'v2.4-BLE'
    await this.readStandardWebDeviceInfo((fw) => {
      firmwareVersion = fw
    })
    await this.subscribeWebTelemetry()

    return {
      deviceName: device.name || 'Smartwatch BLE',
      deviceId: device.id,
      driverId: selectedId,
      chipset: this.detectedChipset,
      firmwareVersion,
      services: this.discoveredServices,
    }
  }

  private handleIncomingBytes(uuid: string, value: DataView): void {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength)

    if (uuid === BLE_CHARS.BATTERY_LEVEL && bytes.length >= 1) {
      this.callbacks.onTelemetry({ battery: bytes[0] })
      this.callbacks.onLog(makeLog('RX', toHexString(bytes), `Battery Update: ${bytes[0]}%`, uuid))
      return
    }

    const parsed =
      uuid === BLE_CHARS.HR_MEASUREMENT
        ? WATCH_DRIVERS.standard.parseIncomingNotification(bytes)
        : this.activeDriver.parseIncomingNotification(bytes)

    if (parsed.heartRate || parsed.steps || parsed.spo2 || parsed.battery) {
      this.callbacks.onTelemetry(parsed)
    }
    this.callbacks.onLog(
      makeLog('RX', toHexString(bytes), parsed.note ?? 'Telemetry packet diterima', uuid),
    )
  }

  private async readStandardWebDeviceInfo(onFirmware: (fw: string) => void): Promise<void> {
    const decoder = new TextDecoder()

    const batteryChar = this.webCharMap.get(BLE_CHARS.BATTERY_LEVEL)
    if (batteryChar && batteryChar.properties.read) {
      try {
        const val = await batteryChar.readValue()
        const pct = val.getUint8(0)
        this.callbacks.onTelemetry({ battery: pct })
        this.callbacks.onLog(
          makeLog('RX', toHexString(val), `Battery Level dibaca: ${pct}%`, BLE_CHARS.BATTERY_LEVEL),
        )
      } catch {
        // ignore
      }
    }

    const fwChar = this.webCharMap.get(BLE_CHARS.FIRMWARE_REV)
    if (fwChar && fwChar.properties.read) {
      try {
        const val = await fwChar.readValue()
        const fw = decoder.decode(val).replace(/\0/g, '').trim()
        if (fw) {
          onFirmware(fw)
          this.callbacks.onTelemetry({ firmwareVersion: fw })
          this.callbacks.onLog(
            makeLog('RX', toHexString(val), `Firmware: ${fw}`, BLE_CHARS.FIRMWARE_REV),
          )
        }
      } catch {
        // ignore
      }
    }
  }

  private async subscribeWebTelemetry(): Promise<void> {
    const notifyCandidates = [
      this.activeDriver.meta.notifyChar,
      BLE_CHARS.DAFIT_NOTIFY,
      BLE_CHARS.HR_MEASUREMENT,
      BLE_CHARS.BATTERY_LEVEL,
      BLE_CHARS.NUS_TX,
      BLE_CHARS.FITPRO_NOTIFY,
    ]
    const subscribed = new Set<string>()

    for (const uuid of notifyCandidates) {
      if (subscribed.has(uuid)) continue
      const ch = this.webCharMap.get(uuid)
      if (ch && (ch.properties.notify || ch.properties.indicate)) {
        try {
          await ch.startNotifications()
          subscribed.add(uuid)
          ch.addEventListener('characteristicvaluechanged', (evt: Event) => {
            const target = evt.target as BluetoothRemoteGATTCharacteristic
            if (!target.value) return
            this.handleIncomingBytes(uuid, target.value)
          })
          this.callbacks.onLog(
            makeLog('SYS', '--', `Berlangganan notifikasi pada ${shortenUuid(uuid)}`, uuid),
          )
        } catch {
          // ignore
        }
      }
    }
  }

  public disconnect(): void {
    this.stopRssiPolling()
    if (this.isNativePlatform() && this.nativeDeviceId) {
      const id = this.nativeDeviceId
      this.nativeDeviceId = null
      this.nativeCharMap.clear()
      BleClient.disconnect(id).catch(() => {})
      return
    }
    if (this.device?.gatt?.connected) {
      this.device.gatt.disconnect()
    }
    this.server = null
    this.webCharMap.clear()
  }

  private findWritableNativeChar(preferredUuid?: string): NativeCharEntry | null {
    const candidates = [
      preferredUuid,
      this.activeDriver.meta.writeChar,
      BLE_CHARS.DAFIT_WRITE,
      BLE_CHARS.DAFIT_AUX_WRITE,
      BLE_CHARS.ALERT_LEVEL,
      BLE_CHARS.NUS_RX,
      BLE_CHARS.FITPRO_WRITE,
    ].filter((u): u is string => Boolean(u))

    for (const uuid of candidates) {
      const entry = this.nativeCharMap.get(uuid.toLowerCase())
      if (entry && (entry.write || entry.writeWithoutResponse)) return entry
    }
    for (const entry of this.nativeCharMap.values()) {
      if (entry.write || entry.writeWithoutResponse) return entry
    }
    return null
  }

  private findWritableWebChar(preferredUuid?: string): BluetoothRemoteGATTCharacteristic | null {
    const candidates = [
      preferredUuid,
      this.activeDriver.meta.writeChar,
      BLE_CHARS.DAFIT_WRITE,
      BLE_CHARS.DAFIT_AUX_WRITE,
      BLE_CHARS.ALERT_LEVEL,
      BLE_CHARS.NUS_RX,
      BLE_CHARS.FITPRO_WRITE,
    ].filter((u): u is string => Boolean(u))

    for (const uuid of candidates) {
      const ch = this.webCharMap.get(uuid.toLowerCase())
      if (ch && (ch.properties.write || ch.properties.writeWithoutResponse)) {
        return ch
      }
    }

    for (const ch of this.webCharMap.values()) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) {
        return ch
      }
    }
    return null
  }

  public async writePacket(
    bytes: Uint8Array,
    note: string,
    targetCharUuid?: string,
  ): Promise<boolean> {
    const copy = bytes.slice()

    if (this.isNativePlatform()) {
      if (!this.nativeDeviceId) return false
      const entry = this.findWritableNativeChar(targetCharUuid)
      if (!entry) {
        this.callbacks.onLog(
          makeLog('SYS', toHexString(bytes), `[Gagal] Tidak ada GATT Characteristic writable (${note})`),
        )
        return false
      }
      const dv = new DataView(copy.buffer)
      if (entry.writeWithoutResponse) {
        await BleClient.writeWithoutResponse(this.nativeDeviceId, entry.serviceUuid, entry.charUuid, dv)
      } else {
        await BleClient.write(this.nativeDeviceId, entry.serviceUuid, entry.charUuid, dv)
      }
      this.callbacks.onLog(makeLog('TX', toHexString(bytes), note, entry.charUuid))
      return true
    }

    const ch = this.findWritableWebChar(targetCharUuid)
    if (!ch) {
      this.callbacks.onLog(
        makeLog('SYS', toHexString(bytes), `[Gagal] Tidak ada GATT Characteristic yang bisa ditulis (${note})`),
      )
      return false
    }

    if (ch.properties.writeWithoutResponse) {
      await ch.writeValueWithoutResponse(copy.buffer)
    } else {
      await ch.writeValue(copy.buffer)
    }

    this.callbacks.onLog(makeLog('TX', toHexString(bytes), note, ch.uuid))
    return true
  }

  public async syncTime(): Promise<boolean> {
    const pkt = this.activeDriver.buildSyncTimePacket(new Date())
    return this.writePacket(pkt, `Sync Waktu (${this.activeDriver.meta.name})`)
  }

  public async findWatch(pattern: VibrationPattern = 'double'): Promise<boolean> {
    const pkt = this.activeDriver.buildFindWatchPacket(pattern)
    const target =
      this.activeDriver.meta.id === 'standard' ? BLE_CHARS.ALERT_LEVEL : this.activeDriver.meta.writeChar
    return this.writePacket(pkt, `Find Watch / Getar (${pattern})`, target)
  }

  public async setHeartRateMeasure(enable: boolean): Promise<boolean> {
    const pkt = this.activeDriver.buildHeartRateControlPacket(enable)
    return this.writePacket(pkt, enable ? 'Mulai Ukur Detak Jantung' : 'Hentikan Ukur HR')
  }

  public async pushNotification(
    app: string,
    sender: string,
    message: string,
    pattern: VibrationPattern = 'short',
  ): Promise<boolean> {
    const packets = this.activeDriver.buildNotificationPackets(app, sender, message, pattern)
    let ok = true
    for (let i = 0; i < packets.length; i++) {
      const sent = await this.writePacket(
        packets[i],
        `Notifikasi [${app}] ${sender} (${i + 1}/${packets.length})`,
      )
      ok = ok && sent
      if (packets.length > 1) {
        await new Promise((r) => setTimeout(r, 35))
      }
    }
    return ok
  }

  public async pushWatchFaceRgb565(
    rgb565Data: Uint8Array,
    width: number,
    height: number,
    clockPosition: 'top' | 'center' | 'bottom',
    onProgress: (percent: number, sentBytes: number) => void,
    chunkSize = 180,
  ): Promise<boolean> {
    const header = this.activeDriver.buildWatchFaceHeaderPacket(
      width,
      height,
      rgb565Data.length,
      clockPosition,
    )
    const headerOk = await this.writePacket(
      header,
      `WatchFace Header ${width}x${height} (${(rgb565Data.length / 1024).toFixed(1)} KB RGB565)`,
    )
    if (!headerOk) return false

    const hasOta = this.isNativePlatform()
      ? this.nativeCharMap.has(BLE_CHARS.DAFIT_OTA_DATA)
      : this.webCharMap.has(BLE_CHARS.DAFIT_OTA_DATA)
    const hasAux = this.isNativePlatform()
      ? this.nativeCharMap.has(BLE_CHARS.DAFIT_AUX_WRITE)
      : this.webCharMap.has(BLE_CHARS.DAFIT_AUX_WRITE)

    const dataChar = hasOta
      ? BLE_CHARS.DAFIT_OTA_DATA
      : hasAux
        ? BLE_CHARS.DAFIT_AUX_WRITE
        : this.activeDriver.meta.writeChar

    const total = rgb565Data.length
    let offset = 0
    let seq = 0

    while (offset < total) {
      const slice = rgb565Data.slice(offset, offset + chunkSize)

      if (this.isNativePlatform()) {
        if (!this.nativeDeviceId) return false
        const entry = this.findWritableNativeChar(dataChar)
        if (!entry) return false
        const dv = new DataView(slice.slice().buffer)
        if (entry.writeWithoutResponse) {
          await BleClient.writeWithoutResponse(this.nativeDeviceId, entry.serviceUuid, entry.charUuid, dv)
        } else {
          await BleClient.write(this.nativeDeviceId, entry.serviceUuid, entry.charUuid, dv)
        }
      } else {
        const ch = this.findWritableWebChar(dataChar)
        if (!ch) return false
        const buf = slice.slice().buffer
        if (ch.properties.writeWithoutResponse) {
          await ch.writeValueWithoutResponse(buf)
        } else {
          await ch.writeValue(buf)
        }
      }

      offset += slice.length
      seq++
      onProgress(Math.min(100, Math.round((offset / total) * 100)), offset)

      if (seq === 1 || offset >= total || seq % 60 === 0) {
        this.callbacks.onLog(
          makeLog(
            'TX',
            `${toHexString(slice.slice(0, 8))} … (${slice.length}B)`,
            `WatchFace RGB565 Chunk #${seq} (${Math.round((offset / total) * 100)}%)`,
            dataChar,
          ),
        )
      }
      await new Promise((r) => setTimeout(r, 12))
    }

    return true
  }
}
