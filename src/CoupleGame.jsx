import {useEffect,useState} from 'react'
import {supabase,isSupabaseConfigured} from './lib/supabase.js'

const catalog={
 'love-match':{icon:'💘',title:'Love Match',questions:[['Your perfect date?',['Cosy night','Spontaneous adventure','Handmade surprise','Favourite food + film']],['After a hard day?',['Listen','Make me laugh','Hug me','Give me space']],['Dream memory?',['Sunrise trip','Cosy home','Road trip','Tiny celebrations']],['Romantic detail?',['Remember details','Unexpected texts','Everyday help','A knowing look']],['Free evening?',['Cook together','Long drive','Play games','Dress up']],['Couple superpower?',['Laugh together','Understand silently','Adventure','Feel safe']],['A disagreement?',['Talk now','Take a breather','Compromise','Reassure me']],['Best gift?',['Handwritten note','Experience','Handmade item','Photo memory']],['Ideal weekend?',['Explore','Stay in','Meet friends','Mix of all']],['Love means…',['Trust','Quality time','Thoughtfulness','Growing together']]]},
 'loyalty-test':{icon:'🕵️',title:'Loyalty Test',questions:[['An old crush texts. Best response?',['Tell my partner','Ignore it','Set a boundary','Depends on context']],['At a party I feel left out. You…',['Check in','Introduce me','Stay close','Ask what helps']],['Someone flirts with you. You…',['Set a boundary','Mention partner','Change subject','Be direct']],['We disagree. You…',['Listen calmly','Compromise','Take a break','Remember we are a team']],['Trust comes from…',['Honesty','Consistency','Boundaries','All three']]]},
 'truth-or-dare':{icon:'🎡',title:'Truth or Dare',questions:[]},
 'this-or-that':{icon:'🗝️',title:'Find the Way to Their Heart',questions:[['Perfect date?',['Coffee and talks','Surprise adventure']],['They prefer…',['Handwritten note','Useful gift']],['Free evening?',['Movie night','Explore the city']],['Comfort treat?',['Sweet','Spicy']],['Dream getaway?',['Beach','Mountains']],['Apology?',['Honest words','Changed actions']],['Feel loved through…',['Quality time','Thoughtful gestures']],['Weekend?',['Rest at home','Go explore']]]}
}
const truths=['First impression of me?','What little thing I do makes you smile?','Which memory would you relive?','What should we try together?','When do you feel appreciated?']
const dares=['Sing a song chorus','Send a voice note with three compliments','Do a dramatic movie proposal','Share a silly 15-second dance','Tell a funny memory','Give me a cute nickname','Draw me in 30 seconds','Plan a surprise date']

const copy={
 'love-match':{kicker:'Ten tiny questions',title:'Love Match',lede:'Answer on your own, then find out where your hearts land. There are no wrong answers — only interesting ones.'},
 'loyalty-test':{kicker:'Take turns, stay curious',title:'Loyalty Test',lede:'One of you sets the answers, the other guesses. It is a game about listening, not about passing or failing.'},
 'truth-or-dare':{kicker:'Spin, giggle, share',title:'Truth or Dare',lede:'Spin to see who goes next, then pick a gentle truth or a playful dare. Skipping is always okay.'},
 'this-or-that':{kicker:'Eight small choices',title:'Find the Way to Their Heart',lede:'Pick what your person would pick. The closer your paths run, the more little secrets you already know.'}
}

const pick=d=>Array.isArray(d)?d[0]:d
const storageKey='heycutu-room:'+location.pathname
const activeStorageKey='heycutu-active-game-room'
const HEART='♡'

function Confetti(){
 return <div className="cg-confetti" aria-hidden="true">{Array.from({length:26},(_,i)=><i key={i} style={{'--i':i}}/>)}</div>
}

function Ring({value,total}){
 const pct=total?Math.round(value/total*100):0
 return <div className="cg-ring" style={{'--pct':pct+'%'}}><span>{value}<small>/{total}</small></span></div>
}

