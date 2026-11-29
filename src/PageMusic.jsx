import { useCallback, useEffect, useRef, useState } from 'react'

// Original, browser-generated romantic piano-style music. No recordings or copyrighted tracks.
const progression = [
  [261.63, 329.63, 392.00, 523.25], // C
  [220.00, 261.63, 329.63, 440.00], // Am
  [174.61, 220.00, 261.63, 349.23], // F
  [196.00, 246.94, 293.66, 392.00], // G
  [261.63, 329.63, 392.00, 523.25],
  [196.00, 246.94, 293.66, 392.00],
  [220.00, 261.63, 329.63, 440.00],
  [174.61, 220.00, 261.63, 349.23]
]
const melody = [523.25, 493.88, 440.00, 392.00, 440.00, 523.25, 587.33, 523.25, 493.88, 440.00, 392.00, 349.23, 392.00, 440.00, 493.88, 523.25]

function pianoNote(ctx, frequency, startAt, length, volume = 0.12) {
  const master = ctx.createGain()
  master.gain.setValueAtTime(0.0001, startAt)
  master.gain.exponentialRampToValueAtTime(volume, startAt + 0.012)
  master.gain.exponentialRampToValueAtTime(0.0001, startAt + length)
  master.connect(ctx.destination)
  // Inharmonic partials create a soft, plucked piano-like tone.
  ;[1, 2.01, 3.9].forEach((partial, index) => {
    const osc = ctx.createOscillator()
    const partialGain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(frequency * partial, startAt)
    partialGain.gain.value = index === 0 ? 1 : index === 1 ? 0.24 : 0.07
    osc.connect(partialGain)
    partialGain.connect(master)
    osc.start(startAt)
    osc.stop(startAt + length + 0.03)
  })
}

export default function PageMusic() {
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [needsTap, setNeedsTap] = useState(true)
  const audio = useRef(null)
  const timer = useRef(null)
  const beat = useRef(0)
  const mutedRef = useRef(false)

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    if (audio.current) {
      const ctx = audio.current
      audio.current = null
      ctx.close().catch(() => {})
    }
    setPlaying(false)
  }, [])

  const start = useCallback(async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    // Reuse a suspended context after autoplay is blocked; do not strand the player.
    let ctx = audio.current
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioCtx()
      audio.current = ctx
    }
    if (ctx.state === 'running') return
    try {
      await ctx.resume()
      if (ctx.state !== 'running') {
        setNeedsTap(true)
        return
      }
      setNeedsTap(false)
      setPlaying(true)
      beat.current = 0
      const playBeat = () => {
        if (audio.current !== ctx || ctx.state !== 'running') return
        const index = beat.current % progression.length
        const chord = progression[index]
        const now = ctx.currentTime + 0.04
        if (!mutedRef.current) {
          // Gentle broken-chord accompaniment and a simple lyrical top line.
          chord.forEach((note, i) => pianoNote(ctx, note, now + i * 0.105, 1.55, 0.075))
          pianoNote(ctx, melody[beat.current % melody.length] * 2, now + 0.32, 1.15, 0.035)
        }
        beat.current += 1
        timer.current = setTimeout(playBeat, 720)
      }
      playBeat()
    } catch {
      setNeedsTap(true)
    }
  }, [])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  useEffect(() => {
    // Attempt autoplay on entry. Browsers may block audible autoplay until a user gesture.
    start()
    const resumeAfterGesture = () => {
      if (!audio.current) start()
    }
    window.addEventListener('pointerdown', resumeAfterGesture)
    window.addEventListener('keydown', resumeAfterGesture)
    return () => {
      window.removeEventListener('pointerdown', resumeAfterGesture)
      window.removeEventListener('keydown', resumeAfterGesture)
      if (timer.current) clearTimeout(timer.current)
      if (audio.current) audio.current.close().catch(() => {})
    }
  }, [start])

  return <div className="page-music" aria-label="Romantic background music controls">
    {playing ? <>
      <span className="music-status">♫ Romantic piano</span>
      <button onClick={stop} aria-label="Pause background music">Ⅱ Pause</button>
      <button className="music-volume" onClick={() => setMuted(value => !value)}>{muted ? 'Unmute' : 'Mute'}</button>
    </> : <button onClick={start} aria-label="Play romantic piano music">♫ {needsTap ? 'Tap to hear music' : 'Play romantic piano'}</button>}
  </div>
}
