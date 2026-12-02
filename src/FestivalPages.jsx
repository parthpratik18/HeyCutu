import { useEffect, useMemo, useState } from 'react'
import { supabase } from './lib/supabase.js'
import { createWishShareLink } from './lib/wishShare.js'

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
 return <main className="festival-hub"><section className="festival-hub-hero"><span className="festival-eyebrow">MAKE THE SEASON FEEL MAGICAL</span><h1>Little moments.<br/><em>Big celebrations.</em></h1><p>Send someone a festival experience made just for them — not just another greeting card.</p><div className="festival-sparkle">✦　❄　✧　❄　✦</div></section><section className="festival-list wrap"><div className="festival-list-head"><div><small>LIVE EXPERIENCES</small><h2>Choose a celebration</h2></div><span>{pages.length} available</span></div>{loading?<p>Loading celebrations…</p>:error?<p className="error">{error}</p>:pages.length===0?<p>New festival experiences are being prepared. Come back soon.</p>:<div className="festival-cards">{pages.map(page=><a className={'festival-card '+page.slug} href={'/festivals/'+page.slug+'/'} key={page.id||page.slug}><div className="festival-card-art"><span>{page.slug==='christmas'?'🎄':'✨'}</span><i>✦</i></div><small>{page.festival_date||'A special day'}</small><h3>{page.title}</h3><p>{page.description}</p><b>Enter the experience ↗</b></a>)}</div>}</section></main>
}
export function ChristmasExperience(){
 const params=useMemo(()=>new URLSearchParams(location.search),[])
 const [recipient,setRecipient]=useState(params.get('to')||'Someone special')
 const [sender,setSender]=useState(params.get('from')||'')
 const [message,setMessage]=useState(params.get('message')||'May your days be merry, bright and full of little moments worth remembering.')
 const [started,setStarted]=useState(false),[gift,setGift]=useState(false),[enabled,setEnabled]=useState(true),[loading,setLoading]=useState(true)
 useEffect(()=>{let alive=true;(async()=>{if(supabase){const {data,error}=await supabase.from('festival_pages').select('is_enabled').eq('slug','christmas').maybeSingle();if(alive&&!error&&data)setEnabled(data.is_enabled)}if(alive)setLoading(false)})();return()=>{alive=false}},[])
 async function createLink(){try{const url=await createWishShareLink('festival',{recipient_name:recipient.trim()||'Someone special',sender_name:sender.trim(),message:message.trim(),event_title:'Christmas',event_slug:'christmas'});await navigator.clipboard?.writeText(url);alert('Your Christmas link is copied!\\n'+url)}catch(error){alert(error.message||'Could not create your sharing link.')}}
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
