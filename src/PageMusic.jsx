import { useCallback, useEffect, useRef, useState } from 'react'

// A soft, original ambient love theme: warm sustained pads with sparse, gentle chimes.
const chords = [
  [130.81, 164.81, 196.00],
  [110.00, 130.81, 164.81],
  [87.31, 110.00, 130.81],
  [98.00, 123.47, 146.83]
]
const accents = [392.00, 329.63, 440.00, 392.00, 293.66, 349.23, 392.00, 329.63]

function ambientPad(ctx, frequencies, at, duration, master) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(780, at)
  filter.Q.value = 0.45
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.linearRampToValueAtTime(0.022, at + 1.1)
  gain.gain.setValueAtTime(0.022, at + duration - 1.0)
  gain.gain.linearRampToValueAtTime(0.0001, at + duration)
  filter.connect(gain); gain.connect(master)
  frequencies.forEach((frequency, index) => {
    const osc = ctx.createOscillator(), voiceGain = ctx.createGain()
    osc.type = 'sine'; osc.frequency.setValueAtTime(frequency, at); osc.detune.setValueAtTime(index % 2 ? -4 : 4, at)
    voiceGain.gain.value = index === 0 ? 0.55 : 0.32
    osc.connect(voiceGain); voiceGain.connect(filter); osc.start(at); osc.stop(at + duration + 0.05)
  })
}
function softChime(ctx, frequency, at, master) {
  const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), osc = ctx.createOscillator()
  gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(0.012, at + 0.035); gain.gain.exponentialRampToValueAtTime(0.0001, at + 2.2)
  filter.type = 'lowpass'; filter.frequency.value = 1700; osc.type = 'sine'; osc.frequency.value = frequency
  osc.connect(filter); filter.connect(gain); gain.connect(master); osc.start(at); osc.stop(at + 2.25)
}
export default function PageMusic() {
 const [playing,setPlaying]=useState(false),[muted,setMuted]=useState(false),[needsTap,setNeedsTap]=useState(true)
 const audio=useRef(null),timer=useRef(null),beat=useRef(0),mutedRef=useRef(false),masterRef=useRef(null)
 const stop=useCallback(()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;if(audio.current){const ctx=audio.current;audio.current=null;masterRef.current=null;ctx.close().catch(()=>{})}setPlaying(false)},[])
 const start=useCallback(async()=>{const AudioCtx=window.AudioContext||window.webkitAudioContext;if(!AudioCtx)return;let ctx=audio.current;if(!ctx||ctx.state==='closed'){ctx=new AudioCtx();audio.current=ctx;const master=ctx.createGain();master.gain.value=0.72;master.connect(ctx.destination);masterRef.current=master}if(ctx.state==='running')return;try{await ctx.resume();if(ctx.state!=='running'){setNeedsTap(true);return}setNeedsTap(false);setPlaying(true);beat.current=0;const playPhrase=()=>{if(audio.current!==ctx||ctx.state!=='running')return;const index=beat.current%chords.length,now=ctx.currentTime+0.12;if(!mutedRef.current&&masterRef.current){ambientPad(ctx,chords[index],now,5.8,masterRef.current);if(beat.current%2===1)softChime(ctx,accents[beat.current%accents.length],now+1.15,masterRef.current)}beat.current++;timer.current=setTimeout(playPhrase,5200)};playPhrase()}catch{setNeedsTap(true)}},[])
 useEffect(()=>{mutedRef.current=muted},[muted])
 useEffect(()=>{start();const resume=()=>{if(!audio.current||audio.current.state==='suspended')start()};window.addEventListener('pointerdown',resume);window.addEventListener('keydown',resume);return()=>{window.removeEventListener('pointerdown',resume);window.removeEventListener('keydown',resume);if(timer.current)clearTimeout(timer.current);if(audio.current)audio.current.close().catch(()=>{})}},[start])
 return <div className="page-music" aria-label="Romantic ambient music controls">{playing?<><span className="music-status">♫ Soft romantic ambience</span><button onClick={stop} aria-label="Pause background music">Ⅱ Pause</button><button className="music-volume" onClick={()=>setMuted(v=>!v)}>{muted?'Unmute':'Mute'}</button></>:<button onClick={start} aria-label="Play romantic ambient music">♫ {needsTap?'Tap for soft music':'Play soft music'}</button>}</div>
}
