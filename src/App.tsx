import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  Bell,
  Bluetooth,
  CheckCircle2,
  Palette,
  Radar,
  Radio,
  ShieldCheck,
  Watch,
} from 'lucide-react'
import type {
  ActiveTab,
  BlePacketLog,
  ClockPosition,
  ConnectionMode,
  DailyHealthRecord,
  DiscoveredService,
  DriverId,
  HrHistoryPoint,
  LiveTelemetry,
  NotificationFilterConfig,
  NotificationLogItem,
  SavedWatchFace,
  SmartAlertSettings,
  VibrationPattern,
  WatchProfile,
} from './types/watch'
import { UniversalBleManager } from './ble/bleManager'
import { WATCH_DRIVERS } from './ble/drivers'
import { toHexString } from './ble/uuids'
import {
  DEFAULT_NOTIFICATION_CONFIG,
  DEFAULT_SMART_ALERTS,
  DEFAULT_TELEMETRY,
  DEFAULT_WATCH_PROFILES,
  DEMO_B55_SERVICES,
  INITIAL_HR_HISTORY,
  INITIAL_WEEKLY_HEALTH,
} from './data/presets'
import { DashboardView } from './components/DashboardView'
import { WatchFaceStudio } from './components/WatchFaceStudio'
import { SmartToolsView } from './components/SmartToolsView'
import { NotificationsView } from './components/NotificationsView'
import { DevicesInspectorView } from './components/DevicesInspectorView'
import { playAlertTone } from './utils/audioAlert'

const STORAGE_KEYS = {
  FACES: 'velosync_saved_faces_v1',
  NOTIF: 'velosync_notif_config_v1',
  ALERTS: 'velosync_smart_alerts_v1',
  WATER: 'velosync_water_today_v1',
} as const

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function nowTimeStr(): string {
  return new Date().toTimeString().slice(0, 8)
}

