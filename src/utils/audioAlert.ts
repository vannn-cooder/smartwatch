/**
 * Lightweight Web Audio synthesizer for Anti-Lost Alarm, Abnormal HR Warning,
 * and Pomodoro Session Chimes (zero external audio files needed).
 */

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  return Ctx ? new Ctx() : null
}

export function playAlertTone(kind: 'radar' | 'hr-warning' | 'chime' | 'ping'): void {
  try {
    const ctx = getAudioContext()
    if (!ctx) return

    const now = ctx.currentTime

    const beep = (start: number, duration: number, freq: number, type: OscillatorType, gainVal = 0.16) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.02)
    }

    if (kind === 'radar') {
      beep(now, 0.18, 920, 'sawtooth', 0.14)
      beep(now + 0.22, 0.18, 720, 'sawtooth', 0.14)
      beep(now + 0.44, 0.25, 920, 'sawtooth', 0.16)
    } else if (kind === 'hr-warning') {
      beep(now, 0.12, 880, 'triangle', 0.18)
      beep(now + 0.18, 0.12, 880, 'triangle', 0.18)
      beep(now + 0.36, 0.28, 1180, 'triangle', 0.18)
    } else if (kind === 'chime') {
      beep(now, 0.22, 523.25, 'sine', 0.14)
      beep(now + 0.18, 0.24, 659.25, 'sine', 0.14)
      beep(now + 0.36, 0.38, 783.99, 'sine', 0.16)
    } else {
      beep(now, 0.11, 660, 'sine', 0.1)
    }

    setTimeout(() => {
      ctx.close().catch(() => {})
    }, 1500)
  } catch {
    // Browser autoplay policy may block audio before user gesture
  }
}

export function estimateDistanceMeters(rssi: number, txPower = -59, envFactor = 2.4): number {
  const ratio = (txPower - rssi) / (10 * envFactor)
  return Math.max(0.2, Math.round(Math.pow(10, ratio) * 10) / 10)
}
