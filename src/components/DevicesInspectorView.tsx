import { useState } from 'react'
import {
  Bluetooth,
  BluetoothOff,
  CheckCircle2,
  Cpu,
  Layers,
  Radio,
  Send,
  Smartphone,
  Terminal,
  Trash2,
  Watch,
} from 'lucide-react'
import type {
  BlePacketLog,
  ConnectionMode,
  DiscoveredService,
  DriverId,
  WatchProfile,
} from '../types/watch'
import { WATCH_DRIVERS } from '../ble/drivers'
import { parseHexString } from '../ble/uuids'

interface DevicesInspectorViewProps {
  connectionMode: ConnectionMode
  webBluetoothSupported: boolean
  activeWatch: WatchProfile
  profiles: WatchProfile[]
  selectedDriverPref: DriverId
  discoveredServices: DiscoveredService[]
  packetLogs: BlePacketLog[]
  bleError: string | null
  onChangeDriverPref: (driver: DriverId) => void
  onConnectBle: () => Promise<void>
  onSwitchToDemo: () => void
  onDisconnect: () => void
  onSelectProfile: (profile: WatchProfile) => void
  onSendRawHex: (bytes: Uint8Array, note: string) => Promise<void>
  onClearLogs: () => void
}

const QUICK_HEX_PRESETS = [
  { label: 'Da Fit: Getar / Find Watch', hex: 'FE EA 10 05 61 02' },
  { label: 'Da Fit: Mulai Ukur HR', hex: 'FE EA 10 06 69 01' },
  { label: 'Da Fit: Stop HR', hex: 'FE EA 10 06 69 00' },
  { label: 'Standard BLE: Alert High', hex: '02' },
]

