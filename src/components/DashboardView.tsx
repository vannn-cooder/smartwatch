import {
  Activity,
  AlertTriangle,
  BatteryCharging,
  Bluetooth,
  Clock,
  Download,
  Droplets,
  FileJson,
  FileSpreadsheet,
  Flame,
  Footprints,
  Heart,
  Moon,
  Palette,
  Radar,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Vibrate,
  Watch,
} from 'lucide-react'
import type {
  ActiveTab,
  ConnectionMode,
  DailyHealthRecord,
  HrHistoryPoint,
  LiveTelemetry,
  SmartAlertSettings,
  WatchProfile,
} from '../types/watch'
import { triggerFileDownload } from '../utils/rgb565'

interface DashboardViewProps {
  connectionMode: ConnectionMode
  activeWatch: WatchProfile
  telemetry: LiveTelemetry
  weeklyHealth: DailyHealthRecord[]
  hrHistory: HrHistoryPoint[]
  smartAlerts: SmartAlertSettings
  waterTodayMl: number
  onAddWater: (ml: number) => void
  onSyncTime: () => Promise<void>
  onFindWatch: () => Promise<void>
  onToggleMeasureHr: () => Promise<void>
  onNavigate: (tab: ActiveTab) => void
  onOpenConnectBle: () => Promise<void>
}