function isWithinDnd(start: string, end: string): boolean {
  const now = new Date()
  const mins = now.getHours() * 60 + now.getMinutes()
  const [sh, sm] = start.split(':').map(Number)
  const [eh, em] = end.split(':').map(Number)
  const startM = sh * 60 + sm
  const endM = eh * 60 + em
  if (startM <= endM) {
    return mins >= startM && mins <= endM
  }
  return mins >= startM || mins <= endM
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard')
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('demo')
  const [selectedDriverPref, setSelectedDriverPref] = useState<DriverId>('auto')
  const [profiles, setProfiles] = useState<WatchProfile[]>(DEFAULT_WATCH_PROFILES)
  const [activeWatchId, setActiveWatchId] = useState<string>(DEFAULT_WATCH_PROFILES[0].id)
  const [discoveredServices, setDiscoveredServices] =
    useState<DiscoveredService[]>(DEMO_B55_SERVICES)
  const [bleError, setBleError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [telemetry, setTelemetry] = useState<LiveTelemetry>(DEFAULT_TELEMETRY)
  const [weeklyHealth, setWeeklyHealth] = useState<DailyHealthRecord[]>(INITIAL_WEEKLY_HEALTH)
  const [hrHistory, setHrHistory] = useState<HrHistoryPoint[]>(INITIAL_HR_HISTORY)
  const [waterTodayMl, setWaterTodayMl] = useState<number>(() =>
    loadJson<number>(STORAGE_KEYS.WATER, 1500),
  )

  const [savedFaces, setSavedFaces] = useState<SavedWatchFace[]>(() =>
    loadJson<SavedWatchFace[]>(STORAGE_KEYS.FACES, []),
  )
  const [notifConfig, setNotifConfig] = useState<NotificationFilterConfig>(() =>
    loadJson<NotificationFilterConfig>(STORAGE_KEYS.NOTIF, DEFAULT_NOTIFICATION_CONFIG),
  )
  const [smartAlerts, setSmartAlerts] = useState<SmartAlertSettings>(() =>
    loadJson<SmartAlertSettings>(STORAGE_KEYS.ALERTS, DEFAULT_SMART_ALERTS),
  )

  const [notifLogs, setNotifLogs] = useState<NotificationLogItem[]>([
    {
      id: 'init-1',
      timestamp: '15:42:10',
      app: 'Mobile Banking / OTP',
      sender: 'BCA Mobile',
      message: 'Kode OTP transaksi kamu: 618204.',
      status: 'vip_bypass',
      reason: 'Lolos Prioritas VIP (kata kunci "OTP")',
      pattern: 'heartbeat',
    },
    {
      id: 'init-2',
      timestamp: '15:18:04',
      app: 'WhatsApp',
      sender: 'Marketplace',
      message: 'Flash Sale! Promo Diskon hingga 80% hari ini!',
      status: 'blocked_keyword',
      reason: 'Diblokir Firewall (kata kunci spam "Promo")',
    },
  ])

  const [packetLogs, setPacketLogs] = useState<BlePacketLog[]>([
    {
      id: 'sys-init-1',
      timestamp: nowTimeStr(),
      direction: 'SYS',
      hex: '--',
      note: 'VeloSync aktif dalam Mode Simulasi B55 (Da Fit / MoYoung). Klik "Scan & Pair Jam Asli" kapan saja untuk koneksi BLE nyata.',
    },
  ])

  const showToast = useCallback((msg: string) => {
    setToast(msg)
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3400)
    return () => clearTimeout(t)
  }, [toast])

  // Persist user preferences locally (100% Privacy-First)
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.FACES, JSON.stringify(savedFaces))
  }, [savedFaces])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTIF, JSON.stringify(notifConfig))
  }, [notifConfig])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.ALERTS, JSON.stringify(smartAlerts))
  }, [smartAlerts])
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.WATER, JSON.stringify(waterTodayMl))
  }, [waterTodayMl])

  const activeWatch = useMemo(
    () => profiles.find((p) => p.id === activeWatchId) ?? profiles[0],
    [profiles, activeWatchId],
  )

  const appendPacketLog = useCallback((log: BlePacketLog) => {
    setPacketLogs((prev) => [log, ...prev].slice(0, 120))
  }, [])

  // Singleton BLE Manager
  const bleRef = useRef<UniversalBleManager | null>(null)
  if (!bleRef.current) {
    bleRef.current = new UniversalBleManager({
      onLog: appendPacketLog,
      onTelemetry: (update) => {
        setTelemetry((prev) => ({
          ...prev,
          heartRate: update.heartRate ?? prev.heartRate,
          steps: update.steps ?? prev.steps,
          battery: update.battery ?? prev.battery,
          spo2: update.spo2 ?? prev.spo2,
          rssi: update.rssi ?? prev.rssi,
          lastSyncedAt: nowTimeStr(),
        }))
        if (update.heartRate) {
          setHrHistory((prev) => [
            ...prev.slice(-11),
            { time: nowTimeStr().slice(0, 5), bpm: update.heartRate! },
          ])
        }
      },
      onDisconnect: () => {
        setConnectionMode('disconnected')
        showToast('Koneksi BLE ke smartwatch terputus.')
      },
    })
  }

  const webBluetoothSupported = bleRef.current.isWebBluetoothSupported()

  // Demo mode live heart-rate & step heartbeat tick
  useEffect(() => {
    if (connectionMode !== 'demo' || !telemetry.measuringHr) return
    const id = setInterval(() => {
      const nextHr = Math.max(62, Math.min(96, 72 + Math.round((Math.random() - 0.45) * 14)))
      setTelemetry((prev) => ({
        ...prev,
        heartRate: nextHr,
        steps: prev.steps + Math.floor(Math.random() * 4),
        lastSyncedAt: nowTimeStr(),
      }))
      setHrHistory((prev) => [
        ...prev.slice(-11),
        { time: nowTimeStr().slice(0, 5), bpm: nextHr },
      ])
      appendPacketLog({
        id: `sim-hr-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'RX',
        hex: `FE EA 10 06 69 ${nextHr.toString(16).padStart(2, '0').toUpperCase()}`,
        note: `[Simulasi] Live HR diterima: ${nextHr} BPM`,
      })
    }, 2200)
    return () => clearInterval(id)
  }, [connectionMode, telemetry.measuringHr, appendPacketLog])

  const handleConnectBle = useCallback(async () => {
    setBleError(null)
    try {
      const result = await bleRef.current!.connect(selectedDriverPref)
      const newProfile: WatchProfile = {
        id: `ble-${result.deviceId}`,
        name: result.deviceName,
        brand: WATCH_DRIVERS[result.driverId].meta.ecosystem,
        driverId: result.driverId,
        screenWidth: result.driverId === 'dafit' ? 240 : 240,
        screenHeight: result.driverId === 'dafit' ? 280 : 240,
        screenShape: result.driverId === 'dafit' ? 'squircle' : 'square',
        firmwareVersion: result.firmwareVersion,
        chipGuess: result.chipset,
        lastConnected: 'Baru saja',
      }

      setProfiles((prev) => {
        const filtered = prev.filter((p) => p.id !== newProfile.id)
        return [newProfile, ...filtered]
      })
      setActiveWatchId(newProfile.id)
      setDiscoveredServices(result.services)
      setConnectionMode('ble')
      showToast(`Terhubung via BLE ke ${result.deviceName} (${result.driverId.toUpperCase()})!`)
    } catch (err) {
      const message = (err as Error).message || 'Pairing dibatalkan oleh pengguna.'
      setBleError(message)
      appendPacketLog({
        id: `err-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'SYS',
        hex: '--',
        note: `Pairing BLE gagal/dibatalkan: ${message}`,
      })
    }
  }, [selectedDriverPref, appendPacketLog, showToast])

  const handleSwitchToDemo = useCallback(() => {
    bleRef.current?.disconnect()
    setConnectionMode('demo')
    setDiscoveredServices(DEMO_B55_SERVICES)
    setActiveWatchId(DEFAULT_WATCH_PROFILES[0].id)
    setBleError(null)
    appendPacketLog({
      id: `demo-${Date.now()}`,
      timestamp: nowTimeStr(),
      direction: 'SYS',
      hex: '--',
      note: 'Mode Simulasi B55 (Da Fit / MoYoung) diaktifkan.',
    })
    showToast('Mode Simulasi B55 aktif.')
  }, [appendPacketLog, showToast])

  const handleDisconnect = useCallback(() => {
    bleRef.current?.disconnect()
    setConnectionMode('disconnected')
    showToast('Koneksi smartwatch diputus.')
  }, [showToast])

  const handleSelectProfile = useCallback(
    (profile: WatchProfile) => {
      setActiveWatchId(profile.id)
      bleRef.current?.setDriver(profile.driverId)
      showToast(`Profil aktif: ${profile.name} (${profile.driverId.toUpperCase()})`)
    },
    [showToast],
  )

  const handleChangeDriverPref = useCallback(
    (drv: DriverId) => {
      setSelectedDriverPref(drv)
      if (drv !== 'auto') {
        bleRef.current?.setDriver(drv)
        setProfiles((prev) =>
          prev.map((p) => (p.id === activeWatchId ? { ...p, driverId: drv } : p)),
        )
      }
    },
    [activeWatchId],
  )

  const handleSyncTime = useCallback(async () => {
    const drv = WATCH_DRIVERS[activeWatch.driverId]
    const pkt = drv.buildSyncTimePacket(new Date())
    if (connectionMode === 'ble') {
      await bleRef.current!.syncTime()
    } else {
      appendPacketLog({
        id: `tx-time-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'TX',
        hex: toHexString(pkt),
        note: `[Simulasi] Sync Waktu ke ${activeWatch.name} (${drv.meta.name})`,
      })
    }
    setTelemetry((prev) => ({ ...prev, lastSyncedAt: nowTimeStr() }))
    playAlertTone('ping')
    showToast(`Waktu berhasil disinkronkan ke ${activeWatch.name}!`)
  }, [activeWatch, connectionMode, appendPacketLog, showToast])

  const handleFindWatch = useCallback(
    async (pattern: VibrationPattern = 'double') => {
      const drv = WATCH_DRIVERS[activeWatch.driverId]
      const pkt = drv.buildFindWatchPacket(pattern)
      if (connectionMode === 'ble') {
        await bleRef.current!.findWatch(pattern)
      } else {
        appendPacketLog({
          id: `tx-find-${Date.now()}`,
          timestamp: nowTimeStr(),
          direction: 'TX',
          hex: toHexString(pkt),
          note: `[Simulasi] Perintah Getar / Find Watch (${pattern}) ke ${activeWatch.name}`,
        })
      }
      playAlertTone('ping')
      showToast(`Mengirim getaran Find Watch ke ${activeWatch.name}...`)
    },
    [activeWatch, connectionMode, appendPacketLog, showToast],
  )

  const handleToggleMeasureHr = useCallback(async () => {
    const nextEnable = !telemetry.measuringHr
    const drv = WATCH_DRIVERS[activeWatch.driverId]
    const pkt = drv.buildHeartRateControlPacket(nextEnable)
    if (connectionMode === 'ble') {
      await bleRef.current!.setHeartRateMeasure(nextEnable)
    } else {
      appendPacketLog({
        id: `tx-hr-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'TX',
        hex: toHexString(pkt),
        note: `[Simulasi] ${nextEnable ? 'Mulai' : 'Hentikan'} sensor Detak Jantung Live`,
      })
    }
    setTelemetry((prev) => ({ ...prev, measuringHr: nextEnable }))
    showToast(nextEnable ? 'Sensor Detak Jantung Live aktif...' : 'Pengukuran HR dihentikan.')
  }, [telemetry.measuringHr, activeWatch, connectionMode, appendPacketLog, showToast])

  const handlePushRawNotification = useCallback(
    async (app: string, sender: string, message: string, pattern: VibrationPattern = 'short') => {
      const drv = WATCH_DRIVERS[activeWatch.driverId]
      const packets = drv.buildNotificationPackets(app, sender, message, pattern)
      if (connectionMode === 'ble') {
        await bleRef.current!.pushNotification(app, sender, message, pattern)
      } else {
        appendPacketLog({
          id: `tx-notif-${Date.now()}`,
          timestamp: nowTimeStr(),
          direction: 'TX',
          hex: toHexString(packets[0]),
          note: `[Simulasi] Push Notif [${app}] ${sender}: "${message.slice(0, 40)}" (${packets.length} chunk)`,
        })
      }
    },
    [activeWatch, connectionMode, appendPacketLog],
  )

  const handleTestAndPushNotification = useCallback(
    async (app: string, sender: string, message: string): Promise<NotificationLogItem> => {
      const combined = `${sender} ${message}`.toLowerCase()
      const matchedVip = notifConfig.vipKeywords.find((k) =>
        combined.includes(k.toLowerCase()),
      )
      const matchedMute = notifConfig.muteKeywords.find((k) =>
        combined.includes(k.toLowerCase()),
      )
      const channel = notifConfig.channels.find((c) => c.app === app)
      const inDnd = notifConfig.dndEnabled && isWithinDnd(notifConfig.dndStart, notifConfig.dndEnd)

      let item: NotificationLogItem

      if (matchedVip && (inDnd ? notifConfig.allowVipInDnd : true)) {
        const pattern = channel?.pattern ?? 'heartbeat'
        await handlePushRawNotification(app, sender, message, pattern)
        playAlertTone('ping')
        item = {
          id: `n-${Date.now()}`,
          timestamp: nowTimeStr(),
          app,
          sender,
          message,
          status: 'vip_bypass',
          reason: `Lolos Prioritas VIP (kata kunci "${matchedVip}")`,
          pattern,
        }
        showToast(`VIP diteruskan ke ${activeWatch.name} ("${matchedVip}")`)
      } else if (matchedMute) {
        item = {
          id: `n-${Date.now()}`,
          timestamp: nowTimeStr(),
          app,
          sender,
          message,
          status: 'blocked_keyword',
          reason: `Diblokir Firewall (kata kunci spam "${matchedMute}")`,
        }
        showToast(`Spam diblokir: mengandung "${matchedMute}"`)
      } else if (channel && !channel.enabled) {
        item = {
          id: `n-${Date.now()}`,
          timestamp: nowTimeStr(),
          app,
          sender,
          message,
          status: 'blocked_channel',
          reason: `Kanal aplikasi "${app}" sedang dinonaktifkan`,
        }
        showToast(`Diblokir: kanal ${app} nonaktif.`)
      } else if (inDnd) {
        item = {
          id: `n-${Date.now()}`,
          timestamp: nowTimeStr(),
          app,
          sender,
          message,
          status: 'blocked_dnd',
          reason: `Ditahan oleh Jadwal Jangan Ganggu (${notifConfig.dndStart}–${notifConfig.dndEnd})`,
        }
        showToast('Ditahan oleh jadwal DND aktif.')
      } else {
        const pattern = channel?.pattern ?? 'short'
        await handlePushRawNotification(app, sender, message, pattern)
        playAlertTone('ping')
        item = {
          id: `n-${Date.now()}`,
          timestamp: nowTimeStr(),
          app,
          sender,
          message,
          status: 'forwarded',
          reason: `Diteruskan ke ${activeWatch.name} via BLE`,
          pattern,
        }
        showToast(`Notifikasi dikirim ke ${activeWatch.name}!`)
      }

      setNotifLogs((prev) => [item, ...prev].slice(0, 40))
      return item
    },
    [notifConfig, activeWatch.name, handlePushRawNotification, showToast],
  )

  const handleUploadWatchFaceRgb565 = useCallback(
    async (
      rgb565: Uint8Array,
      width: number,
      height: number,
      clockPosition: ClockPosition,
      onProgress: (pct: number, sentBytes: number) => void,
    ): Promise<boolean> => {
      if (connectionMode === 'disconnected') return false

      if (connectionMode === 'ble') {
        return bleRef.current!.pushWatchFaceRgb565(
          rgb565,
          width,
          height,
          clockPosition,
          onProgress,
        )
      }

      // Realistic chunked BLE simulation in Demo Mode
      const drv = WATCH_DRIVERS[activeWatch.driverId]
      const header = drv.buildWatchFaceHeaderPacket(width, height, rgb565.length, clockPosition)
      appendPacketLog({
        id: `wf-hdr-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'TX',
        hex: toHexString(header),
        note: `[Simulasi] WatchFace Header ${width}x${height} (${(rgb565.length / 1024).toFixed(1)} KB RGB565)`,
      })

      for (let pct = 5; pct <= 100; pct += 5) {
        await new Promise((r) => setTimeout(r, 75))
        onProgress(pct, Math.round((rgb565.length * pct) / 100))
      }

      appendPacketLog({
        id: `wf-done-${Date.now()}`,
        timestamp: nowTimeStr(),
        direction: 'RX',
        hex: 'FE EA 10 06 7A 00',
        note: `[Simulasi] ${activeWatch.name} mengonfirmasi Watch Face baru diterapkan!`,
      })
      playAlertTone('chime')
      showToast(`Watch Face RGB565 terpasang di ${activeWatch.name}!`)
      return true
    },
    [connectionMode, activeWatch, appendPacketLog, showToast],
  )

  const handleSendRawHex = useCallback(
    async (bytes: Uint8Array, note: string) => {
      if (connectionMode === 'ble') {
        await bleRef.current!.writePacket(bytes, note)
      } else {
        appendPacketLog({
          id: `raw-${Date.now()}`,
          timestamp: nowTimeStr(),
          direction: 'TX',
          hex: toHexString(bytes),
          note: `[Simulasi] ${note}`,
        })
      }
      showToast(`Paket Hex dikirim (${bytes.length} bytes)`)
    },
    [connectionMode, appendPacketLog, showToast],
  )

  const handleAddWater = useCallback(
    (ml: number) => {
      setWaterTodayMl((prev) => {
        const next = prev + ml
        setWeeklyHealth((w) =>
          w.map((d, i) => (i === w.length - 1 ? { ...d, waterMl: next } : d)),
        )
        return next
      })
      showToast(`+${ml} ml air tercatat!`)
    },
    [showToast],
  )

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: typeof Activity }[] = [
    { id: 'dashboard', label: 'Kesehatan & Beranda', shortLabel: 'Beranda', icon: Activity },
    { id: 'watchface', label: 'Watch Face Studio', shortLabel: 'Wallpaper', icon: Palette },
    { id: 'tools', label: 'Smart Tools & Radar', shortLabel: 'Tools', icon: Radar },
    { id: 'notifications', label: 'Smart Notifications', shortLabel: 'Notif', icon: Bell },
    { id: 'devices', label: 'Perangkat & BLE', shortLabel: 'BLE', icon: Radio },
  ]

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-68 md:shrink-0 md:flex-col border-r border-slate-800/80 bg-[#070b17]/90 backdrop-blur-xl p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-3 px-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/25">
              <Watch className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white leading-none">
                VeloSync
              </h1>
              <p className="text-[11px] text-emerald-300/90 font-medium mt-0.5">
                Universal Watch Companion
              </p>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/10 text-white border border-emerald-500/35 shadow-inner'
                      : 'text-slate-400 hover:bg-slate-900/70 hover:text-slate-100 border border-transparent'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                  {item.label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Sidebar Bottom Watch Pill */}
        <div className="space-y-3">
          <div className="glass-subtle rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white truncate">{activeWatch.name}</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  connectionMode === 'ble'
                    ? 'bg-emerald-400 animate-pulse'
                    : connectionMode === 'demo'
                      ? 'bg-cyan-400'
                      : 'bg-slate-600'
                }`}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono-tech">
              <span>{connectionMode === 'ble' ? 'BLE Real' : connectionMode === 'demo' ? 'Simulasi' : 'Offline'}</span>
              <span className="text-emerald-300">{telemetry.battery}%</span>
            </div>
            <button
              type="button"
              onClick={handleConnectBle}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              <Bluetooth className="h-3.5 w-3.5" />
              Pair Smartwatch BLE
            </button>
          </div>

          <div className="flex items-center gap-2 px-1 text-[10px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>100% Lokal • Tanpa Akun &amp; Tanpa Cloud</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 text-slate-950">
              <Watch className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white leading-none">VeloSync</div>
              <div className="text-[10px] text-emerald-300 font-mono-tech mt-0.5">
                {activeWatch.name} • {telemetry.battery}%
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConnectBle}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-[11px] font-semibold text-emerald-200"
          >
            <Bluetooth className="h-3.5 w-3.5" />
            {connectionMode === 'ble' ? 'BLE Aktif' : 'Pair BLE'}
          </button>
        </header>

        {/* Active View */}
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              connectionMode={connectionMode}
              activeWatch={activeWatch}
              telemetry={telemetry}
              weeklyHealth={weeklyHealth}
              hrHistory={hrHistory}
              smartAlerts={smartAlerts}
              waterTodayMl={waterTodayMl}
              onAddWater={handleAddWater}
              onSyncTime={handleSyncTime}
              onFindWatch={() => handleFindWatch('double')}
              onToggleMeasureHr={handleToggleMeasureHr}
              onNavigate={setActiveTab}
              onOpenConnectBle={handleConnectBle}
            />
          )}

          {activeTab === 'watchface' && (
            <WatchFaceStudio
              connectionMode={connectionMode}
              watchName={activeWatch.name}
              telemetry={telemetry}
              savedFaces={savedFaces}
              onSaveFace={(face) => setSavedFaces((prev) => [face, ...prev])}
              onDeleteFace={(id) => setSavedFaces((prev) => prev.filter((f) => f.id !== id))}
              onUploadRgb565={handleUploadWatchFaceRgb565}
            />
          )}

          {activeTab === 'tools' && (
            <SmartToolsView
              connectionMode={connectionMode}
              watchName={activeWatch.name}
              telemetry={telemetry}
              smartAlerts={smartAlerts}
              onUpdateAlerts={setSmartAlerts}
              onSimulateRssi={(rssi) => setTelemetry((prev) => ({ ...prev, rssi }))}
              onSimulateHrSpike={(bpm) => setTelemetry((prev) => ({ ...prev, heartRate: bpm }))}
              onFindWatch={handleFindWatch}
              onSendQuickReminder={(title, msg, pattern) =>
                handlePushRawNotification('VeloSync', title, msg, pattern)
              }
            />
          )}

          {activeTab === 'notifications' && (
            <NotificationsView
              watchName={activeWatch.name}
              config={notifConfig}
              logs={notifLogs}
              onUpdateConfig={setNotifConfig}
              onTestAndPushNotification={handleTestAndPushNotification}
            />
          )}

          {activeTab === 'devices' && (
            <DevicesInspectorView
              connectionMode={connectionMode}
              webBluetoothSupported={webBluetoothSupported}
              activeWatch={activeWatch}
              profiles={profiles}
              selectedDriverPref={selectedDriverPref}
              discoveredServices={discoveredServices}
              packetLogs={packetLogs}
              bleError={bleError}
              onChangeDriverPref={handleChangeDriverPref}
              onConnectBle={handleConnectBle}
              onSwitchToDemo={handleSwitchToDemo}
              onDisconnect={handleDisconnect}
              onSelectProfile={handleSelectProfile}
              onSendRawHex={handleSendRawHex}
              onClearLogs={() => setPacketLogs([])}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-800/90 bg-[#060913]/95 backdrop-blur-xl px-2 py-2 grid grid-cols-5 gap-1">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[10px] font-medium transition ${
                active ? 'text-emerald-300 bg-emerald-500/15' : 'text-slate-500'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </button>
          )
        })}
      </nav>

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-[#0a1426]/95 px-4 py-3 text-xs font-medium text-emerald-100 shadow-2xl backdrop-blur-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  )
}

export default App
