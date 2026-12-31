import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase.js'

const FALLBACK = [{slug:'christmas',title:'Christmas Magic',festival_date:'December 25',description:'A snowy little Christmas surprise',is_enabled:true}]
const ornaments = ['✦','●','✧','●','✦','●','✧','●','✦']

function useFestivalPages(){
 const [pages,setPages]=useState(FALLBACK),[loading,setLoading]=useState(true),[error,setError]=useState('')
 useEffect(()=>{let alive=true;(async()=>{if(!supabase){setLoading(false);return}
  const {data,error}=await supabase.from('festival_pages').select('id,slug,title,festival_date,description,is_enabled').eq('is_enabled',true).order('title')
  if(!alive)return;if(error){setError('Festival pages are temporarily unavailable.');}else setPages(data||[]);setLoading(false)
 })();return()=>{alive=false}},[])
 return {pages,loading,error}
}
export function FestivalHub(){
 const {pages,loading,error}=useFestivalPages()
 return <main className="festival-hub"><section className="festival-hub-hero"><span className="festival-eyebrow">MAKE THE SEASON FEEL MAGICAL</span><h1>Little moments.<br/><em>Big celebrations.</em></h1><p>Send someone a festival experience made just for them — not just another greeting card.</p><div className="festival-sparkle">✦　❄　✧　❄　✦</div></section><section className="festival-list wrap"><div className="festival-list-head"><div><small>LIVE EXPERIENCES</small><h2>Choose a celebration</h2></div><span>{pages.length} available</span></div>{loading?<p>Loading celebrations…</p>:error?<p className="error">{error}</p>:pages.length===0?<p>New festival experiences are being prepared. Come back soon.</p>:<div className="festival-cards">{pages.map(page=><a className={'festival-card '+page.slug} href={'/festivals/'+page.slug+'/'} key={page.id||page.slug}><div className="festival-card-art"><span>{page.slug==='christmas'?'🎄':page.slug==='new-year'?'🎆':'✨'}</span><i>✦</i></div><small>{page.festival_date||'A special day'}</small><h3>{page.title}</h3><p>{page.description}</p><b>Enter the experience ↗</b></a>)}</div>}</section></main>
}
export function ChristmasExperience(){
 const params=useMemo(()=>new URLSearchParams(location.search),[])
 const [recipient,setRecipient]=useState(params.get('to')||'Someone special')
 const [sender,setSender]=useState(params.get('from')||'')
 const [message,setMessage]=useState(params.get('message')||'May your days be merry, bright and full of little moments worth remembering.')
 const [started,setStarted]=useState(false),[gift,setGift]=useState(false),[enabled,setEnabled]=useState(true),[loading,setLoading]=useState(true)
 useEffect(()=>{let alive=true;(async()=>{if(supabase){const {data,error}=await supabase.from('festival_pages').select('is_enabled').eq('slug','christmas').maybeSingle();if(alive&&!error&&data)setEnabled(data.is_enabled)}if(alive)setLoading(false)})();return()=>{alive=false}},[])
 function createLink(){const url=new URL(location.href);url.searchParams.set('to',recipient.trim()||'Someone special');if(sender.trim())url.searchParams.set('from',sender.trim());else url.searchParams.delete('from');url.searchParams.set('message',message.trim());navigator.clipboard?.writeText(url.toString()).then(()=>alert('Your Christmas link is copied!')).catch(()=>alert(url.toString()))}
 if(loading)return <main className="christmas-loading">Preparing a little Christmas magic…</main>
 if(!enabled)return <main className="festival-disabled"><h1>This celebration is taking a little rest.</h1><a href="/festival-wishes/">See available festival wishes</a></main>
 return <main className="christmas-page">
  <div className="christmas-sky"><div className="moon"/><div className="starfield">✦　　·　✧　　✦　　·　✧　　✦　·　✦</div><div className="aurora aurora-one"/><div className="aurora aurora-two"/>
   <div className="snow-layer snow-a"/><div className="snow-layer snow-b"/>
   <div className="christmas-copy"><span className="christmas-kicker">A LITTLE CHRISTMAS SURPRISE</span><h1>Merry Christmas,<br/><em>{recipient || 'Someone special'}!</em></h1><p>{message}</p>{sender&&<small>With love, {sender}</small>}</div>
   <div className="village"><div className="hill hill-back"/><div className="cabin cabin-left"><div className="roof"/><div className="cabin-window"/><div className="door"/></div><div className="cabin cabin-right"><div className="roof"/><div className="cabin-window"/><div className="door"/></div><div className="tree tree-one"><i/><b/><span/></div><div className="tree tree-two"><i/><b/><span/></div><div className="tree tree-three"><i/><b/><span/></div><div className="hill hill-front"/></div>
   <div className="scene-controls"><button onClick={()=>setStarted(v=>!v)}>{started?'Pause snowfall ❄':'Start the magic ✨'}</button><button className="outline" onClick={()=>setGift(v=>!v)}>{gift?'Close the gift':'Open your gift 🎁'}</button></div>
   {gift&&<div className="gift-reveal"><button aria-label="Close" onClick={()=>setGift(false)}>×</button><span>🎁</span><h2>A little wish for you</h2><p>{message}</p><small>{sender?'Love, '+sender:'With warm Christmas wishes'}</small></div>}
   <div className="snow-ground"/>
  </div>
  <section className="christmas-personalise"><div><small>MAKE IT YOURS</small><h2>Send this little world<br/><em>to someone you love.</em></h2><p>Personalise the greeting and share a link. Their name appears inside the Christmas scene.</p></div><div className="christmas-form"><label>Recipient's name<input value={recipient} onChange={e=>setRecipient(e.target.value)} maxLength={50}/></label><label>Your name<input value={sender} onChange={e=>setSender(e.target.value)} placeholder="From… " maxLength={50}/></label><label>Your Christmas message<textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={220}/></label><button onClick={createLink}>Copy personalised link ↗</button></div></section>
 </main>
}