export function DevicesInspectorView({
  connectionMode,
  webBluetoothSupported,
  activeWatch,
  profiles,
  selectedDriverPref,
  discoveredServices,
  packetLogs,
  bleError,
  onChangeDriverPref,
  onConnectBle,
  onSwitchToDemo,
  onDisconnect,
  onSelectProfile,
  onSendRawHex,
  onClearLogs,
}: DevicesInspectorViewProps) {
  const [hexInput, setHexInput] = useState('FE EA 10 05 61 02')
  const [hexErr, setHexErr] = useState<string | null>(null)
  const [connecting, setConnecting] = useState(false)

  const handleBleConnect = async () => {
    setConnecting(true)
    try {
      await onConnectBle()
    } finally {
      setConnecting(false)
    }
  }

  const handleSendManualHex = async () => {
    setHexErr(null)
    try {
      const bytes = parseHexString(hexInput)
      await onSendRawHex(bytes, 'Manual Hex Command')
    } catch (err) {
      setHexErr((err as Error).message)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Radio className="h-3.5 w-3.5" />
            Universal Multi-Watch Architecture &amp; GATT Inspector
          </div>
          <h2 className="mt-2 text-2xl font-bold text-white tracking-tight">
            Manajer Perangkat &amp; BLE Inspector
          </h2>
          <p className="text-sm text-slate-400">
            Hubungkan jam B55 (Da Fit) atau merek smartwatch BLE lain, deteksi chipset SoC secara
            otomatis, dan pantau paket data hex Bluetooth secara langsung.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={connecting}
            onClick={handleBleConnect}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50"
          >
            <Bluetooth className="h-4 w-4" />
            {connecting ? 'Memindai BLE...' : 'Scan & Pair Jam Asli (BLE)'}
          </button>

          {connectionMode !== 'demo' ? (
            <button
              type="button"
              onClick={onSwitchToDemo}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Watch className="h-4 w-4" />
              Aktifkan Simulasi B55
            </button>
          ) : (
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:border-rose-500/50 hover:text-rose-200"
            >
              <BluetoothOff className="h-4 w-4" />
              Putuskan
            </button>
          )}
        </div>
      </div>

      {/* Browser / BLE Compatibility Banner */}
      {!webBluetoothSupported && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          Browser ini tidak mengekspos Web Bluetooth API. Buka VeloSync melalui{' '}
          <strong>Google Chrome / Microsoft Edge</strong> di Windows, macOS, atau Chrome Android
          (via HTTPS atau localhost) untuk pairing BLE asli. Sementara itu, kamu tetap bisa mencoba
          seluruh fitur melalui <strong>Mode Simulasi B55</strong>.
        </div>
      )}

      {bleError && (
        <div className="rounded-2xl border border-rose-500/50 bg-rose-500/15 p-4 text-xs text-rose-200">
          <strong>Info BLE:</strong> {bleError}
        </div>
      )}

      {/* Multi-Watch Profiles + Modular Drivers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Saved Watch Profiles */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Watch className="h-4 w-4 text-emerald-400" />
              Profil Smartwatch ({profiles.length})
            </h3>
            <span className="text-[11px] text-slate-400">Multi-Device Ready</span>
          </div>

          <div className="space-y-2.5">
            {profiles.map((prof) => {
              const isSelected = prof.id === activeWatch.id
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => onSelectProfile(prof)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-emerald-400/60 bg-emerald-500/15'
                      : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white flex items-center gap-2">
                      {prof.name}
                      {isSelected && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    </span>
                    <span className="rounded-full bg-slate-950/70 px-2 py-0.5 font-mono-tech text-[10px] text-cyan-300">
                      {prof.driverId.toUpperCase()}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {prof.brand} • Layar {prof.screenWidth}×{prof.screenHeight} ({prof.screenShape})
                  </div>
                  <div className="mt-1 font-mono-tech text-[10px] text-slate-500">
                    Chip: {prof.chipGuess}
                  </div>
                </button>
              )
            })}
          </div>

          {/* Chipset Detection Summary */}
          <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-3.5 text-xs">
            <div className="font-semibold text-cyan-200 flex items-center gap-1.5">
              <Cpu className="h-4 w-4 text-cyan-400" />
              Sidik Jari Chipset Terdeteksi
            </div>
            <div className="mt-1 font-mono-tech text-white">{activeWatch.chipGuess}</div>
            <p className="mt-1 text-[11px] text-slate-300">
              Tips: Sebelum pairing B55 asli, pastikan aplikasi <strong>Da Fit</strong> di HP
              ditutup/putus koneksi dulu agar sinyal iklan Bluetooth B55 muncul di pemindai.
            </p>
          </div>
        </div>

        {/* Modular Protocol Drivers */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers className="h-4 w-4 text-cyan-400" />
                Arsitektur Driver Protokol Multi-Merek
              </h3>
              <p className="text-xs text-slate-400">
                Mode Auto-Detect otomatis memilih driver terbaik berdasarkan GATT Service jam.
              </p>
            </div>

            <select
              value={selectedDriverPref}
              onChange={(e) => onChangeDriverPref(e.target.value as DriverId)}
              className="rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
            >
              <option value="auto">Driver: Auto-Detect (Rekomendasi)</option>
              <option value="dafit">Paksa: Da Fit / MoYoung (B55)</option>
              <option value="standard">Paksa: Standard BLE SIG</option>
              <option value="huami">Paksa: Huami / Mi Band</option>
              <option value="fitpro">Paksa: FitPro / Y68 / T500</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.values(WATCH_DRIVERS).map((drv) => {
              const active = activeWatch.driverId === drv.meta.id
              return (
                <div
                  key={drv.meta.id}
                  className={`rounded-2xl border p-3.5 space-y-2 ${
                    active
                      ? 'border-emerald-400/60 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{drv.meta.name}</span>
                    {active && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Aktif
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">{drv.meta.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {drv.meta.supportedModels.map((m) => (
                      <span
                        key={m}
                        className="rounded-md bg-slate-950/70 border border-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: GATT Services Tree + Live Hex Packet Console */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* GATT Inspector Tree */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              GATT Services Inspector ({discoveredServices.length})
            </h3>
            <span className="font-mono-tech text-[10px] text-slate-400">mini nRF Connect</span>
          </div>

          <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
            {discoveredServices.map((svc) => (
              <div
                key={svc.uuid}
                className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-emerald-300">{svc.label}</span>
                  <span className="font-mono-tech text-[10px] text-slate-400">{svc.shortUuid}</span>
                </div>
                <div className="space-y-1.5 pl-2 border-l border-slate-800">
                  {svc.characteristics.map((ch) => (
                    <div
                      key={ch.uuid}
                      className="flex flex-wrap items-center justify-between gap-1 text-[11px]"
                    >
                      <span className="text-slate-300">
                        <span className="font-mono-tech text-cyan-300 mr-1.5">{ch.shortUuid}</span>
                        {ch.label}
                      </span>
                      <div className="flex gap-1">
                        {ch.properties.map((p) => (
                          <span
                            key={p}
                            className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[9px] text-slate-300"
                          >
                            {p}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live BLE Hex Packet Console & Raw Command Sender */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Terminal className="h-4 w-4 text-cyan-400" />
              BLE Packet Console (Live TX / RX Hex)
            </h3>
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              Bersihkan
            </button>
          </div>

          <div className="h-64 overflow-y-auto rounded-2xl border border-slate-800 bg-[#040710] p-3 font-mono-tech text-[11px] space-y-1.5">
            {packetLogs.length === 0 ? (
              <div className="text-slate-600 text-center pt-20">
                Belum ada lalu lintas paket BLE. Tekan Sync Waktu atau Find Watch untuk melihat
                paket hex secara langsung.
              </div>
            ) : (
              packetLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 leading-relaxed">
                  <span className="text-slate-600 shrink-0">{log.timestamp}</span>
                  <span
                    className={`shrink-0 rounded px-1.5 font-bold ${
                      log.direction === 'TX'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : log.direction === 'RX'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {log.direction}
                  </span>
                  <div className="min-w-0 break-all">
                    <span className="text-slate-200">{log.note}</span>
                    {log.hex !== '--' && (
                      <div className="text-amber-300/90 text-[10px]">{log.hex}</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Manual Hex Sender */}
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_HEX_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setHexInput(p.hex)}
                  className="rounded-lg border border-slate-800 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={hexInput}
                onChange={(e) => setHexInput(e.target.value)}
                placeholder="FE EA 10 05 61 02"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 font-mono-tech text-xs text-amber-200 placeholder-slate-600 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSendManualHex}
                className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
              >
                <Send className="h-3.5 w-3.5" />
                Kirim Hex
              </button>
            </div>
            {hexErr && <p className="text-[11px] text-rose-400">{hexErr}</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