export function DashboardView({
  connectionMode,
  activeWatch,
  telemetry,
  weeklyHealth,
  hrHistory,
  smartAlerts,
  waterTodayMl,
  onAddWater,
  onSyncTime,
  onFindWatch,
  onToggleMeasureHr,
  onNavigate,
  onOpenConnectBle,
}: DashboardViewProps) {
  const stepsPct = Math.min(100, Math.round((telemetry.steps / telemetry.stepsGoal) * 100))
  const estimatedDaysLeft = Math.max(
    0.5,
    Math.round((telemetry.battery / Math.max(4, telemetry.batteryDrainPerDay)) * 10) / 10,
  )

  const hrIsAbnormal =
    smartAlerts.highHrAlertEnabled &&
    (telemetry.heartRate >= smartAlerts.highHrThreshold ||
      telemetry.heartRate <= smartAlerts.lowHrThreshold)

  const maxSteps = Math.max(telemetry.stepsGoal, ...weeklyHealth.map((d) => d.steps), 1000)

  // Build SVG path for HR sparkline
  const hrMin = Math.min(...hrHistory.map((h) => h.bpm), 50)
  const hrMax = Math.max(...hrHistory.map((h) => h.bpm), 115)
  const hrRange = Math.max(10, hrMax - hrMin)
  const chartW = 360
  const chartH = 115
  const hrPoints = hrHistory.map((p, idx) => {
    const x = hrHistory.length === 1 ? chartW / 2 : (idx / (hrHistory.length - 1)) * chartW
    const y = chartH - ((p.bpm - hrMin) / hrRange) * (chartH - 22) - 10
    return { x, y, ...p }
  })
  const hrLinePath = hrPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ')
  const hrAreaPath = hrPoints.length
    ? `${hrLinePath} L ${chartW} ${chartH} L 0 ${chartH} Z`
    : ''

  const handleExportCsv = () => {
    const headers = [
      'Tanggal',
      'Hari',
      'Langkah',
      'Target',
      'HR_Rata2',
      'HR_Max',
      'HR_Min',
      'Tidur_Jam',
      'Deep_Sleep_Jam',
      'SpO2_Pct',
      'Baterai_Akhir_Pct',
      'Air_ml',
    ]
    const rows = weeklyHealth.map((r) =>
      [
        r.date,
        r.dayLabel,
        r.steps,
        r.goal,
        r.avgHr,
        r.maxHr,
        r.minHr,
        r.sleepHours,
        r.deepSleepHours,
        r.spo2Avg,
        r.batteryEnd,
        r.waterMl,
      ].join(','),
    )
    const csv = [headers.join(','), ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    triggerFileDownload(blob, `velosync-health-${new Date().toISOString().slice(0, 10)}.csv`)
  }

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'VeloSync Universal Smartwatch Companion',
      watch: activeWatch,
      liveTelemetry: telemetry,
      weeklyHealth,
      hrHistory,
      privacyNote: '100% local device export — zero cloud storage',
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    triggerFileDownload(blob, `velosync-backup-${new Date().toISOString().slice(0, 10)}.json`)
  }

  return (
    <div className="space-y-6">
      {/* Abnormal HR Guard Banner */}
      {hrIsAbnormal && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-rose-500/60 bg-rose-500/15 px-4 py-3 text-rose-100 shadow-lg shadow-rose-950/50">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400 animate-pulse" />
            <div>
              <div className="text-sm font-bold">
                Peringatan Detak Jantung Abnormal: {telemetry.heartRate} BPM!
              </div>
              <div className="text-xs text-rose-200/80">
                Melewati batas aman ({smartAlerts.lowHrThreshold}–{smartAlerts.highHrThreshold} BPM).
                Istirahat sejenak dan tarik napas perlahan.
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="rounded-xl bg-rose-500/30 border border-rose-400/50 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/40"
          >
            Atur Batas HR
          </button>
        </div>
      )}

      {/* Hero Connected Watch Card */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 relative overflow-hidden">
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-emerald-500/20 to-cyan-500/10 shadow-inner">
              {connectionMode !== 'disconnected' && (
                <span className="absolute inset-0 rounded-2xl border border-emerald-400/50 animate-pulse-ring" />
              )}
              <Watch className="h-8 w-8 text-emerald-300" />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {activeWatch.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    connectionMode === 'ble'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : connectionMode === 'demo'
                        ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                        : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      connectionMode === 'ble'
                        ? 'bg-emerald-400 animate-pulse'
                        : connectionMode === 'demo'
                          ? 'bg-cyan-400'
                          : 'bg-slate-500'
                    }`}
                  />
                  {connectionMode === 'ble'
                    ? 'BLE Real Terhubung'
                    : connectionMode === 'demo'
                      ? 'Mode Simulasi Aktif'
                      : 'Terputus'}
                </span>
                <span className="rounded-full border border-slate-700/80 bg-slate-900/70 px-2.5 py-0.5 font-mono-tech text-[11px] text-slate-300">
                  Driver: {activeWatch.driverId.toUpperCase()}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <BatteryCharging className="h-3.5 w-3.5 text-emerald-400" />
                  <strong className="text-slate-200">{telemetry.battery}%</strong> (~{estimatedDaysLeft}{' '}
                  hari tersisa)
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tech">
                  RSSI: <strong className="text-cyan-300">{telemetry.rssi} dBm</strong>
                </span>
                <span>FW: {activeWatch.firmwareVersion}</span>
                <span>Sync: {telemetry.lastSyncedAt}</span>
              </div>
            </div>
          </div>

          {/* Quick Command Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {connectionMode !== 'ble' && (
              <button
                type="button"
                onClick={onOpenConnectBle}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-emerald-500/20 hover:brightness-110 transition"
              >
                <Bluetooth className="h-3.5 w-3.5" />
                Hubungkan Jam Asli (BLE)
              </button>
            )}
            <button
              type="button"
              onClick={onSyncTime}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-200"
            >
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Sync Waktu
            </button>
            <button
              type="button"
              onClick={onFindWatch}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-500/50 hover:text-amber-200"
            >
              <Vibrate className="h-3.5 w-3.5 text-amber-400" />
              Find Watch
            </button>
            <button
              type="button"
              onClick={() => onNavigate('watchface')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Palette className="h-3.5 w-3.5" />
              Ganti Wallpaper
            </button>
          </div>
        </div>
      </div>

      {/* Core Biometric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Steps Card */}
        <div className="glass-panel glass-panel-hover rounded-3xl p-5 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Footprints className="h-4 w-4 text-emerald-400" />
              Langkah Hari Ini
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white tracking-tight">
              {telemetry.steps.toLocaleString('id-ID')}
            </div>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span>Target {telemetry.stepsGoal.toLocaleString('id-ID')}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-0.5 text-amber-300">
                <Flame className="h-3 w-3" /> {telemetry.calories} kcal
              </span>
            </div>
            <div className="mt-1 text-[11px] text-emerald-300 font-mono-tech">
              {telemetry.distanceKm.toFixed(2)} km ditempuh
            </div>
          </div>

          <div className="relative h-16 w-16 shrink-0">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="rgba(148,163,184,0.16)"
                strokeWidth="6"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#10b981"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 26}
                strokeDashoffset={2 * Math.PI * 26 * (1 - stepsPct / 100)}
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center font-mono-tech text-xs font-bold text-emerald-300">
              {stepsPct}%
            </span>
          </div>
        </div>

        {/* Heart Rate Card */}
        <div className="glass-panel glass-panel-hover rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Heart
                className={`h-4 w-4 text-rose-400 ${telemetry.measuringHr ? 'animate-ping' : ''}`}
              />
              Detak Jantung
            </div>
            <button
              type="button"
              onClick={onToggleMeasureHr}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                telemetry.measuringHr
                  ? 'bg-rose-500/25 text-rose-200 border border-rose-500/50'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200'
              }`}
            >
              {telemetry.measuringHr ? 'Stop Ukur' : 'Ukur Live'}
            </button>
          </div>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{telemetry.heartRate}</span>
            <span className="text-xs font-semibold text-rose-400">BPM</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
            <span>Zona: {telemetry.heartRate > 110 ? 'Kardio' : 'Normal Istirahat'}</span>
            <span className="font-mono-tech text-slate-300">
              Guard: &lt;{smartAlerts.highHrThreshold}
            </span>
          </div>
        </div>

        {/* SpO2 & Stress Card */}
        <div className="glass-panel glass-panel-hover rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Activity className="h-4 w-4 text-cyan-400" />
              Oksigen Darah (SpO2)
            </div>
            <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
              Optimal
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">{telemetry.spo2}</span>
            <span className="text-xs font-semibold text-cyan-400">%</span>
          </div>
          <div className="mt-2">
            <div className="flex justify-between text-[11px] text-slate-400 mb-1">
              <span>Indeks Stres</span>
              <span className="font-mono-tech text-slate-200">{telemetry.stress}/100 (Rileks)</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                style={{ width: `${telemetry.stress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Sleep & Battery Life Card */}
        <div className="glass-panel glass-panel-hover rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <Moon className="h-4 w-4 text-indigo-400" />
              Kualitas Tidur
            </div>
            <span className="font-mono-tech text-xs font-bold text-indigo-300">
              Skor {telemetry.sleepScore}
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-extrabold text-white">{telemetry.sleepHours}</span>
            <span className="text-xs font-medium text-slate-400">jam semalam</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
            <span>Deep Sleep: 2.1 jam</span>
            <span className="text-emerald-300 font-medium">Pemulihan Baik</span>
          </div>
        </div>
      </div>

      {/* Charts Row: 7-Day Steps & Live HR Trend */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 7-Day Activity Bar Chart */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-sm font-semibold text-white">Tren Langkah 7 Hari Terakhir</h3>
              <p className="text-xs text-slate-400">
                Garis hijau menandakan hari yang melampaui target harian ({telemetry.stepsGoal.toLocaleString('id-ID')})
              </p>
            </div>
            <span className="rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-1 font-mono-tech text-xs text-emerald-300">
              Rata-rata:{' '}
              {Math.round(
                weeklyHealth.reduce((acc, d) => acc + d.steps, 0) / weeklyHealth.length,
              ).toLocaleString('id-ID')}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 pt-4">
            {weeklyHealth.map((day) => {
              const heightPct = Math.max(12, Math.round((day.steps / maxSteps) * 100))
              const hitGoal = day.steps >= day.goal
              return (
                <div key={day.date} className="group flex flex-col items-center gap-2 h-full justify-end">
                  <div className="text-[10px] font-mono-tech text-slate-400 opacity-80 group-hover:text-white transition">
                    {(day.steps / 1000).toFixed(1)}k
                  </div>
                  <div className="w-full max-w-[38px] flex-1 flex items-end rounded-xl bg-slate-900/70 p-1">
                    <div
                      className={`w-full rounded-lg transition-all duration-300 ${
                        hitGoal
                          ? 'bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.35)]'
                          : 'bg-gradient-to-t from-cyan-700/80 to-cyan-400/80'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <div className="text-xs font-medium text-slate-400">{day.dayLabel}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Heart Rate Trend & Battery Health Predictor */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Kurva Detak Jantung Hari Ini</h3>
              <p className="text-xs text-slate-400">
                Min {hrMin} BPM • Max {hrMax} BPM
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMeasureHr}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-300 hover:text-white"
            >
              <RefreshCw className={`h-3 w-3 ${telemetry.measuringHr ? 'animate-spin' : ''}`} />
              Sample
            </button>
          </div>

          <div className="w-full overflow-hidden rounded-2xl bg-slate-950/60 border border-slate-800/80 p-3">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-32 overflow-visible">
              <defs>
                <linearGradient id="hrAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {hrAreaPath && <path d={hrAreaPath} fill="url(#hrAreaGrad)" />}
              {hrLinePath && (
                <path
                  d={hrLinePath}
                  fill="none"
                  stroke="#fb7185"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {hrPoints.map((pt, idx) => (
                <g key={idx}>
                  <circle cx={pt.x} cy={pt.y} r="4" fill="#060913" stroke="#fb7185" strokeWidth="2.2" />
                </g>
              ))}
            </svg>
            <div className="mt-1 flex justify-between font-mono-tech text-[10px] text-slate-500">
              {hrHistory.slice(-6).map((h, i) => (
                <span key={i}>{h.time}</span>
              ))}
            </div>
          </div>

          {/* Smart Battery Predictor (Missing in Da Fit!) */}
          <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                Prediksi Umur Baterai Pintar
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Konsumsi rata-rata <span className="font-mono-tech text-emerald-300">{telemetry.batteryDrainPerDay}%/hari</span>.
                Estimasi tahan hingga <strong className="text-white">{estimatedDaysLeft} hari</strong> lagi.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono-tech text-xl font-extrabold text-emerald-300">
                {telemetry.battery}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Hydration Quick Log + Privacy-First Data Export & Shortcut */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Water Tracker */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Droplets className="h-4 w-4 text-sky-400" />
                Pelacak Hidrasi Harian
              </h3>
              <p className="text-xs text-slate-400">
                Catat asupan air &amp; sinkronkan pengingat getar ke jam.
              </p>
            </div>
            <span className="font-mono-tech text-sm font-bold text-sky-300">
              {waterTodayMl} / 2000 ml
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-slate-900 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300"
              style={{ width: `${Math.min(100, Math.round((waterTodayMl / 2000) * 100))}%` }}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[250, 500].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => onAddWater(ml)}
                className="flex-1 rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                + {ml} ml Air
              </button>
            ))}
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              <Radar className="h-3.5 w-3.5 text-emerald-400" />
              Anti-Lost Radar
            </button>
          </div>
        </div>

        {/* Privacy-First Vault & Export */}
        <div className="glass-panel rounded-3xl p-5 lg:col-span-7 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% Privacy-First • Tanpa Akun &amp; Tanpa Cloud Pihak Ketiga
              </div>
              <h3 className="mt-2 text-sm font-semibold text-white">
                Ekspor &amp; Cadangkan Data Kesehatan Lokal
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Berbeda dari Da Fit yang mengunci data di server cloud, seluruh riwayat detak jantung,
                langkah, tidur, dan watch face milikmu tersimpan lokal dan bisa diekspor kapan saja.
              </p>
            </div>
            <Download className="h-5 w-5 text-slate-500 shrink-0 hidden sm:block" />
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV (Excel / Dokter)
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <FileJson className="h-4 w-4" />
              Backup Full JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
