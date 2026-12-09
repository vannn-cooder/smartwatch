import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Battery,
  BookmarkPlus,
  CheckCircle2,
  Cpu,
  Download,
  Footprints,
  Heart,
  ImagePlus,
  Layers,
  Move,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type {
  ClockPosition,
  ClockStyle,
  ConnectionMode,
  LiveTelemetry,
  SavedWatchFace,
  WatchFaceConfig,
} from '../types/watch'
import {
  BUILTIN_BACKGROUNDS,
  DEFAULT_WATCHFACE_CONFIG,
  WATCH_RESOLUTION_PRESETS,
} from '../data/presets'
import { rgbaToRgb565, triggerFileDownload } from '../utils/rgb565'

interface WatchFaceStudioProps {
  connectionMode: ConnectionMode
  watchName: string
  telemetry: LiveTelemetry
  savedFaces: SavedWatchFace[]
  onSaveFace: (face: SavedWatchFace) => void
  onDeleteFace: (id: string) => void
  onUploadRgb565: (
    rgb565: Uint8Array,
    width: number,
    height: number,
    clockPosition: ClockPosition,
    onProgress: (pct: number, sentBytes: number) => void,
  ) => Promise<boolean>
}

function drawProceduralBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  preset: string,
) {
  ctx.fillStyle = '#050814'
  ctx.fillRect(0, 0, w, h)

  if (preset === 'emerald-aurora') {
    const g1 = ctx.createRadialGradient(w * 0.2, h * 0.18, 10, w * 0.35, h * 0.25, w * 0.95)
    g1.addColorStop(0, '#10b981')
    g1.addColorStop(0.45, '#0284c7')
    g1.addColorStop(1, '#040814')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)

    const g2 = ctx.createRadialGradient(w * 0.85, h * 0.85, 6, w * 0.8, h * 0.8, w * 0.7)
    g2.addColorStop(0, 'rgba(52, 211, 153, 0.55)')
    g2.addColorStop(1, 'rgba(4, 8, 20, 0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, w, h)
  } else if (preset === 'solar-flare') {
    const g1 = ctx.createRadialGradient(w * 0.78, h * 0.22, 8, w * 0.7, h * 0.25, w * 0.9)
    g1.addColorStop(0, '#fb923c')
    g1.addColorStop(0.4, '#dc2626')
    g1.addColorStop(1, '#09090b')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)
  } else if (preset === 'cyber-violet') {
    const g1 = ctx.createLinearGradient(0, 0, w, h)
    g1.addColorStop(0, '#1e1b4b')
    g1.addColorStop(0.5, '#701a75')
    g1.addColorStop(1, '#020617')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)'
    ctx.lineWidth = 1
    for (let y = Math.round(h * 0.55); y < h; y += 16) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    for (let x = -w; x < w * 2; x += 28) {
      ctx.beginPath()
      ctx.moveTo(w / 2, h * 0.52)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
  } else if (preset === 'ocean-depth') {
    const g1 = ctx.createLinearGradient(0, 0, 0, h)
    g1.addColorStop(0, '#083344')
    g1.addColorStop(0.55, '#0e7490')
    g1.addColorStop(1, '#020617')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.2)'
    ctx.lineWidth = 2
    for (let r = 30; r < w; r += 26) {
      ctx.beginPath()
      ctx.arc(w / 2, h * 0.5, r, 0, Math.PI * 2)
      ctx.stroke()
    }
  } else {
    // carbon-grid
    const g1 = ctx.createLinearGradient(0, 0, w, h)
    g1.addColorStop(0, '#0f172a')
    g1.addColorStop(1, '#020617')
    ctx.fillStyle = g1
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)'
    ctx.lineWidth = 1
    const step = 14
    for (let x = 0; x < w; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export function WatchFaceStudio({
  connectionMode,
  watchName,
  telemetry,
  savedFaces,
  onSaveFace,
  onDeleteFace,
  onUploadRgb565,
}: WatchFaceStudioProps) {
  const [config, setConfig] = useState<WatchFaceConfig>(DEFAULT_WATCHFACE_CONFIG)
  const [uploadedImg, setUploadedImg] = useState<HTMLImageElement | null>(null)
  const [faceTitle, setFaceTitle] = useState('B55 Custom Sport')
  const [now, setNow] = useState(() => new Date())
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null)

  const [uploading, setUploading] = useState(false)
  const [uploadPct, setUploadPct] = useState(0)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const preset = useMemo(
    () =>
      WATCH_RESOLUTION_PRESETS.find((p) => p.id === config.presetId) ??
      WATCH_RESOLUTION_PRESETS[0],
    [config.presetId],
  )

  const rgb565ByteSize = preset.width * preset.height * 2

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  // Render full-resolution watch face onto canvas whenever settings or time update
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const w = preset.width
    const h = preset.height
    canvas.width = w
    canvas.height = h

    ctx.save()

    // Clip round displays cleanly
    if (preset.shape === 'round') {
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, Math.PI * 2)
      ctx.clip()
    }

    // Apply image filters
    ctx.filter = `brightness(${config.brightness}%) contrast(${config.contrast}%) saturate(${config.saturation}%)`

    if (uploadedImg) {
      const imgRatio = uploadedImg.width / uploadedImg.height
      const canvasRatio = w / h
      let drawW = w
      let drawH = h
      if (imgRatio > canvasRatio) {
        drawH = h * config.zoom
        drawW = drawH * imgRatio
      } else {
        drawW = w * config.zoom
        drawH = drawW / imgRatio
      }
      const dx = (w - drawW) / 2 + config.offsetX
      const dy = (h - drawH) / 2 + config.offsetY
      ctx.drawImage(uploadedImg, dx, dy, drawW, drawH)
    } else {
      drawProceduralBg(ctx, w, h, config.backgroundPreset)
    }

    ctx.filter = 'none'

    // Vignette overlay for crisp text legibility
    if (config.vignette > 0) {
      const vig = ctx.createRadialGradient(
        w / 2,
        h / 2,
        Math.min(w, h) * 0.2,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.72,
      )
      vig.addColorStop(0, 'rgba(0,0,0,0)')
      vig.addColorStop(1, `rgba(0,0,0,${(config.vignette / 100) * 0.85})`)
      ctx.fillStyle = vig
      ctx.fillRect(0, 0, w, h)
    }

    // Time strings
    const hh = String(now.getHours()).padStart(2, '0')
    const mm = String(now.getMinutes()).padStart(2, '0')
    const ss = String(now.getSeconds()).padStart(2, '0')
    const dayNames = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB']
    const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES']
    const dateStr = `${dayNames[now.getDay()]}, ${now.getDate()} ${monthNames[now.getMonth()]}`

    const baseScale = Math.min(w, h) / 240

    // Top status bar (Battery & Date)
    if (config.showBattery || config.showDate) {
      const topY = preset.shape === 'round' ? h * 0.14 : h * 0.09
      ctx.font = `600 ${Math.round(12 * baseScale)}px Inter, sans-serif`
      ctx.textBaseline = 'middle'

      if (config.showDate) {
        ctx.fillStyle = 'rgba(255,255,255,0.88)'
        ctx.textAlign = config.showBattery && preset.shape !== 'round' ? 'left' : 'center'
        const xPos = config.showBattery && preset.shape !== 'round' ? w * 0.09 : w / 2
        ctx.fillText(dateStr, xPos, topY)
      }
      if (config.showBattery) {
        ctx.fillStyle = config.accentColor
        ctx.textAlign = preset.shape === 'round' ? 'center' : 'right'
        const xPos = preset.shape === 'round' ? w / 2 : w * 0.91
        const yPos = preset.shape === 'round' && config.showDate ? topY + 16 * baseScale : topY
        ctx.fillText(`⚡ ${telemetry.battery}%`, xPos, yPos)
      }
    }

    // Determine vertical anchor for clock
    const clockCenterY =
      config.clockPosition === 'top'
        ? h * 0.34
        : config.clockPosition === 'bottom'
          ? h * 0.65
          : h * 0.49

    // Optional frosted backdrop behind digital clock
    if (config.glassBackdrop && config.clockStyle !== 'analog-sport') {
      const boxW = w * 0.78
      const boxH = config.clockStyle === 'split-stacked' ? h * 0.42 : h * 0.25
      ctx.fillStyle = 'rgba(6, 10, 22, 0.46)'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)'
      ctx.lineWidth = Math.max(1, baseScale)
      drawRoundedRect(ctx, (w - boxW) / 2, clockCenterY - boxH / 2, boxW, boxH, 16 * baseScale)
      ctx.fill()
      ctx.stroke()
    }

    // Draw Clock Style
    ctx.shadowColor = 'rgba(0,0,0,0.65)'
    ctx.shadowBlur = 10 * baseScale
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    if (config.clockStyle === 'bold-digital') {
      const fontSize = Math.round(52 * baseScale)
      ctx.font = `800 ${fontSize}px "JetBrains Mono", monospace`
      ctx.fillStyle = config.textColor
      ctx.fillText(`${hh}:${mm}`, w / 2, clockCenterY - 4 * baseScale)
      ctx.font = `600 ${Math.round(13 * baseScale)}px "JetBrains Mono", monospace`
      ctx.fillStyle = config.accentColor
      ctx.fillText(`SEC ${ss}`, w / 2, clockCenterY + 30 * baseScale)
    } else if (config.clockStyle === 'split-stacked') {
      const fontSize = Math.round(58 * baseScale)
      ctx.font = `800 ${fontSize}px Inter, sans-serif`
      ctx.fillStyle = config.textColor
      ctx.fillText(hh, w / 2, clockCenterY - 26 * baseScale)
      ctx.fillStyle = config.accentColor
      ctx.fillText(mm, w / 2, clockCenterY + 26 * baseScale)
    } else if (config.clockStyle === 'minimal-thin') {
      const fontSize = Math.round(44 * baseScale)
      ctx.font = `400 ${fontSize}px Inter, sans-serif`
      ctx.fillStyle = config.textColor
      ctx.fillText(`${hh}:${mm}`, w / 2, clockCenterY)
      ctx.fillStyle = config.accentColor
      ctx.fillRect(w / 2 - 22 * baseScale, clockCenterY + 26 * baseScale, 44 * baseScale, 3 * baseScale)
    } else {
      // analog-sport
      const radius = Math.min(w, h) * 0.31
      const cx = w / 2
      const cy = h / 2

      if (config.glassBackdrop) {
        ctx.fillStyle = 'rgba(6, 10, 22, 0.52)'
        ctx.beginPath()
        ctx.arc(cx, cy, radius + 10 * baseScale, 0, Math.PI * 2)
        ctx.fill()
      }

      // Tick marks
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6
        const inner = i % 3 === 0 ? radius * 0.78 : radius * 0.88
        ctx.strokeStyle = i % 3 === 0 ? config.accentColor : 'rgba(255,255,255,0.65)'
        ctx.lineWidth = (i % 3 === 0 ? 3 : 1.5) * baseScale
        ctx.beginPath()
        ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner)
        ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius)
        ctx.stroke()
      }

      const secAngle = (now.getSeconds() / 60) * Math.PI * 2 - Math.PI / 2
      const minAngle =
        ((now.getMinutes() + now.getSeconds() / 60) / 60) * Math.PI * 2 - Math.PI / 2
      const hrAngle =
        (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2 - Math.PI / 2

      // Hour hand
      ctx.strokeStyle = config.textColor
      ctx.lineWidth = 5 * baseScale
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(hrAngle) * radius * 0.52, cy + Math.sin(hrAngle) * radius * 0.52)
      ctx.stroke()

      // Minute hand
      ctx.strokeStyle = config.textColor
      ctx.lineWidth = 3.5 * baseScale
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(minAngle) * radius * 0.76, cy + Math.sin(minAngle) * radius * 0.76)
      ctx.stroke()

      // Second hand
      ctx.strokeStyle = config.accentColor
      ctx.lineWidth = 1.8 * baseScale
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + Math.cos(secAngle) * radius * 0.85, cy + Math.sin(secAngle) * radius * 0.85)
      ctx.stroke()

      ctx.fillStyle = config.accentColor
      ctx.beginPath()
      ctx.arc(cx, cy, 4 * baseScale, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.shadowBlur = 0

    // Bottom Complications (Steps & HR)
    if (config.showSteps || config.showHeartRate) {
      const botY = preset.shape === 'round' ? h * 0.85 : h * 0.89
      const pillH = 26 * baseScale
      const pillW = w * 0.82

      ctx.fillStyle = 'rgba(6, 10, 22, 0.58)'
      drawRoundedRect(ctx, (w - pillW) / 2, botY - pillH / 2, pillW, pillH, 12 * baseScale)
      ctx.fill()

      ctx.font = `700 ${Math.round(12 * baseScale)}px "JetBrains Mono", monospace`
      ctx.textBaseline = 'middle'

      if (config.showSteps && config.showHeartRate) {
        ctx.fillStyle = '#38bdf8'
        ctx.textAlign = 'left'
        ctx.fillText(`👣 ${telemetry.steps.toLocaleString('id-ID')}`, (w - pillW) / 2 + 12 * baseScale, botY)

        ctx.fillStyle = '#fb7185'
        ctx.textAlign = 'right'
        ctx.fillText(`♥ ${telemetry.heartRate}`, (w + pillW) / 2 - 12 * baseScale, botY)
      } else if (config.showSteps) {
        ctx.fillStyle = '#38bdf8'
        ctx.textAlign = 'center'
        ctx.fillText(`👣 ${telemetry.steps.toLocaleString('id-ID')} STEPS`, w / 2, botY)
      } else {
        ctx.fillStyle = '#fb7185'
        ctx.textAlign = 'center'
        ctx.fillText(`♥ ${telemetry.heartRate} BPM`, w / 2, botY)
      }
    }

    ctx.restore()
  }, [config, uploadedImg, preset, now, telemetry.battery, telemetry.steps, telemetry.heartRate])

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        setUploadedImg(img)
        setConfig((prev) => ({ ...prev, zoom: 1, offsetX: 0, offsetY: 0 }))
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!uploadedImg) return
    setIsDragging(true)
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: config.offsetX,
      oy: config.offsetY,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragStartRef.current) return
    const dx = e.clientX - dragStartRef.current.x
    const dy = e.clientY - dragStartRef.current.y
    setConfig((prev) => ({
      ...prev,
      offsetX: Math.round(dragStartRef.current!.ox + dx),
      offsetY: Math.round(dragStartRef.current!.oy + dy),
    }))
  }

  const handlePointerUp = () => {
    setIsDragging(false)
    dragStartRef.current = null
  }

  const encodeCurrentRgb565 = (): Uint8Array | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    const imgData = ctx.getImageData(0, 0, preset.width, preset.height)
    return rgbaToRgb565(imgData.data, preset.width, preset.height, config.endianness)
  }

  const handlePushToWatch = async () => {
    const rgb565 = encodeCurrentRgb565()
    if (!rgb565) return
    setUploading(true)
    setUploadPct(0)
    setUploadStatus('Mengonversi ke 16-bit RGB565 & mengirim paket BLE...')

    try {
      const ok = await onUploadRgb565(
        rgb565,
        preset.width,
        preset.height,
        config.clockPosition,
        (pct) => {
          setUploadPct(pct)
        },
      )
      setUploadStatus(
        ok
          ? `Berhasil diterapkan ke ${watchName} (${(rgb565.length / 1024).toFixed(1)} KB RGB565)!`
          : 'Transfer dibatalkan atau koneksi BLE belum aktif.',
      )
    } catch (err) {
      setUploadStatus(`Gagal mengirim: ${(err as Error).message}`)
    } finally {
      setUploading(false)
    }
  }

  const handleDownloadBin = () => {
    const rgb565 = encodeCurrentRgb565()
    if (!rgb565) return
    const blob = new Blob([rgb565.slice().buffer], { type: 'application/octet-stream' })
    const safeName = faceTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'watchface'
    triggerFileDownload(blob, `${safeName}-${preset.width}x${preset.height}-rgb565.bin`)
  }

  const handleDownloadPng = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const safeName = faceTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'watchface'
      triggerFileDownload(blob, `${safeName}-${preset.width}x${preset.height}.png`)
    })
  }

  const handleSaveToGallery = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const saved: SavedWatchFace = {
      id: `wf-${Date.now()}`,
      name: faceTitle.trim() || 'Custom Face',
      createdAt: new Date().toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      width: preset.width,
      height: preset.height,
      shape: preset.shape,
      previewDataUrl: canvas.toDataURL('image/png'),
      byteSize: rgb565ByteSize,
      config: { ...config },
    }
    onSaveFace(saved)
    setUploadStatus(`Tersimpan ke Galeri Lokal: "${saved.name}"`)
  }

  const aspectRatioStyle = {
    width: preset.shape === 'round' ? 236 : Math.round((preset.width / preset.height) * 268),
    height: preset.shape === 'round' ? 236 : 268,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            Watch Face Studio Pro • Real-Time RGB565 Encoder
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
            Custom Wallpaper &amp; Dial Designer
          </h2>
          <p className="text-sm text-slate-400">
            Jauh lebih fleksibel dari Da Fit: atur layout jam, widget live, filter foto, dan kirim
            langsung dalam format 16-bit RGB565 ke {watchName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUploadedImg(null)
              setConfig(DEFAULT_WATCHFACE_CONFIG)
              setUploadStatus(null)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleSaveToGallery}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            Simpan Galeri
          </button>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Realistic Watch Hardware Preview & Transfer */}
        <div className="glass-panel rounded-3xl p-6 lg:col-span-5 flex flex-col items-center justify-between gap-6">
          <div className="w-full flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono-tech text-emerald-300">
              {preset.width}×{preset.height}px • {preset.shape.toUpperCase()}
            </span>
            <span className="font-mono-tech">
              RGB565: {(rgb565ByteSize / 1024).toFixed(1)} KB
            </span>
          </div>

          {/* Watch Bezel Mockup */}
          <div className="relative flex flex-col items-center py-2">
            {/* Top Strap */}
            <div className="h-10 w-32 rounded-t-2xl bg-gradient-to-b from-slate-800 to-slate-900 border-x border-t border-slate-700/60" />

            {/* Watch Body */}
            <div className="relative flex items-center">
              <div
                className={`relative p-3.5 bg-gradient-to-br from-slate-700 via-slate-900 to-black shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-slate-600/50 ${
                  preset.shape === 'round'
                    ? 'rounded-full'
                    : preset.shape === 'squircle'
                      ? 'rounded-[42px]'
                      : 'rounded-[28px]'
                }`}
              >
                <div
                  className={`overflow-hidden bg-black ring-2 ring-slate-800 ${
                    preset.shape === 'round'
                      ? 'rounded-full'
                      : preset.shape === 'squircle'
                        ? 'rounded-[30px]'
                        : 'rounded-[18px]'
                  }`}
                  style={aspectRatioStyle}
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className={`h-full w-full block ${uploadedImg ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  />
                </div>
              </div>

              {/* Side Crown Button */}
              <div className="ml-0.5 flex flex-col gap-3">
                <div className="h-12 w-2.5 rounded-r-lg bg-gradient-to-b from-emerald-400 via-slate-500 to-slate-700 shadow-md" />
                <div className="h-7 w-2 rounded-r-md bg-slate-700" />
              </div>
            </div>

            {/* Bottom Strap */}
            <div className="h-10 w-32 rounded-b-2xl bg-gradient-to-t from-slate-800 to-slate-900 border-x border-b border-slate-700/60" />

            {uploadedImg && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] text-cyan-300">
                <Move className="h-3 w-3" />
                Geser langsung gambar di layar jam untuk mengatur posisi crop
              </p>
            )}
          </div>

          {/* Transfer & Export Actions */}
          <div className="w-full space-y-3">
            <input
              type="text"
              value={faceTitle}
              onChange={(e) => setFaceTitle(e.target.value)}
              placeholder="Nama Watch Face..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />

            <button
              type="button"
              disabled={uploading || connectionMode === 'disconnected'}
              onClick={handlePushToWatch}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              <Send className="h-4 w-4" />
              {uploading
                ? `Mengirim RGB565 (${uploadPct}%)...`
                : connectionMode === 'ble'
                  ? `Pasang ke ${watchName} (BLE Real)`
                  : connectionMode === 'demo'
                    ? `Pasang ke ${watchName} (Simulasi BLE)`
                    : 'Hubungkan Smartwatch Dulu'}
            </button>

            {uploading && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-150"
                    style={{ width: `${uploadPct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[11px] font-mono-tech text-slate-400">
                  <span>Chunking BLE GATT...</span>
                  <span>{uploadPct}%</span>
                </div>
              </div>
            )}

            {uploadStatus && !uploading && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                <span>{uploadStatus}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadBin}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-200"
              >
                <Cpu className="h-3.5 w-3.5" />
                Export .RGB565
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </button>
            </div>
          </div>
        </div>

        {/* Right: Studio Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Background & Resolution */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-emerald-400" />
                1. Layar &amp; Gambar Wallpaper
              </h3>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Upload Foto HP / PC
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            {/* Watch Resolution Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {WATCH_RESOLUTION_PRESETS.map((p) => {
                const active = config.presetId === p.id
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setConfig((prev) => ({ ...prev, presetId: p.id }))}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-emerald-400/70 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{p.label}</div>
                    <div className="font-mono-tech text-[10px] text-slate-400 mt-0.5">
                      {p.width}×{p.height} • {p.shape}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Built-in Procedural Backgrounds */}
            <div>
              <div className="text-xs text-slate-400 mb-2">
                Atau pilih latar Sport-Tech bawaan {uploadedImg ? '(klik untuk ganti foto upload)' : ''}:
              </div>
              <div className="flex flex-wrap gap-2">
                {BUILTIN_BACKGROUNDS.map((bg) => {
                  const selected = !uploadedImg && config.backgroundPreset === bg.id
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        setUploadedImg(null)
                        setConfig((prev) => ({ ...prev, backgroundPreset: bg.id }))
                      }}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
                        selected
                          ? 'border-emerald-400 bg-emerald-500/15 text-white font-semibold'
                          : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/20"
                        style={{ background: bg.swatch }}
                      />
                      {bg.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 2. Clock Typography & Widgets */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              2. Gaya Jam, Warna &amp; Widget Live
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ['split-stacked', 'Split Ultra'],
                  ['bold-digital', 'Bold Sport'],
                  ['minimal-thin', 'Minimal Thin'],
                  ['analog-sport', 'Analog Dial'],
                ] as [ClockStyle, string][]
              ).map(([style, label]) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, clockStyle: style }))}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    config.clockStyle === style
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                      : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Posisi Jam</label>
                <div className="grid grid-cols-3 gap-1">
                  {(['top', 'center', 'bottom'] as ClockPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, clockPosition: pos }))}
                      className={`rounded-lg py-1.5 text-[11px] font-medium capitalize ${
                        config.clockPosition === pos
                          ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/50'
                          : 'bg-slate-900/70 text-slate-400 border border-slate-800'
                      }`}
                    >
                      {pos === 'top' ? 'Atas' : pos === 'center' ? 'Tengah' : 'Bawah'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Warna Utama</label>
                <div className="flex items-center gap-2">
                  {['#ffffff', '#e2e8f0', '#fef08a', '#bae6fd'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, textColor: c }))}
                      className={`h-7 w-7 rounded-full border-2 ${
                        config.textColor === c ? 'border-emerald-400 scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="color"
                    value={config.textColor}
                    onChange={(e) => setConfig((prev) => ({ ...prev, textColor: e.target.value }))}
                    className="h-7 w-8 cursor-pointer rounded bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1.5">Warna Aksen</label>
                <div className="flex items-center gap-2">
                  {['#10b981', '#06b6d4', '#f97316', '#f43f5e', '#a855f7'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, accentColor: c }))}
                      className={`h-7 w-7 rounded-full border-2 ${
                        config.accentColor === c ? 'border-white scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Widget toggles */}
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { key: 'showDate', label: 'Tanggal', icon: Sparkles },
                { key: 'showBattery', label: 'Baterai %', icon: Battery },
                { key: 'showSteps', label: 'Langkah', icon: Footprints },
                { key: 'showHeartRate', label: 'Detak Jantung', icon: Heart },
                { key: 'glassBackdrop', label: 'Glass Pill', icon: Layers },
              ].map(({ key, label, icon: Icon }) => {
                const enabled = config[key as keyof WatchFaceConfig] as boolean
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() =>
                      setConfig((prev) => ({
                        ...prev,
                        [key]: !enabled,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                      enabled
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-slate-900/60 text-slate-400'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 3. Photo Filters & RGB565 Hardware Options */}
          <div className="glass-panel rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Sliders className="h-4 w-4 text-amber-400" />
                3. Filter Gambar &amp; Encoding RGB565
              </h3>
              <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, endianness: 'big' }))}
                  className={`rounded-md px-2 py-1 font-mono-tech ${
                    config.endianness === 'big'
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'text-slate-400'
                  }`}
                >
                  Big-Endian (Da Fit)
                </button>
                <button
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, endianness: 'little' }))}
                  className={`rounded-md px-2 py-1 font-mono-tech ${
                    config.endianness === 'little'
                      ? 'bg-cyan-500/25 text-cyan-200'
                      : 'text-slate-400'
                  }`}
                >
                  Little-Endian
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {[
                { label: 'Zoom Foto', key: 'zoom', min: 1, max: 2.5, step: 0.05, suffix: 'x' },
                { label: 'Kecerahan', key: 'brightness', min: 50, max: 150, step: 5, suffix: '%' },
                { label: 'Kontras', key: 'contrast', min: 60, max: 160, step: 5, suffix: '%' },
                { label: 'Vignette Gelap', key: 'vignette', min: 0, max: 90, step: 5, suffix: '%' },
              ].map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="flex justify-between text-slate-400 mb-1">
                    <span>{ctrl.label}</span>
                    <span className="font-mono-tech text-slate-200">
                      {config[ctrl.key as keyof WatchFaceConfig]}
                      {ctrl.suffix}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    step={ctrl.step}
                    value={config[ctrl.key as keyof WatchFaceConfig] as number}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        [ctrl.key]: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Saved Watch Faces Local Gallery */}
      <div className="glass-panel rounded-3xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Galeri Watch Face Tersimpan ({savedFaces.length})
            </h3>
            <p className="text-xs text-slate-400">
              Disimpan 100% lokal di perangkatmu — klik kapan saja untuk muat ulang konfigurasi.
            </p>
          </div>
        </div>

        {savedFaces.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700/80 py-8 text-center text-xs text-slate-500">
            Belum ada Watch Face tersimpan. Desain wallpaper di atas lalu tekan{' '}
            <span className="text-cyan-300 font-medium">Simpan Galeri</span>.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {savedFaces.map((face) => (
              <div
                key={face.id}
                className="group glass-subtle rounded-2xl p-3 flex flex-col items-center gap-2 hover:border-emerald-500/40 transition"
              >
                <img
                  src={face.previewDataUrl}
                  alt={face.name}
                  onClick={() => {
                    setConfig(face.config)
                    setFaceTitle(face.name)
                  }}
                  className={`h-32 w-auto cursor-pointer object-contain shadow-md ${
                    face.shape === 'round' ? 'rounded-full' : 'rounded-2xl'
                  }`}
                />
                <div className="w-full text-center">
                  <div className="text-xs font-semibold text-white truncate">{face.name}</div>
                  <div className="font-mono-tech text-[10px] text-slate-400">
                    {face.width}×{face.height} • {(face.byteSize / 1024).toFixed(0)}KB
                  </div>
                </div>
                <div className="flex w-full gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setConfig(face.config)
                      setFaceTitle(face.name)
                    }}
                    className="flex-1 rounded-lg bg-slate-800 py-1 text-[11px] font-medium text-slate-200 hover:bg-emerald-500/20 hover:text-emerald-200"
                  >
                    Muat
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFace(face.id)}
                    aria-label="Hapus watch face"
                    className="rounded-lg bg-slate-800 px-2 py-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
