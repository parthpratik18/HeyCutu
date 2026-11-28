import { useEffect, useRef, useState } from 'react'

// Original melodies generated in-browser with Web Audio; no third-party recordings.
const melodies = {
 romantic: {tempo:76,notes:[[261.63,1],[329.63,1],[392,1],[329.63,1],[293.66,1],[349.23,1],[392,2],[261.63,1],[329.63,1],[440,1],[392,1],[349.23,2]]},
 christmas: {tempo:116,notes:[[659.25,.5],[659.25,.5],[659.25,1],[659.25,.5],[659.25,.5],[659.25,1],[659.25,.5],[783.99,.5],[523.25,.75],[587.33,.25],[659.25,2],[698.46,.5],[698.46,.5],[698.46,.75],[698.46,.25],[698.46,.5],[659.25,.5],[659.25,.5],[659.25,.25],[659.25,.25],[587.33,.5],[587.33,.5],[659.25,.5],[587.33,1],[783.99,1]]}
}
export default function PageMusic({type='romantic'}) {
 const [playing,setPlaying]=useState(false),[muted,setMuted]=useState(false)
 const audio=useRef(null),timer=useRef(null),step=useRef(0),mutedRef=useRef(false)
 const melody=melodies[type]||melodies.romantic
 useEffect(()=>{mutedRef.current=muted},[muted])
 function stop(){if(timer.current)clearTimeout(timer.current);timer.current=null;setPlaying(false);if(audio.current){audio.current.close().catch(()=>{});audio.current=null}}
 function start(){if(audio.current){stop();return}const Ctx=window.AudioContext||window.webkitAudioContext;if(!Ctx)return;const ctx=new Ctx();audio.current=ctx;step.current=0;setPlaying(true)
  const play=()=>{if(!audio.current||ctx.state==='closed')return;const [freq,duration]=melody.notes[step.current%melody.notes.length];if(!mutedRef.current){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type==='christmas'?'sine':'triangle';osc.frequency.value=freq;gain.gain.setValueAtTime(.0001,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(type==='christmas'?.045:.028,ctx.currentTime+.035);gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration*60/melody.tempo*.88);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration*60/melody.tempo)}step.current++;timer.current=setTimeout(play,duration*60000/melody.tempo)};ctx.resume().then(play)
 }
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);audio.current?.close().catch(()=>{})},[])
 return <div className="page-music" aria-label="Background music controls"><button onClick={start} aria-pressed={playing}>{playing?'❚❚ Pause music':'♫ Play music'}</button>{playing&&<button className="music-volume" onClick={()=>setMuted(v=>!v)}>{muted?'Unmute':'Mute'}</button>}</div>
}
