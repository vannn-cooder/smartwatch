import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  BellRing,
  Droplets,
  Eye,
  Pause,
  Play,
  Radar,
  RotateCcw,
  ShieldAlert,
  Timer,
  UserCheck,
  Vibrate,
  Volume2,
} from 'lucide-react'
import type { ConnectionMode, LiveTelemetry, SmartAlertSettings, VibrationPattern } from '../types/watch'
import { estimateDistanceMeters, playAlertTone } from '../utils/audioAlert'

interface SmartToolsViewProps {
  connectionMode: ConnectionMode
  watchName: string
  telemetry: LiveTelemetry
  smartAlerts: SmartAlertSettings
  onUpdateAlerts: (next: SmartAlertSettings) => void
  onSimulateRssi: (rssi: number) => void
  onSimulateHrSpike: (bpm: number) => void
  onFindWatch: (pattern?: VibrationPattern) => Promise<void>
  onSendQuickReminder: (title: string, message: string, pattern?: VibrationPattern) => Promise<void>
}

type PomodoroMode = 'focus' | 'short' | 'long' | 'hiit'

const POMODORO_PRESETS: Record<PomodoroMode, { label: string; seconds: number; color: string }> = {
  focus: { label: 'Fokus 25m', seconds: 25 * 60, color: '#10b981' },
  short: { label: 'Istirahat 5m', seconds: 5 * 60, color: '#06b6d4' },
  long: { label: 'Panjang 15m', seconds: 15 * 60, color: '#818cf8' },
  hiit: { label: 'HIIT 45s', seconds: 45, color: '#f97316' },
}

