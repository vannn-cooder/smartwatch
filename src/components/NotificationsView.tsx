import { useState } from 'react'
import {
  Bell,
  CheckCircle2,
  Filter,
  MoonStar,
  Plus,
  Send,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import type {
  NotificationFilterConfig,
  NotificationLogItem,
  VibrationPattern,
} from '../types/watch'

interface NotificationsViewProps {
  watchName: string
  config: NotificationFilterConfig
  logs: NotificationLogItem[]
  onUpdateConfig: (next: NotificationFilterConfig) => void
  onTestAndPushNotification: (
    app: string,
    sender: string,
    message: string,
  ) => Promise<NotificationLogItem>
}

const PATTERN_LABELS: Record<VibrationPattern, string> = {
  short: '1× Pendek',
  double: '2× Cepat',
  heartbeat: 'Detak Jantung',
  sos: 'SOS Panjang',
}

export function NotificationsView({
  watchName,
  config,
  logs,
  onUpdateConfig,
  onTestAndPushNotification,
}: NotificationsViewProps) {
  const [newVip, setNewVip] = useState('')
  const [newMute, setNewMute] = useState('')

  const [testApp, setTestApp] = useState('WhatsApp')
  const [testSender, setTestSender] = useState('Bank BCA')
  const [testMessage, setTestMessage] = useState('Kode OTP rahasia kamu adalah 482910.')
  const [sending, setSending] = useState(false)

  const addKeyword = (kind: 'vipKeywords' | 'muteKeywords', raw: string) => {
    const clean = raw.trim()
    if (!clean) return
    if (config[kind].some((k) => k.toLowerCase() === clean.toLowerCase())) return
    onUpdateConfig({ ...config, [kind]: [...config[kind], clean] })
    if (kind === 'vipKeywords') setNewVip('')
    else setNewMute('')
  }

  const removeKeyword = (kind: 'vipKeywords' | 'muteKeywords', kw: string) => {
    onUpdateConfig({ ...config, [kind]: config[kind].filter((k) => k !== kw) })
  }

  const handleSendTest = async (app = testApp, sender = testSender, msg = testMessage) => {
    setSending(true)
    try {
      await onTestAndPushNotification(app, sender, msg)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <Filter className="h-3.5 w-3.5" />
          Smart Notification Firewall • Tidak Ada di Da Fit
        </div>
        <h2 className="mt-2 text-2xl font-bold text-white tracking-tight">
          Filter Notifikasi Cerdas &amp; Pola Getar
        </h2>
        <p className="text-sm text-slate-400">
          Blokir spam promo secara otomatis, izinkan kata kunci penting seperti OTP menembus mode
          Jangan Ganggu (DND), dan atur pola getar unik tiap aplikasi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Keyword Rules + Quiet Hours */}
        <div className="lg:col-span-7 space-y-5">
          {/* VIP & Mute Keywords */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* VIP Whitelist */}
            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                Kata Kunci VIP (Prioritas)
              </div>
              <p className="text-[11px] text-slate-400">
                Pesan mengandung kata ini selalu diteruskan ke jam, bahkan saat DND aktif.
              </p>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newVip}
                  onChange={(e) => setNewVip(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addKeyword('vipKeywords', newVip)}
                  placeholder="Tambah kata (mis: OTP)"
                  className="flex-1 min-w-0 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addKeyword('vipKeywords', newVip)}
                  className="rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-2.5 text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {config.vipKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200"
                  >
                    {kw}
                    <button
                      type="button"
                      onClick={() => removeKeyword('vipKeywords', kw)}
                      className="hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* Mute Blacklist */}
            <div className="glass-panel rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-300">
                <ShieldBan className="h-4 w-4" />
                Kata Kunci Blokir (Mute Spam)
              </div>
              <p className="text-[11px] text-slate-400">
                Pesan berisi kata ini akan disaring diam-diam agar tidak mengganggu pergelangan tangan.
              </p>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newMute}
                  onChange={(e) => setNewMute(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addKeyword('muteKeywords', newMute)}
                  placeholder="Tambah kata (mis: Promo)"
                  className="flex-1 min-w-0 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-rose-500/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addKeyword('muteKeywords', newMute)}
                  className="rounded-xl bg-rose-500/20 border border-rose-500/40 px-2.5 text-rose-200 hover:bg-rose-500/30"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {config.muteKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200"
                  >
                    {kw}
                    <button
                      type="button"
                      onClick={() => removeKeyword('muteKeywords', kw)}
                      className="hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* App Channels + Custom Vibration Pattern */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bell className="h-4 w-4 text-cyan-400" />
              Kanal Aplikasi &amp; Pola Getar Kustom
            </h3>

            <div className="space-y-2">
              {config.channels.map((ch) => (
                <div
                  key={ch.id}
                  className="glass-subtle rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ch.enabled}
                      onChange={(e) =>
                        onUpdateConfig({
                          ...config,
                          channels: config.channels.map((c) =>
                            c.id === ch.id ? { ...c, enabled: e.target.checked } : c,
                          ),
                        })
                      }
                      className="h-4 w-4 accent-emerald-400"
                    />
                    <span className={`text-xs font-semibold ${ch.enabled ? 'text-white' : 'text-slate-500'}`}>
                      {ch.app}
                    </span>
                  </label>

                  <select
                    value={ch.pattern}
                    disabled={!ch.enabled}
                    onChange={(e) =>
                      onUpdateConfig({
                        ...config,
                        channels: config.channels.map((c) =>
                          c.id === ch.id
                            ? { ...c, pattern: e.target.value as VibrationPattern }
                            : c,
                        ),
                      })
                    }
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 disabled:opacity-40 focus:border-cyan-500/60 focus:outline-none"
                  >
                    {(Object.keys(PATTERN_LABELS) as VibrationPattern[]).map((p) => (
                      <option key={p} value={p}>
                        Getar: {PATTERN_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Smart Quiet Hours / DND */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <MoonStar className="h-4 w-4 text-indigo-400" />
                Jadwal Jangan Ganggu (Smart Quiet Hours)
              </h3>
              <input
                type="checkbox"
                checked={config.dndEnabled}
                onChange={(e) => onUpdateConfig({ ...config, dndEnabled: e.target.checked })}
                className="h-4 w-4 accent-indigo-400 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Mulai DND</label>
                <input
                  type="time"
                  value={config.dndStart}
                  onChange={(e) => onUpdateConfig({ ...config, dndStart: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono-tech text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Selesai DND</label>
                <input
                  type="time"
                  value={config.dndEnd}
                  onChange={(e) => onUpdateConfig({ ...config, dndEnd: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 font-mono-tech text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={config.allowVipInDnd}
                onChange={(e) => onUpdateConfig({ ...config, allowVipInDnd: e.target.checked })}
                className="h-4 w-4 accent-emerald-400"
              />
              Izinkan pesan berisi Kata Kunci VIP tetap bergetar meski sedang jam DND
            </label>
          </div>
        </div>

        {/* Right Column: Live Notification Simulator & Firewall Log */}
        <div className="lg:col-span-5 space-y-5">
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                Uji Filter &amp; Kirim ke {watchName}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Coba kirim pesan untuk melihat cara firewall menyaring &amp; meneruskan paket BLE.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setTestApp('Mobile Banking / OTP')
                  setTestSender('BCA Mobile')
                  setTestMessage('Kode OTP transaksi kamu: 774120. Jangan bagikan!')
                }}
                className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/20"
              >
                Preset: OTP VIP
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestApp('WhatsApp')
                  setTestSender('Toko Online')
                  setTestMessage('Flash Sale! Promo Diskon 90% khusus hari ini!')
                }}
                className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20"
              >
                Preset: Spam Promo
              </button>
              <button
                type="button"
                onClick={() => {
                  setTestApp('WhatsApp')
                  setTestSender('Raka')
                  setTestMessage('Bro, jadi futsal jam 7 malam nanti?')
                }}
                className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-500/20"
              >
                Preset: Chat Normal
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Aplikasi</label>
                  <select
                    value={testApp}
                    onChange={(e) => setTestApp(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white"
                  >
                    {config.channels.map((c) => (
                      <option key={c.id} value={c.app}>
                        {c.app}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Pengirim</label>
                  <input
                    type="text"
                    value={testSender}
                    onChange={(e) => setTestSender(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Isi Pesan</label>
                <textarea
                  rows={2}
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-white focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={sending}
                onClick={() => handleSendTest()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Evaluasi Firewall &amp; Kirim ke Jam
              </button>
            </div>
          </div>

          {/* Firewall History Log */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Riwayat Firewall Notifikasi</h3>
              <span className="font-mono-tech text-[11px] text-slate-400">{logs.length} event</span>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {logs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
                  Belum ada log notifikasi. Coba tekan tombol uji di atas.
                </div>
              ) : (
                logs.map((item) => {
                  const passed = item.status === 'forwarded' || item.status === 'vip_bypass'
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3 text-xs ${
                        passed
                          ? 'border-emerald-500/25 bg-emerald-500/10'
                          : 'border-rose-500/25 bg-rose-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          {passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          [{item.app}] {item.sender}
                        </span>
                        <span className="font-mono-tech text-[10px] text-slate-400">
                          {item.timestamp}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-300 line-clamp-2">{item.message}</p>
                      <div className="mt-1.5 flex items-center justify-between text-[10px]">
                        <span className={passed ? 'text-emerald-300' : 'text-rose-300'}>
                          {item.reason}
                        </span>
                        {item.pattern && (
                          <span className="font-mono-tech text-slate-400">
                            {PATTERN_LABELS[item.pattern]}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