export function NewYearExperience(){
 const params=useMemo(()=>new URLSearchParams(location.search),[])
 const [recipient,setRecipient]=useState(params.get('to')||'My love')
 const [sender,setSender]=useState(params.get('from')||'')
 const [message,setMessage]=useState(params.get('message')||'Happy New Year, my love! I have created a new year plan for you — twelve months filled with little adventures, sweet surprises and interesting things we will do together. From January to December, let’s make every month a beautiful memory. I can’t wait to live this year with you. ❤️')
 const [showPlan,setShowPlan]=useState(true)
 const months=[
  ['January','A fresh start: make our couple bucket list and plan our first special date.'],
  ['February','Celebrate love with a thoughtful date, sweet notes and a little surprise.'],
  ['March','Try something new together and make a memory we have never made before.'],
  ['April','Plan a mini adventure, explore somewhere new and take lots of pictures.'],
  ['May','Have a cosy movie-and-snacks night and cook something together.'],
  ['June','Make a mid-year memory: a day trip, a picnic or a spontaneous outing.'],
  ['July','Start a fun little challenge together and cheer each other on.'],
  ['August','Create a playlist of our songs and have our own music-and-memory evening.'],
  ['September','Learn or try a new hobby together — just for the fun of it.'],
  ['October','Plan a festive outing, dress up and make the month extra colourful.'],
  ['November','Revisit our favourite places and celebrate how far we have come.'],
  ['December','Look back at our year, relive our favourite moments and plan the next one.']
 ]
 function createLink(){const url=new URL(location.href);url.searchParams.set('to',recipient.trim()||'My love');if(sender.trim())url.searchParams.set('from',sender.trim());else url.searchParams.delete('from');url.searchParams.set('message',message.trim());navigator.clipboard?.writeText(url.toString()).then(()=>alert('Your New Year wish link is copied!')).catch(()=>alert(url.toString()))}
 return <main className="newyear-page"><style>{`
 .newyear-page{min-height:100vh;padding:0 0 70px;background:radial-gradient(circle at 12% 5%,#493b79 0,transparent 30%),radial-gradient(circle at 90% 15%,#713d69 0,transparent 30%),linear-gradient(145deg,#151a39,#282044 55%,#3b2348);color:#fff}
 .newyear-hero{max-width:1050px;margin:auto;padding:76px 22px 48px;text-align:center}.newyear-kicker{font-size:10px;letter-spacing:3px;font-weight:800;color:#f8c6d9}.newyear-hero h1{font:500 clamp(45px,8vw,82px)/1.05 'Playfair Display',serif;margin:18px 0}.newyear-hero h1 em{color:#ffb8d1}.newyear-hero p{max-width:640px;margin:0 auto;color:#e6d9ec;font-size:14px;line-height:1.9}.newyear-stars{font-size:24px;letter-spacing:12px;color:#f8d5a5;margin-bottom:16px}
 .newyear-shell{width:min(920px,calc(100% - 32px));margin:0 auto}.newyear-letter{background:#fffafc;color:#49344b;border-radius:25px;padding:clamp(24px,5vw,46px);box-shadow:0 24px 80px #09081766;text-align:center}.newyear-letter .year-icon{font-size:48px}.newyear-letter h2{font:500 clamp(28px,4vw,42px) 'Playfair Display',serif;margin:12px 0;color:#54324f}.newyear-letter p{white-space:pre-wrap;color:#765c72;font:500 15px/1.9 'Playfair Display',serif}.newyear-sign{color:#bd5687;font:italic 16px 'Playfair Display',serif;margin-top:22px}
 .newyear-plan-head{display:flex;align-items:end;justify-content:space-between;gap:16px;margin:48px 0 20px}.newyear-plan-head h2{font:500 clamp(28px,4vw,40px) 'Playfair Display',serif;margin:7px 0}.newyear-plan-head p{font-size:12px;color:#d9c9df;margin:0}.newyear-months{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}.newyear-month{border:1px solid #ffffff24;background:#ffffff12;border-radius:17px;padding:20px;backdrop-filter:blur(8px)}.newyear-month b{display:block;color:#ffc1d8;font:500 22px 'Playfair Display',serif;margin-bottom:8px}.newyear-month p{font-size:12px;line-height:1.7;color:#eee1f0;margin:0}.newyear-form{margin:44px auto 0;background:#fff;color:#50384f;border-radius:22px;padding:25px;max-width:650px}.newyear-form h2{font:500 27px 'Playfair Display',serif;margin:0 0 8px}.newyear-form>p{font-size:12px;color:#887287}.newyear-form label{display:flex;flex-direction:column;gap:7px;font-size:11px;font-weight:800;margin:15px 0}.newyear-form input,.newyear-form textarea{border:1px solid #eadce7;border-radius:10px;padding:12px;font:13px inherit;color:#49344b}.newyear-form textarea{min-height:130px;resize:vertical}.newyear-form button{border:0;border-radius:99px;background:#b83f7b;color:#fff;padding:13px 20px;font-weight:800;cursor:pointer}.newyear-toggle{border:1px solid #ffffff55;background:transparent;color:#fff;border-radius:99px;padding:10px 15px;cursor:pointer}
 @media(max-width:700px){.newyear-months{grid-template-columns:repeat(2,minmax(0,1fr))}.newyear-hero{padding-top:50px}.newyear-plan-head{align-items:start;flex-direction:column}}
 @media(max-width:430px){.newyear-months{grid-template-columns:1fr}}
 `}</style><section className="newyear-hero"><div className="newyear-stars">✦ ✧ ✨ ✧ ✦</div><span className="newyear-kicker">A WHOLE YEAR OF LITTLE MOMENTS</span><h1>Happy New Year,<br/><em>{recipient||'my love'}!</em></h1><p>A new year, twelve new chapters and so many beautiful memories waiting for us.</p></section><div className="newyear-shell"><section className="newyear-letter"><div className="year-icon">🥂💗</div><h2>My New Year wish for you</h2><p>{message}</p>{sender&&<div className="newyear-sign">Forever yours, {sender} ♡</div>}</section><div className="newyear-plan-head"><div><span className="newyear-kicker">JANUARY TO DECEMBER</span><h2>Our little plan for the year</h2><p>12 months. 12 reasons to make memories together.</p></div><button className="newyear-toggle" onClick={()=>setShowPlan(v=>!v)}>{showPlan?'Hide our plan':'Reveal our plan ✨'}</button></div>{showPlan&&<section className="newyear-months">{months.map(([month,plan])=><article className="newyear-month" key={month}><b>{month}</b><p>{plan}</p></article>)}</section>}<section className="newyear-form"><h2>Make this wish yours 💌</h2><p>Personalise the names and message, then copy a link to share this New Year surprise.</p><label>Their name<input value={recipient} onChange={e=>setRecipient(e.target.value)} maxLength={60}/></label><label>Your name<input value={sender} onChange={e=>setSender(e.target.value)} placeholder="From… " maxLength={60}/></label><label>Your message<textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={700}/></label><button onClick={createLink}>Copy personalised wish link ↗</button></section></div></main>
}