export function SmartToolsView({
  connectionMode,
  watchName,
  telemetry,
  smartAlerts,
  onUpdateAlerts,
  onSimulateRssi,
  onSimulateHrSpike,
  onFindWatch,
  onSendQuickReminder,
}: SmartToolsViewProps) {
  const [pomoMode, setPomoMode] = useState<PomodoroMode>('focus')
  const [secondsLeft, setSecondsLeft] = useState(POMODORO_PRESETS.focus.seconds)
  const [pomoRunning, setPomoRunning] = useState(false)
  const [sessionsCompleted, setSessionsCompleted] = useState(3)
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null)

  const distanceM = estimateDistanceMeters(telemetry.rssi)
  const isOutOfRange =
    smartAlerts.antiLostEnabled && telemetry.rssi <= smartAlerts.rssiThreshold

  // Trigger audio alarm when watch goes out of range
  useEffect(() => {
    if (!isOutOfRange) return
    playAlertTone('radar')
  }, [isOutOfRange])

  // Pomodoro countdown synced to watch notifications
  useEffect(() => {
    if (!pomoRunning) return
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false)
          playAlertTone('chime')
          if (pomoMode === 'focus' || pomoMode === 'hiit') {
            setSessionsCompleted((c) => c + 1)
          }
          onSendQuickReminder(
            'VeloSync Timer',
            `Sesi ${POMODORO_PRESETS[pomoMode].label} selesai! Waktunya jeda.`,
            'double',
          ).catch(() => {})
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [pomoRunning, pomoMode, onSendQuickReminder])

  const selectPomoMode = (mode: PomodoroMode) => {
    setPomoMode(mode)
    setPomoRunning(false)
    setSecondsLeft(POMODORO_PRESETS[mode].seconds)
  }

  const totalPomoSec = POMODORO_PRESETS[pomoMode].seconds
  const pomoProgress = totalPomoSec > 0 ? ((totalPomoSec - secondsLeft) / totalPomoSec) * 100 : 0
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')

  const triggerWellnessPush = async (label: string, msg: string) => {
    await onSendQuickReminder(label, msg, 'double')
    playAlertTone('ping')
    setReminderFeedback(`Terkirim ke ${watchName}: "${msg}"`)
    setTimeout(() => setReminderFeedback(null), 4000)
  }

  const signalQualityPct = Math.max(
    5,
    Math.min(100, Math.round(((telemetry.rssi + 100) / 55) * 100)),
  )

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-medium text-cyan-300">
          <Radar className="h-3.5 w-3.5" />
          Fitur Eksklusif VeloSync • Tidak Ada di Da Fit
        </div>
        <h2 className="mt-2 text-2xl font-bold text-white tracking-tight">
          Smart Tools &amp; Safety Guard
        </h2>
        <p className="text-sm text-slate-400">
          Anti-Lost Proximity Radar berbasis sinyal BLE RSSI, Pomodoro/HIIT Timer tersinkron getaran
          jam, penjaga detak jantung abnormal, dan pengingat kesehatan pintar.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1. Anti-Lost Proximity Radar */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Radar className="h-5 w-5 text-emerald-400" />
                Anti-Lost Proximity Radar
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Bunyikan alarm otomatis jika jarak jam ({watchName}) menjauh melewati batas sinyal.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={smartAlerts.antiLostEnabled}
                onChange={(e) =>
                  onUpdateAlerts({ ...smartAlerts, antiLostEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-emerald-400"
              />
              <span className="text-xs font-semibold text-slate-200">Aktif</span>
            </label>
          </div>

          {/* Animated Sonar Visual */}
          <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
            <div className="relative h-44 w-44 shrink-0 flex items-center justify-center">
              <div
                className={`absolute inset-0 rounded-full border ${
                  isOutOfRange
                    ? 'border-rose-500/50 bg-rose-500/10'
                    : 'border-emerald-500/30 bg-emerald-500/5'
                }`}
              />
              <div className="absolute inset-5 rounded-full border border-slate-700/70" />
              <div className="absolute inset-11 rounded-full border border-slate-700/60" />

              {/* Rotating Sweep */}
              <div
                className="absolute inset-0 rounded-full animate-radar-sweep"
                style={{
                  background: isOutOfRange
                    ? 'conic-gradient(from 0deg, rgba(244,63,94,0.45), rgba(244,63,94,0) 75deg)'
                    : 'conic-gradient(from 0deg, rgba(16,185,129,0.4), rgba(16,185,129,0) 75deg)',
                }}
              />

              {/* Center readout */}
              <div className="relative z-10 text-center">
                <div
                  className={`font-mono-tech text-2xl font-extrabold ${
                    isOutOfRange ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  ~{distanceM}m
                </div>
                <div className="font-mono-tech text-[11px] text-slate-400">
                  {telemetry.rssi} dBm
                </div>
              </div>
            </div>

            <div className="flex-1 w-full space-y-3">
              <div
                className={`rounded-2xl border p-3 text-xs ${
                  isOutOfRange
                    ? 'border-rose-500/60 bg-rose-500/15 text-rose-100'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {isOutOfRange ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-rose-400 animate-bounce" />
                      PERINGATAN: Jam di Luar Jangkauan!
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4 text-emerald-400" />
                      Aman — Jam Berada di Dekatmu
                    </>
                  )}
                </div>
                <div className="mt-1 text-[11px] opacity-85">
                  Kekuatan sinyal: {signalQualityPct}% (Batas alarm: {smartAlerts.rssiThreshold} dBm)
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>Batas Alarm Anti-Lost</span>
                  <span className="font-mono-tech text-slate-200">
                    {smartAlerts.rssiThreshold} dBm (~
                    {estimateDistanceMeters(smartAlerts.rssiThreshold)}m)
                  </span>
                </div>
                <input
                  type="range"
                  min={-95}
                  max={-65}
                  value={smartAlerts.rssiThreshold}
                  onChange={(e) =>
                    onUpdateAlerts({ ...smartAlerts, rssiThreshold: Number(e.target.value) })
                  }
                  className="w-full accent-emerald-400"
                />
              </div>

              {connectionMode === 'demo' && (
                <div>
                  <div className="flex justify-between text-[11px] text-cyan-300 mb-1">
                    <span>Simulasi Jarak (Mode Demo)</span>
                    <span className="font-mono-tech">{telemetry.rssi} dBm</span>
                  </div>
                  <input
                    type="range"
                    min={-98}
                    max={-45}
                    value={telemetry.rssi}
                    onChange={(e) => onSimulateRssi(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onFindWatch('sos')}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              <Vibrate className="h-4 w-4" />
              Getarkan Jam (Find Watch)
            </button>
            <button
              type="button"
              onClick={() => playAlertTone('radar')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-xs font-medium text-slate-200 hover:border-amber-400/50"
            >
              <Volume2 className="h-4 w-4 text-amber-400" />
              Tes Alarm HP
            </button>
          </div>
        </div>

        {/* 2. Pomodoro & HIIT Watch-Synced Timer */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-6 flex flex-col justify-between gap-5">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Timer className="h-5 w-5 text-cyan-400" />
                Pomodoro &amp; HIIT Watch-Sync
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Otomatis mengirim notifikasi &amp; getaran ke pergelangan tangan tiap sesi selesai.
              </p>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-mono-tech text-[11px] font-semibold text-emerald-300">
              {sessionsCompleted} sesi hari ini
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {(Object.keys(POMODORO_PRESETS) as PomodoroMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => selectPomoMode(mode)}
                className={`rounded-xl border py-2 text-[11px] font-semibold transition ${
                  pomoMode === mode
                    ? 'border-cyan-400 bg-cyan-500/20 text-white'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                {POMODORO_PRESETS[mode].label}
              </button>
            ))}
          </div>

          <div className="flex flex-col items-center py-2">
            <div className="relative h-40 w-40 flex items-center justify-center">
              <svg className="h-40 w-40 -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke="rgba(148,163,184,0.14)"
                  strokeWidth="8"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="52"
                  fill="none"
                  stroke={POMODORO_PRESETS[pomoMode].color}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 52}
                  strokeDashoffset={2 * Math.PI * 52 * (1 - pomoProgress / 100)}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-tech text-3xl font-extrabold text-white">
                  {mm}:{ss}
                </span>
                <span className="text-[11px] text-slate-400 mt-0.5">
                  {pomoRunning ? 'Berjalan • Sync Jam' : 'Siap Dimulai'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!pomoRunning && secondsLeft === 0) {
                  setSecondsLeft(POMODORO_PRESETS[pomoMode].seconds)
                }
                const next = !pomoRunning
                setPomoRunning(next)
                if (next) {
                  onSendQuickReminder(
                    'Timer Dimulai',
                    `${POMODORO_PRESETS[pomoMode].label} aktif!`,
                    'short',
                  ).catch(() => {})
                }
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110"
            >
              {pomoRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {pomoRunning ? 'Jeda Timer' : 'Mulai & Getarkan Jam'}
            </button>
            <button
              type="button"
              onClick={() => selectPomoMode(pomoMode)}
              className="rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Abnormal HR Guard + Smart Wellness Reminders */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Abnormal Heart Rate Guard */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-rose-400" />
                Abnormal Heart Rate Guard
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Bunyikan alarm &amp; peringatan instan jika detak jantung terlalu tinggi atau terlalu rendah.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={smartAlerts.highHrAlertEnabled}
                onChange={(e) =>
                  onUpdateAlerts({ ...smartAlerts, highHrAlertEnabled: e.target.checked })
                }
                className="h-4 w-4 accent-rose-400"
              />
              <span className="text-xs font-semibold text-slate-200">Aktif</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="glass-subtle rounded-2xl p-3.5">
              <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                <span>Batas Tinggi (High HR)</span>
                <span className="font-mono-tech font-bold text-rose-300">
                  &gt; {smartAlerts.highHrThreshold} BPM
                </span>
              </div>
              <input
                type="range"
                min={95}
                max={175}
                value={smartAlerts.highHrThreshold}
                onChange={(e) =>
                  onUpdateAlerts({ ...smartAlerts, highHrThreshold: Number(e.target.value) })
                }
                className="w-full accent-rose-400"
              />
            </div>

            <div className="glass-subtle rounded-2xl p-3.5">
              <div className="flex justify-between text-xs text-slate-300 mb-1.5">
                <span>Batas Rendah (Low HR)</span>
                <span className="font-mono-tech font-bold text-cyan-300">
                  &lt; {smartAlerts.lowHrThreshold} BPM
                </span>
              </div>
              <input
                type="range"
                min={38}
                max={62}
                value={smartAlerts.lowHrThreshold}
                onChange={(e) =>
                  onUpdateAlerts({ ...smartAlerts, lowHrThreshold: Number(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSimulateHrSpike(smartAlerts.highHrThreshold + 8)
                playAlertTone('hr-warning')
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
            >
              <Activity className="h-3.5 w-3.5" />
              Simulasi Lonjakan HR ({smartAlerts.highHrThreshold + 8} BPM)
            </button>
            <button
              type="button"
              onClick={() => onSimulateHrSpike(74)}
              className="rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-300 hover:text-white"
            >
              Reset Normal (74 BPM)
            </button>
          </div>
        </div>

        {/* Smart Wellness Reminders */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BellRing className="h-5 w-5 text-amber-400" />
              Pengingat Kesehatan Cerdas (Push ke Jam)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Lebih lengkap dari Da Fit: tambahkan aturan mata 20-20-20 dan koreksi postur duduk.
            </p>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: 'hydrationEnabled' as const,
                icon: Droplets,
                color: 'text-sky-400',
                title: 'Pengingat Minum Air',
                desc: `Tiap ${smartAlerts.hydrationIntervalMin} menit — getar lembut`,
                msg: 'Waktunya minum air 250ml agar tetap fokus!',
              },
              {
                key: 'eyeRestEnabled' as const,
                icon: Eye,
                color: 'text-emerald-400',
                title: 'Aturan Mata 20-20-20',
                desc: 'Tiap 20 menit lihat objek 6 meter selama 20 detik',
                msg: 'Istirahatkan mata! Lihat objek jauh 20 detik.',
              },
              {
                key: 'postureEnabled' as const,
                icon: UserCheck,
                color: 'text-amber-400',
                title: 'Koreksi Postur Duduk',
                desc: 'Tiap 45 menit luruskan bahu & punggung',
                msg: 'Cek postur dudukmu! Luruskan punggung & bahu.',
              },
            ].map((item) => {
              const Icon = item.icon
              const checked = smartAlerts[item.key]
              return (
                <div
                  key={item.key}
                  className="glass-subtle rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`h-5 w-5 shrink-0 ${item.color}`} />
                    <div>
                      <div className="text-xs font-semibold text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-400">{item.desc}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => triggerWellnessPush(item.title, item.msg)}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-200"
                    >
                      Kirim Tes
                    </button>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        onUpdateAlerts({ ...smartAlerts, [item.key]: e.target.checked })
                      }
                      className="h-4 w-4 accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>
              )
            })}
          </div>

          {reminderFeedback && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
              {reminderFeedback}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