function Rail({done,total}){
 return <div className="cg-rail" aria-hidden="true">{Array.from({length:total},(_,i)=><span key={i} className={'cg-dot '+(i<done?'on':'')+(i===done?' now':'')}/>)}</div>
}

export default function CoupleGame({slug}){
 const g=catalog[slug]||catalog['love-match']
 const c=copy[slug]||copy['love-match']
 const inviteMode=new URLSearchParams(location.search).has('invite')
 const [name,setName]=useState(''),[invite,setInvite]=useState(new URLSearchParams(location.search).get('invite')||'')
 const [room,setRoom]=useState(()=>{if(inviteMode)return null;try{return JSON.parse(localStorage.getItem(storageKey)||'null')}catch{return null}})
 const [activeRoom,setActiveRoom]=useState(()=>{if(inviteMode)return null;try{return JSON.parse(localStorage.getItem(activeStorageKey)||'null')}catch{return null}})
 const [activeStatus,setActiveStatus]=useState(null)
 const [answers,setAnswers]=useState({}),[expected,setExpected]=useState({}),[prompt,setPrompt]=useState('')
 const [kind,setKind]=useState('Truth'),[spinning,setSpinning]=useState(false),[selectedRole,setSelectedRole]=useState(null),[status,setStatus]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [toast,setToast]=useState('')
 const [step,setStep]=useState(0)
 const [wheelAngle,setWheelAngle]=useState(0)
 const [showInvite,setShowInvite]=useState(false)

 const role=room?.role,joined=!!status?.partner_joined
 const turn=status?.turn_role===role
 // creator_submitted / partner_submitted are absolute flags shared by both players,
 // so each side has to read its own one or it locks itself out of the questions.
 const mySubmitted=role==='creator'?!!status?.game_state?.creator_submitted:role==='partner'?!!status?.game_state?.partner_submitted:false
 const phase=status?.game_state?.loyalty_phase||'setup'
 const myMazeCount=status?.game_state?.my_maze_count||0
 const partnerMazeCount=status?.game_state?.partner_maze_count||0
 const bothMazeSubmitted=myMazeCount>=8&&partnerMazeCount>=8
 const truthDarePending=status?.game_state?.truthdare_pending||null
 const truthDareIsTarget=truthDarePending?.target_role===role

 useEffect(()=>{if(room){localStorage.setItem(storageKey,JSON.stringify(room));const metadata={...room,gameSlug:slug,gameTitle:g.title,updatedAt:Date.now()};localStorage.setItem(activeStorageKey,JSON.stringify(metadata));setActiveRoom(metadata)}else localStorage.removeItem(storageKey)},[room,slug,g.title])
 useEffect(()=>{setStep(0);setAnswers({});setExpected({});setPrompt('');setError('');setWheelAngle(0)},[slug])
 useEffect(()=>{setStep(0)},[phase,status?.game_state?.round])
 useEffect(()=>{if(!activeRoom||activeRoom.gameSlug===slug||!isSupabaseConfigured)return;let alive=true;async function checkActive(){const r=await supabase.rpc('get_game_room',{p_session_id:activeRoom.id,p_participant_token:activeRoom.token});if(!alive)return;if(r.error){localStorage.removeItem(activeStorageKey);setActiveRoom(null);setActiveStatus(null)}else setActiveStatus(pick(r.data))}checkActive();const t=setInterval(checkActive,5000);return()=>{alive=false;clearInterval(t)}},[activeRoom?.id,activeRoom?.token,activeRoom?.gameSlug,slug])
 function clearExpiredRoom(){localStorage.removeItem(storageKey);localStorage.removeItem(activeStorageKey);setRoom(null);setActiveRoom(null);setActiveStatus(null);setStatus(null)}
 function isTerminalRoomError(message=''){return /game not found or expired|invalid participant token/i.test(message)}
 async function refresh(){if(!room||!isSupabaseConfigured)return;const r=await supabase.rpc('get_game_room',{p_session_id:room.id,p_participant_token:room.token});if(r.error){if(isTerminalRoomError(r.error.message)){clearExpiredRoom();setError('This room has expired or its session is no longer valid. Create a new room or ask your person for a fresh invite.')}else setError(r.error.message)}else setStatus(pick(r.data))}
 useEffect(()=>{if(!room)return;refresh();const t=setInterval(refresh,3500);return()=>clearInterval(t)},[room?.id,room?.token])
 async function create(){if(!name.trim())return setError('Add your name so your person knows who is waiting.');if(!isSupabaseConfigured)return setError('Apply the database migrations first.');setBusy(true);setError('');const r=await supabase.rpc('create_game_session',{p_game_type:slug==='truth-or-dare'?'how-well':slug,p_creator_name:name.trim(),p_questions:g.questions.length?g.questions:[{q:'Truth or Dare turn',options:['Truth','Dare']}]});setBusy(false);if(r.error)return setError(r.error.message);const d=pick(r.data);const u=new URL(location.href);u.searchParams.set('invite',d.invite_token);setRoom({id:d.session_id,token:d.creator_token,role:'creator',name:name.trim(),inviteUrl:u.href})}
 async function join(){if(!name.trim())return setError('Add your name so your person knows who joined.');if(!isSupabaseConfigured)return setError('Apply the database migrations first.');const token=(()=>{try{return new URL(invite||location.href).searchParams.get('invite')||invite}catch{return invite}})();if(!token)return setError('That invite link looks incomplete. Ask your person to send it again.');setBusy(true);setError('');const r=await supabase.rpc('join_game_session',{p_invite_token:token,p_partner_name:name.trim(),p_expected_game_type:slug==='truth-or-dare'?'how-well':slug});setBusy(false);if(r.error)return setError(r.error.message);const d=pick(r.data);const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete('invite');history.replaceState({},'',cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);setInvite('');setRoom({id:d.session_id,token:d.partner_token,role:'partner',name:name.trim()})}
 async function action(a){setBusy(true);setError('');const r=await supabase.rpc('submit_game_action',{p_session_id:room.id,p_participant_token:room.token,p_action:a});setBusy(false);if(r.error){if(isTerminalRoomError(r.error.message)){clearExpiredRoom();setError('This room has expired or its session is no longer valid. Create a new room or ask your person for a fresh invite.')}else setError(r.error.message);return false}else{setStatus(pick(r.data));setExpected({});setAnswers({});return true}}
 async function loveSubmit(){if(Object.keys(answers).length!==10)return setError('Answer all ten questions first.');setBusy(true);const r=await supabase.rpc('submit_game_answers',{p_session_id:room.id,p_partner_token:room.token,p_answers:answers});setBusy(false);if(r.error){if(isTerminalRoomError(r.error.message)){clearExpiredRoom();setError('This room has expired or its session is no longer valid. Create a new room or ask your person for a fresh invite.')}else setError(r.error.message)}else{setStatus(s=>({...s,result:pick(r.data).result||s?.result}));refresh()}}
 function copyInvite(){const url=room?.inviteUrl||invite;navigator.clipboard?.writeText(url).then(()=>setToast('Invite link copied — send it to your person.')).catch(()=>setToast('Copy the link from the box below.'))}
 async function shareInstagram(){const url=room?.inviteUrl||invite;try{if(navigator.share)await navigator.share({title:'Come play with me 💗',text:'A little game for just the two of us.',url});else{await navigator.clipboard?.writeText(url);setToast('Link copied — paste it into your chat.')}}catch(e){if(e?.name!=='AbortError')setToast('Copy the link and paste it into your chat.')}}
 function spin(){
  if(spinning||!turn||!joined||truthDarePending)return
  setSpinning(true);setPrompt('')
  const pool=kind==='Truth'?truths:dares
  const chosen=pool[Math.floor(Math.random()*pool.length)]
  const target=Math.random()<0.5?'creator':'partner'
  setSelectedRole(target)
  const base=wheelAngle-(wheelAngle%360)
  setWheelAngle(base+360*5+(target==='partner'?180:0))
  setTimeout(()=>{setPrompt(chosen);setSpinning(false)},2600)
 }
 const result=status?.result
 const creatorName=status?.game_state?.creator_name||(room?.role==='creator'?room?.name:'Your person')
 const partnerName=room?.role==='partner'?room?.name:(status?.partner_name||'Your person')
 const pickedRole=prompt?selectedRole:(status?.last_prompt?status?.turn_role:null)
 const pickedName=pickedRole==='creator'?creatorName:pickedRole==='partner'?partnerName:''
 const activeGamePath=activeRoom?.gameSlug==='truth-or-dare'?'truth-or-dare':activeRoom?.gameSlug
 const otherGameActive=!!activeRoom&&activeRoom.gameSlug!==slug

 const answered=Object.keys(answers).length
 const loveDone=answered>=10
 const loveQ=g.questions[Math.min(step,9)]
 const loyaltyQ=g.questions[Math.min(step,4)]
 const setLoveAnswer=j=>{setAnswers(a=>({...a,[step]:j}));if(step<9)setTimeout(()=>setStep(s=>Math.min(s+1,9)),170)}

 let panel
 if(otherGameActive){
  panel=<div className="cg-resume"><span className="cg-resume-icon">💗</span><h2>You already have a room open</h2><p className="cg-muted">Only one private room can be active on a device at a time. Finish it, then come back for this one.</p><div className="cg-roomcard"><b>{activeRoom.gameTitle}</b><span>{activeRoom.role==='partner'?'Joined as':'Created as'} {activeRoom.name}</span><span>{activeStatus?.partner_joined?'Your person is connected':'Waiting for your person'}</span></div><a className="cg-btn cg-btn-solid" href={'/games/'+activeGamePath+'/'}>Return to {activeRoom.gameTitle}</a></div>
 }else if(!room){
  panel=<div className="cg-lobby">
   <h2>{inviteMode?'Join your person':'Start a private room'}</h2>
   <p className="cg-muted">{inviteMode?'You have an invite — add your name and you are in.':`Set up a room, then share one link. Only the two of you can open it.`}</p>
   <label className="cg-field"><span>Your name</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="What should your person call you?" maxLength={40}/></label>
   {inviteMode&&<label className="cg-field"><span>Invite link</span><input value={invite} onChange={e=>setInvite(e.target.value)} placeholder="Paste the link you were sent"/></label>}
   <button className="cg-btn cg-btn-solid" disabled={busy} onClick={inviteMode?join:create}>{busy?'One moment…':inviteMode?'Join the room 💗':'Create room & get link'}</button>
   <p className="cg-consent">Private by design. Answers stay hidden until you both submit.</p>
  </div>
 }else{
  panel=<div className="cg-play">
   <div className="cg-roombar">
    <div className="cg-names"><span>{creatorName}</span><em>{HEART}</em><span>{partnerName}</span></div>
    <span className={'cg-pill '+(joined?'is-live':'')}>{joined?'● Together now':'○ Waiting for your person'}</span>
   </div>
   {room.inviteUrl&&<div className="cg-invite">
    <button className="cg-link" onClick={()=>setShowInvite(v=>!v)}>{showInvite?'Hide invite link':'Invite your person'}</button>
    {showInvite&&<div className="cg-invite-box"><input readOnly value={room.inviteUrl} onFocus={e=>e.target.select()}/><div className="cg-invite-actions"><button className="cg-btn cg-btn-soft" onClick={copyInvite}>Copy</button><button className="cg-btn cg-btn-soft" onClick={()=>window.open('https://wa.me/?text='+encodeURIComponent('Come play a little game with me 💗 '+room.inviteUrl),'_blank','noopener,noreferrer')}>WhatsApp</button><button className="cg-btn cg-btn-soft" onClick={shareInstagram}>Share</button></div></div>}
   </div>}
   {toast&&<p className="cg-toast" role="status">{toast}</p>}

   {slug==='love-match'&&(status?.result
    ?<div className="cg-result"><Confetti/><Ring value={result.score} total={10}/><h3>{result.score>=8?'Beautifully in sync 💞':result.score>=5?'You two are finding your rhythm 💗':'So many lovely things left to discover 🥰'}</h3><p className="cg-muted">{result.score}/10 answers matched. Curiosity beats compatibility every time.</p></div>
    :mySubmitted
     ?<div className="cg-waiting"><span className="cg-pulse"/><h3>Your answers are safe 💌</h3><p className="cg-muted">Waiting for your person to finish theirs. The result appears the moment you are both done.</p></div>
     :<div className="cg-quizz">
       <Rail done={answered} total={10}/>
       <p className="cg-count">Question {step+1} of 10</p>
       <h3 className="cg-qtext">{loveQ[0]}</h3>
       <div className="cg-opts">{loveQ[1].map((o,j)=><button key={o} className={'cg-opt '+(answers[step]===j?'is-picked':'')} onClick={()=>setLoveAnswer(j)}>{o}<span className="cg-tick">✓</span></button>)}</div>
       <div className="cg-nav">
        <button className="cg-btn cg-btn-ghost" disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>Back</button>
        {step<9?<button className="cg-btn cg-btn-solid" disabled={answers[step]===undefined} onClick={()=>setStep(s=>Math.min(9,s+1))}>Next</button>
         :<button className="cg-btn cg-btn-solid" disabled={busy||!loveDone} onClick={loveSubmit}>{busy?'Sending…':'Reveal our match 💌'}</button>}
       </div>
      </div>)}

   {slug==='loyalty-test'&&<div className="cg-quizz">
    <div className="cg-scoreline"><span>Round {status?.game_state?.round||1}</span><span>{result?`${result.score}/${result.total} points`:'Just for fun'}</span></div>
    {!joined?<div className="cg-waiting"><span className="cg-pulse"/><h3>Waiting for your person</h3><p className="cg-muted">Share the invite link above. The game begins when they join.</p></div>
     :phase==='setup'&&turn?<>
       <Rail done={Object.keys(expected).length} total={5}/>
       <p className="cg-count">Set the answers · {step+1} of 5</p>
       <h3 className="cg-qtext">{loyaltyQ[0]}</h3>
       <div className="cg-opts">{loyaltyQ[1].map((o,j)=><button key={o} className={'cg-opt '+(expected[step]===j?'is-picked':'')} onClick={()=>{setExpected(a=>({...a,[step]:j}));if(step<4)setTimeout(()=>setStep(s=>Math.min(4,s+1)),170)}}>{o}<span className="cg-tick">✓</span></button>)}</div>
       <div className="cg-nav"><button className="cg-btn cg-btn-ghost" disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>Back</button>{step<4?<button className="cg-btn cg-btn-solid" disabled={expected[step]===undefined} onClick={()=>setStep(s=>Math.min(4,s+1))}>Next</button>:<button className="cg-btn cg-btn-solid" disabled={busy||Object.keys(expected).length!==5} onClick={()=>action({type:'loyalty_setup',expected})}>{busy?'Locking…':'Lock my answers 🔐'}</button>}</div>
      </>
     :phase==='guess'&&turn?<>
       <Rail done={Object.keys(answers).length} total={5}/>
       <p className="cg-count">Guess their answers · {step+1} of 5</p>
       <h3 className="cg-qtext">{loyaltyQ[0]}</h3>
       <div className="cg-opts">{loyaltyQ[1].map((o,j)=><button key={o} className={'cg-opt '+(answers[step]===j?'is-picked':'')} onClick={()=>{setAnswers(a=>({...a,[step]:j}));if(step<4)setTimeout(()=>setStep(s=>Math.min(4,s+1)),170)}}>{o}<span className="cg-tick">✓</span></button>)}</div>
       <div className="cg-nav"><button className="cg-btn cg-btn-ghost" disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>Back</button>{step<4?<button className="cg-btn cg-btn-solid" disabled={answers[step]===undefined} onClick={()=>setStep(s=>Math.min(4,s+1))}>Next</button>:<button className="cg-btn cg-btn-solid" disabled={busy||Object.keys(answers).length!==5} onClick={()=>action({type:'loyalty_answer',answers})}>{busy?'Sending…':'Submit my guesses'}</button>}</div>
      </>
     :<div className="cg-waiting"><span className="cg-pulse"/><h3>{turn?'Your turn is ready':'Their turn'}</h3><p className="cg-muted">You take turns setting and guessing. Nothing to do for a moment.</p></div>}
    {result&&result.total>0&&<div className="cg-result cg-result-inline"><Ring value={result.score} total={result.total}/><p className="cg-muted">{result.score>=4?'You know their heart so well 💖':'A sweet start — every round teaches you something new.'}</p></div>}
   </div>}

   {slug==='truth-or-dare'&&<div className="cg-wheelgame">
    <div className="cg-wheel-wrap">
     <div className="cg-pointer" aria-hidden="true"/>
     <div className={'cg-wheel '+(spinning?'is-spinning':'')} style={{transform:`rotate(${wheelAngle}deg)`}}>
      <div className="cg-half top"/><div className="cg-half bottom"/>
      <span className={'cg-wheel-name top '+(pickedRole==='creator'?'is-picked':'')}>{creatorName}</span>
      <span className={'cg-wheel-name bottom '+(pickedRole==='partner'?'is-picked':'')}>{partnerName}</span>
     </div>
     <div className="cg-wheel-heart" aria-hidden="true">{HEART}</div>
    </div>
    <p className="cg-wheel-caption" aria-live="polite">{spinning?'Spinning…':truthDarePending?truthDareIsTarget?'Your turn — complete your task':`${truthDarePending.target_role==='creator'?creatorName:partnerName} is taking their turn`:pickedName?`${pickedName} is up`:(!joined?'Waiting for your person to join':turn?'Your turn — spin when you are ready':'Waiting for your person to spin')}</p>

    {!joined?null:truthDarePending
      ?truthDareIsTarget
       ?<div className="cg-current">
         <small>{truthDarePending.kind||'Truth or Dare'} · Your task</small>
         <p>{truthDarePending.prompt}</p>
         <div className="cg-nav">
          <button className="cg-btn cg-btn-solid" disabled={busy} onClick={()=>action({type:'truthdare_complete',outcome:'completed'})}>Done — pass the turn 💗</button>
          <button className="cg-btn cg-btn-ghost" disabled={busy} onClick={()=>action({type:'truthdare_complete',outcome:'skipped'})}>Skip — pass the turn</button>
         </div>
        </div>
       :<div className="cg-waiting"><span className="cg-pulse"/><h3>{truthDarePending.target_role==='creator'?creatorName:partnerName} has the turn</h3><p className="cg-muted">Their task is ready. The next spin starts after they finish or skip it.</p></div>
      :turn?<>
       <div className="cg-toggle"><button className={'cg-toggle-btn '+(kind==='Truth'?'on':'')} onClick={()=>setKind('Truth')}>Truth 💬</button><button className={'cg-toggle-btn '+(kind==='Dare'?'on':'')} onClick={()=>setKind('Dare')}>Dare 🎯</button></div>
       <button className="cg-btn cg-btn-solid cg-btn-wide" disabled={spinning||busy} onClick={spin}>{spinning?'Spinning…':'Spin the wheel'}</button>
      </>:<div className="cg-waiting"><span className="cg-pulse"/><h3>Their turn</h3><p className="cg-muted">Your person will spin and choose who gets the next task.</p></div>}

    {prompt&&!truthDarePending&&<div className="cg-reveal"><small>{kind}</small><h3>{prompt}</h3><p className="cg-muted">{pickedName}, this one is for you.</p><div className="cg-nav">
      <button className="cg-btn cg-btn-solid" disabled={busy} onClick={async()=>{if(await action({type:'truthdare_assign',prompt,kind,target_role:selectedRole}))setPrompt('')}}>Assign this task to {pickedName||'them'}</button>
      <button className="cg-btn cg-btn-ghost" disabled={busy} onClick={()=>setPrompt('')}>Pick another prompt</button>
     </div></div>}
   </div>}

   {slug==='this-or-that'&&<div className="cg-maze">
    <div className="cg-path" aria-hidden="true">{g.questions.map((_,i)=><span key={i} className={'cg-node '+(i<myMazeCount?'lit':i===myMazeCount?'now':'')}>{i<myMazeCount?'✓':''}</span>)}<span className={'cg-node heart '+(myMazeCount>=8?'lit':'')}>{HEART}</span></div>
    <p className="cg-count">Your path · {Math.min(myMazeCount+1,8)} of 8</p>
    {myMazeCount<8?<>
      <h3 className="cg-qtext">{g.questions[myMazeCount][0]}</h3>
      <div className="cg-opts two">{g.questions[myMazeCount][1].map((o,j)=><button key={o} className={'cg-opt '+(answers[myMazeCount]===j?'is-picked':'')} onClick={()=>setAnswers(a=>({...a,[myMazeCount]:j}))}>{o}<span className="cg-tick">✓</span></button>)}</div>
      <button className="cg-btn cg-btn-solid cg-btn-wide" disabled={busy||answers[myMazeCount]===undefined} onClick={()=>action({type:'maze_choice',step:myMazeCount,choice:answers[myMazeCount]})}>{myMazeCount===7?'Reach their heart 💗':'One step closer'}</button>
     </>
     :bothMazeSubmitted&&result?<div className="cg-result"><Confetti/><Ring value={result.score} total={8}/><h3>{result.score>=6?'Your paths run close 💞':'Two different maps, one lovely walk 🥰'}</h3><p className="cg-muted">You matched {result.score} of 8 choices.</p></div>
     :<div className="cg-waiting"><span className="cg-pulse"/><h3>You have reached their heart 💗</h3><p className="cg-muted">Waiting for your person to finish their path ({partnerMazeCount}/8).</p></div>}
   </div>}

   <div className="cg-foot"><button className="cg-link" onClick={refresh}>Refresh room ↻</button><span className="cg-consent">Play at your own pace. Skip anything that does not feel right.</span></div>
  </div>
 }

 return <main className="cg">
  <section className="cg-hero wrap">
   <small className="cg-kicker">{HEART} {c.kicker}</small>
   <h1>{c.title} <em>for two.</em></h1>
   <p className="cg-lede">{c.lede}</p>
   <div className="cg-chips"><span className="cg-chip">🔒 Private room</span><span className="cg-chip">👫 Just the two of you</span><span className="cg-chip">🕊️ No pressure</span></div>
  </section>
  <section className="cg-body wrap">
   <div className="cg-card">{panel}{error&&<p className="cg-error" role="alert">{error}</p>}</div>
   <aside className="cg-aside">
    <span className="cg-aside-icon">{HEART}</span>
    <h3>Better together,<br/><em>never a test.</em></h3>
    <p>Games are a reason to talk, not a scoreboard for your relationship. Skip any dare, keep private things private, and enjoy the small discoveries.</p>
    <div className="cg-aside-list"><span>One private room at a time</span><span>Answers stay hidden until you both submit</span><span>Rooms rest after 7 days</span></div>
   </aside>
  </section>
 </main>
}