export function FestivalAdmin(){
 const [session,setSession]=useState(null),[checking,setChecking]=useState(true),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[pages,setPages]=useState([]),[error,setError]=useState(''),[saving,setSaving]=useState('')
 useEffect(()=>{if(!supabase){setError('Supabase is not configured.');setChecking(false);return}supabase.auth.getSession().then(({data})=>{setSession(data.session);setChecking(false)});const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,next)=>setSession(next));return()=>subscription.unsubscribe()},[])
 const isAdmin=session?.user?.app_metadata?.role==='admin'
 async function load(){const {data,error}=await supabase.from('festival_pages').select('*').order('title');if(error)setError(error.message);else setPages(data||[])}
 useEffect(()=>{if(isAdmin)load()},[isAdmin])
 async function login(e){e.preventDefault();setError('');const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)setError(error.message);else if(data.user?.app_metadata?.role!=='admin'){await supabase.auth.signOut();setError('This account is not authorised to manage festival pages.')}}
 async function toggle(page){setSaving(page.id);setError('');const {error}=await supabase.from('festival_pages').update({is_enabled:!page.is_enabled}).eq('id',page.id);if(error)setError(error.message);else setPages(current=>current.map(p=>p.id===page.id?{...p,is_enabled:!p.is_enabled}:p));setSaving('')}
 if(checking)return <main className="wrap section">Checking admin access…</main>
 if(!isAdmin)return <main className="wrap section"><form className="form-card gift-admin-login" onSubmit={login}><small className="festival-eyebrow">PRIVATE ADMIN AREA</small><h2>Festival page controls</h2><p>Sign in with your authorised HeyCutu administrator account.</p><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<p className="error">{error}</p>}<button className="btn">Sign in</button></form></main>
 return <main className="festival-admin wrap"><small className="festival-eyebrow">ADMIN ONLY</small><h1>Festival page controls</h1><p>Turn experiences on or off. Disabled pages disappear from the public Festival Wishes list and direct links show an unavailable message.</p>{error&&<p className="error">{error}</p>}<div className="festival-admin-list">{pages.map(page=><article key={page.id}><div><b>{page.title}</b><small>/{page.slug}/ · {page.festival_date||'Date not set'}</small><p>{page.description}</p></div><button disabled={saving===page.id} className={page.is_enabled?'enabled':''} onClick={()=>toggle(page)}>{saving===page.id?'Saving…':page.is_enabled?'ON · Visible':'OFF · Hidden'}</button></article>)}</div><button className="btn soft" onClick={()=>supabase.auth.signOut()}>Sign out</button></main>
}
