import {useCallback,useEffect,useRef,useState} from 'react'
import {Canvas,useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'
import { HospitalModels, EchoCharacter } from './HospitalModels'
type Pose={t:number;x:number;y:number;z:number;yaw:number;pitch:number};type Run=Pose[]
type Action='forward'|'back'|'left'|'right'|'jump'|'sprint'|'replay'|'interact'|'pause'
type Bindings=Record<Action,string>
const DEFAULT:Bindings={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sprint:'ShiftLeft',replay:'KeyR',interact:'KeyE',pause:'Escape'}
const LABEL:Record<Action,string>={forward:'Move forward',back:'Move backward',left:'Move left',right:'Move right',jump:'Jump',sprint:'Sprint',replay:'Replay last run',interact:'Interact',pause:'Pause'}
const ACTIONS=Object.keys(DEFAULT) as Action[]
const LEDGE={x:0,z:-4.45,w:4.2,d:3.1,top:2.15}
type Collider={x:number;z:number;w:number;d:number;h:number}
const BLOCKS:Collider[]=[
 // Existing ward furniture
 {x:0,z:5.45,w:1.45,d:2.8,h:1.2},       // adjustable bed
 {x:2.05,z:5.65,w:.78,d:.72,h:1.85},     // patient monitor
 {x:3.55,z:2.65,w:.42,d:3.6,h:1.95},    // privacy screen
 {x:-5.25,z:-3.6,w:1.15,d:.78,h:1.65},  // bedside cabinet
 {x:4.7,z:.3,w:2.35,d:1.1,h:1.25},     // waiting-room seating
 // Newly added ward props
 {x:4.85,z:-4.65,w:.9,d:1.05,h:1.05},  // wheelchair
 {x:-4.75,z:4.65,w:1.08,d:.78,h:1.4},  // crash cart
 {x:-4.75,z:1.85,w:.9,d:.65,h:.95},    // three-shelf medical supply cart
 {x:4.85,z:-1.65,w:.66,d:.72,h:1.65},  // IV stand
]
const SEALED_DOOR:Collider={x:0,z:-7.2,w:2.5,d:.5,h:5.1}
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
const keyName=(c:string)=>({Space:'SPACE',ShiftLeft:'SHIFT',ShiftRight:'SHIFT',Escape:'ESC',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'} as Record<string,string>)[c]??c.replace('Key','').replace('Digit','')
function World({solved}:{solved:boolean}){return <>
 <color attach="background" args={['#101820']}/><fog attach="fog" args={['#18232b',13,34]}/>
 <ambientLight intensity={.62} color="#d6e0e5"/><hemisphereLight args={['#edf4f5','#38434a',.7]}/>
 <directionalLight position={[-4,9,4]} intensity={1.1} castShadow shadow-mapSize={[2048,2048]}/>
 <pointLight position={[0,5.8,-3]} intensity={10} distance={13} color="#e3eff4"/><pointLight position={[0,5.4,4]} intensity={7} distance={10} color="#d4e5ec"/>
 <pointLight position={[-4,3,0]} intensity={2.4} distance={7} color="#b7d9e8"/>
 
 <mesh position={[0,-.18,0]} receiveShadow><boxGeometry args={[13,.36,15]}/><meshStandardMaterial color="#87969b" roughness={.32}/></mesh>
 {Array.from({length:12},(_,i)=><mesh key={'tilex'+i} position={[-5.5+i,0.006,0]}><boxGeometry args={[.018,.008,14.6]}/><meshStandardMaterial color="#c0cacc" roughness={.8}/></mesh>)}
 {Array.from({length:14},(_,i)=><mesh key={'tilez'+i} position={[0,.006,-6.7+i]}><boxGeometry args={[12.7,.008,.018]}/><meshStandardMaterial color="#c0cacc" roughness={.8}/></mesh>)}
 
 <mesh position={[-1.86,3.25,-7.35]}><boxGeometry args={[.78,6.5,.3]}/><meshStandardMaterial color="#c5cecf" roughness={.9}/></mesh><mesh position={[1.86,3.25,-7.35]}><boxGeometry args={[.78,6.5,.3]}/><meshStandardMaterial color="#c5cecf" roughness={.9}/></mesh>
 <mesh position={[-4.25,3.25,-7.35]}><boxGeometry args={[4.5,6.5,.3]}/><meshStandardMaterial color="#b8c4c7" roughness={.9}/></mesh>
 <mesh position={[4.25,3.25,-7.35]}><boxGeometry args={[4.5,6.5,.3]}/><meshStandardMaterial color="#b8c4c7" roughness={.9}/></mesh>
 <mesh position={[0,6.35,-7.35]}><boxGeometry args={[4.5,.3,.3]}/><meshStandardMaterial color="#aebabc"/></mesh>
 {solved?<group position={[0,0,-7.05]}><mesh position={[0,2.6,-.05]}><boxGeometry args={[2.5,5.2,.12]}/><meshStandardMaterial color="#23343b" transparent opacity={.14}/></mesh><pointLight position={[0,2.4,.7]} color="#8ed8ef" intensity={3} distance={5}/></group>:<group position={[0,2.5,-7.05]}><mesh><boxGeometry args={[2.5,5,.18]}/><meshStandardMaterial color="#66777d" metalness={.35} roughness={.5}/></mesh><mesh position={[0,0,.11]}><boxGeometry args={[2.25,4.75,.025]}/><meshStandardMaterial color="#91a6ad" transparent opacity={.28}/></mesh><mesh position={[.92,0,.16]}><sphereGeometry args={[.055,12,12]}/><meshStandardMaterial color="#d4e0e1" metalness={.8}/></mesh></group>}
 <mesh position={[-6.35,3.25,0]}><boxGeometry args={[.3,6.5,15]}/><meshStandardMaterial color="#b8c4c7"/></mesh><mesh position={[6.35,3.25,0]}><boxGeometry args={[.3,6.5,15]}/><meshStandardMaterial color="#b8c4c7"/></mesh>
 <mesh position={[0,6.55,0]}><boxGeometry args={[13,.2,15]}/><meshStandardMaterial color="#d5dcda" roughness={.85}/></mesh>
 
 {[-4,0,4].map(x=><group key={x} position={[x,6.43,-1.5]}><mesh><boxGeometry args={[2.1,.035,.65]}/><meshStandardMaterial color="#f5f7f3" emissive="#e9f4f4" emissiveIntensity={1.5}/></mesh><pointLight position={[0,-.35,0]} intensity={2.3} distance={7} color="#edf7f8"/></group>)}
 
 <mesh position={[-2.35,.035,-2.15]}><boxGeometry args={[1.25,.07,1.05]}/><meshStandardMaterial color={solved?'#7fc8c6':'#596d73'} emissive={solved?'#5abfc1':'#142a30'} emissiveIntensity={solved?1.8:.25} metalness={.45}/></mesh>
 <mesh position={[-2.35,.078,-2.15]}><boxGeometry args={[.96,.018,.76]}/><meshStandardMaterial color={solved?'#b4f2e9':'#9aabb0'} emissive={solved?'#6bd8cf':'#263e45'} emissiveIntensity={solved?1.2:.2}/></mesh>
 
 <mesh position={[-4.8,1.3,1.8]}><boxGeometry args={[.08,2.6,2.1]}/><meshStandardMaterial color="#9eafb2" transparent opacity={.25}/></mesh>
 <mesh position={[0,2.95,-6.95]}><boxGeometry args={[1.2,.16,.05]}/><meshStandardMaterial color="#a6b7b9"/></mesh>
 <mesh position={[0,2.96,-6.91]}><boxGeometry args={[.35,.06,.025]}/><meshStandardMaterial color="#6d999f" emissive="#477b83" emissiveIntensity={.5}/></mesh>
 </>}
function Player({active,doorOpen,bindings,echoRun,setLiveRun,setEchoPose,restartToken,setMapPosition,onInteract,onPuzzleSolved,onVoiceZone}:{active:boolean;doorOpen:boolean;bindings:Bindings;echoRun:Run;setLiveRun:(r:Run)=>void;setEchoPose:(p:Pose|null)=>void;restartToken:number;setMapPosition:(p:{x:number;z:number})=>void;onInteract:()=>void;onPuzzleSolved:()=>void;onVoiceZone:()=>void}){
 const {camera}=useThree(),keys=useRef<Record<string,boolean>>({}),yaw=useRef(0),pitch=useRef(0),vy=useRef(0),elapsed=useRef(0),runStart=useRef(0),sample=useRef(0),runRef=useRef<Run>([]),echoRef=useRef(echoRun),echoTime=useRef(0),velocity=useRef(new THREE.Vector3()),grounded=useRef(true),mapTick=useRef(0),voiceTriggered=useRef(false),puzzleTriggered=useRef(false),bindRef=useRef(bindings)
 bindRef.current=bindings
 useEffect(()=>{camera.position.set(0,1.65,1.9)},[camera])
 useEffect(()=>{echoRef.current=echoRun;echoTime.current=0;runStart.current=elapsed.current;runRef.current=[];sample.current=0},[echoRun,restartToken])
 useEffect(()=>{const down=(e:KeyboardEvent)=>{if(Object.values(bindRef.current).includes(e.code))e.preventDefault();keys.current[e.code]=true},up=(e:KeyboardEvent)=>{keys.current[e.code]=false},look=(e:MouseEvent)=>{if(document.pointerLockElement===document.querySelector('canvas')){yaw.current-=e.movementX*.0022;pitch.current=clamp(pitch.current-e.movementY*.002,-1.25,1.25)}},blur=()=>{keys.current={}};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('mousemove',look);window.addEventListener('blur',blur);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('mousemove',look);window.removeEventListener('blur',blur)}},[])
 useFrame((_,delta)=>{if(!active)return;const dt=Math.min(delta,.035),k=keys.current,b=bindRef.current,f=Number(!!k[b.forward])-Number(!!k[b.back]),s=Number(!!k[b.right])-Number(!!k[b.left]),input=new THREE.Vector3(s,0,-f);if(input.lengthSq()>1)input.normalize();input.applyAxisAngle(new THREE.Vector3(0,1,0),yaw.current)
 const desired=input.multiplyScalar(k[b.sprint]?5.25:3.45),blend=1-Math.exp(-(desired.lengthSq()?16:20)*dt);velocity.current.x=THREE.MathUtils.lerp(velocity.current.x,desired.x,blend);velocity.current.z=THREE.MathUtils.lerp(velocity.current.z,desired.z,blend)
 const radius=.29,oldX=camera.position.x,oldZ=camera.position.z,feet=camera.position.y-1.65
 const overlap=(x:number,z:number,bx:number,bz:number,w:number,d:number)=>x+radius>bx-w/2&&x-radius<bx+w/2&&z+radius>bz-d/2&&z-radius<bz+d/2
 const activeColliders=doorOpen?BLOCKS:[...BLOCKS,SEALED_DOOR]
 const blockedAt=(x:number,z:number)=>activeColliders.some(o=>feet<o.h-.02&&feet>-.08&&overlap(x,z,o.x,o.z,o.w,o.d))
 let nx=clamp(oldX+velocity.current.x*dt,-6.15,6.15),nz=oldZ
 // Resolve X and Z independently so the player can slide along furniture instead of sticking.
 if(blockedAt(nx,oldZ))nx=oldX
 if(feet<LEDGE.top-.02&&feet>LEDGE.top-1&&overlap(nx,oldZ,LEDGE.x,LEDGE.z,LEDGE.w,LEDGE.d))nx=oldX
 camera.position.x=nx
 nz=clamp(oldZ+velocity.current.z*dt,-7.1,7.1)
 if(blockedAt(nx,nz))nz=oldZ
 const onLedge=feet>=LEDGE.top-.08&&overlap(nx,oldZ,LEDGE.x,LEDGE.z,LEDGE.w,LEDGE.d)
 if(feet<LEDGE.top-.02&&!onLedge&&feet>LEDGE.top-1&&overlap(nx,nz,LEDGE.x,LEDGE.z,LEDGE.w,LEDGE.d))nz=oldZ
 camera.position.z=nz
 if(k[b.jump]&&grounded.current){vy.current=6.35;grounded.current=false;keys.current[b.jump]=false}
 const previousFeet=camera.position.y-1.65;vy.current-=17*dt;camera.position.y+=vy.current*dt;let floor=0
 if(overlap(camera.position.x,camera.position.z,LEDGE.x,LEDGE.z,LEDGE.w,LEDGE.d)&&vy.current<=0&&previousFeet>=LEDGE.top-.08)floor=LEDGE.top
 for(const o of BLOCKS)if(overlap(camera.position.x,camera.position.z,o.x,o.z,o.w,o.d)&&vy.current<=0&&previousFeet>=o.h-.08)floor=Math.max(floor,o.h)
 if(camera.position.y-1.65<=floor){camera.position.y=floor+1.65;vy.current=0;grounded.current=true}else grounded.current=false
 camera.rotation.order='YXZ';camera.rotation.set(pitch.current,yaw.current,0);elapsed.current+=dt;sample.current+=dt;mapTick.current+=dt
 if(sample.current>=.05){sample.current=0;const p:Pose={t:elapsed.current-runStart.current,x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw.current,pitch:pitch.current};runRef.current=[...runRef.current,p];setLiveRun(runRef.current)}
 if(mapTick.current>.12){mapTick.current=0;setMapPosition({x:camera.position.x,z:camera.position.z})}
 if(echoRef.current.length>1){const arr=echoRef.current,dur=arr[arr.length-1].t;echoTime.current=Math.min(echoTime.current+dt,dur);let i=0;while(i<arr.length-2&&arr[i+1].t<echoTime.current)i++;const a=arr[i],bb=arr[Math.min(i+1,arr.length-1)],m=bb.t===a.t?0:(echoTime.current-a.t)/(bb.t-a.t);const ep={t:echoTime.current,x:THREE.MathUtils.lerp(a.x,bb.x,m),y:THREE.MathUtils.lerp(a.y,bb.y,m),z:THREE.MathUtils.lerp(a.z,bb.z,m),yaw:THREE.MathUtils.lerp(a.yaw,bb.yaw,m),pitch:0};setEchoPose(ep);if(!puzzleTriggered.current&&Math.hypot(ep.x+2.35,ep.z+2.15)<.72){puzzleTriggered.current=true;onPuzzleSolved() }}else setEchoPose(null)
 if(camera.position.z>4.25&&!voiceTriggered.current){voiceTriggered.current=true;onVoiceZone()}
 if(camera.position.distanceTo(new THREE.Vector3(2.05,0,5.65))<1.7&&k[b.interact]){keys.current[b.interact]=false;onInteract()}
 })
 return null
}
function MapPanel({position}:{position:{x:number;z:number}}){return <div className="mini-map"><div className="map-label">WARD MAP</div><div className="map-room"><span className="map-ledge">RAISED LEDGE</span>{BLOCKS.map((o)=><i key={`${o.x}-${o.z}`} className="map-obstacle" style={{left:`${(o.x+6.1)/12.2*100}%`,top:`${(7.1-o.z)/14.2*100}%`,width:`${o.w/12.2*100}%`,height:`${o.d/14.2*100}%`}}/>)}<span className="map-console">CONSOLE</span><span className="map-player" style={{left:`${(position.x+6.1)/12.2*100}%`,top:`${(7.1-position.z)/14.2*100}%`}}/></div></div>}
export default function App(){
 const [screen,setScreen]=useState<'menu'|'playing'|'paused'|'settings'>('menu'),[settingsFrom,setSettingsFrom]=useState<'menu'|'paused'>('menu'),[liveRun,setLiveRun]=useState<Run>([]),[echoRun,setEchoRun]=useState<Run>([]),[echoPose,setEchoPose]=useState<Pose|null>(null),[mapPosition,setMapPosition]=useState({x:0,z:1.9}),[message,setMessage]=useState('A strange room. Find a way through the sealed door.') ,[puzzleSolved,setPuzzleSolved]=useState(false),[restartToken,setRestartToken]=useState(0),[bindings,setBindings]=useState<Bindings>(()=>{try{return {...DEFAULT,...JSON.parse(localStorage.getItem('echo-controls')||'{}')}}catch{return DEFAULT}}),[waitingFor,setWaitingFor]=useState<Action|null>(null)
 const liveRef=useRef(liveRun);liveRef.current=liveRun
 const replay=useCallback(()=>{const run=liveRef.current;if(run.length<8){setMessage('Record a little movement first. Then press REPLAY LAST RUN.');return}setEchoRun(run);setLiveRun([]);liveRef.current=[];setEchoPose(null);setMessage('ECHO PLAYING — guide it onto the marked floor plate.');setRestartToken(v=>v+1)},[])
 const start=()=>{setPuzzleSolved(false);setLiveRun([]);liveRef.current=[];setEchoRun([]);setEchoPose(null);setMessage('The floor plate is faintly lit. Record yourself standing on it, then replay your Echo.');setScreen('playing');setTimeout(()=>document.querySelector('canvas')?.requestPointerLock(),100)}
 const pause=useCallback(()=>{setScreen('paused');document.exitPointerLock?.()},[]),resume=()=>{setScreen('playing');setTimeout(()=>document.querySelector('canvas')?.requestPointerLock(),100)}
 const openSettings=(from:'menu'|'paused')=>{setSettingsFrom(from);setWaitingFor(null);setScreen('settings');document.exitPointerLock?.()}
 const updateBinding=(action:Action,code:string)=>setBindings(old=>{const next={...old},other=Object.entries(next).find(([a,v])=>v===code&&a!==action)?.[0] as Action|undefined;if(other)next[other]=old[action];next[action]=code;localStorage.setItem('echo-controls',JSON.stringify(next));return next})
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(waitingFor){e.preventDefault();if(e.code==='Escape'){setWaitingFor(null);return}updateBinding(waitingFor,e.code);setWaitingFor(null);return}if(e.code===bindings.pause){if(screen==='playing'){e.preventDefault();pause()}else if(screen==='paused'){e.preventDefault();resume()}}if(screen==='playing'&&e.code===bindings.replay){e.preventDefault();replay()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[bindings,screen,waitingFor,pause,replay])
 const settingsPanel=<section className="modal-panel settings-panel"><div className="panel-kicker">GAME OPTIONS</div><h2>SETTINGS</h2><p className="panel-subtitle">Select a control, then press the key you want to assign.</p><div className="binding-list">{ACTIONS.map(a=><div className="binding-row" key={a}><span>{LABEL[a]}</span><button className={waitingFor===a?'binding-key listening':''} onClick={()=>setWaitingFor(a)}>{waitingFor===a?'PRESS A KEY':keyName(bindings[a])}</button></div>)}</div><div className="panel-actions"><button className="subtle-button" onClick={()=>{setBindings(DEFAULT);localStorage.setItem('echo-controls',JSON.stringify(DEFAULT));setWaitingFor(null)}}>RESET DEFAULTS</button><button className="primary-button" onClick={()=>setScreen(settingsFrom)}>BACK</button></div></section>
 return <main className="game-shell"><Canvas shadows camera={{fov:76,near:.1,far:80}} dpr={[1,1.6]} onPointerDown={()=>{if(screen==='playing'&&document.pointerLockElement!==document.querySelector('canvas'))document.querySelector('canvas')?.requestPointerLock()}}><World solved={puzzleSolved}/><HospitalModels/><EchoCharacter pose={echoPose}/><Player active={screen==='playing'} doorOpen={puzzleSolved} bindings={bindings} echoRun={echoRun} setLiveRun={setLiveRun} setEchoPose={setEchoPose} restartToken={restartToken} setMapPosition={setMapPosition} onInteract={replay} onPuzzleSolved={()=>{setPuzzleSolved(true);setMessage('The pressure plate is held. The sealed door has opened. Move through it.')}} onVoiceZone={()=>{setMessage('A voice drifts from somewhere behind you…');if('speechSynthesis' in window){window.speechSynthesis.cancel();const lines=['Can you hear me?','They said we should keep talking to you.','I am right here.'];let delay=0;lines.forEach((line)=>{setTimeout(()=>{const u=new SpeechSynthesisUtterance(line);u.rate=.76;u.pitch=.82;u.volume=.42;window.speechSynthesis.speak(u)},delay);delay+=2600})}}}/></Canvas>
 {screen==='menu'&&<section className="title-screen menu-screen"><div className="title-kicker">A FIRST-PERSON PUZZLE MYSTERY</div><h1>ECHOES <span>OF</span> US</h1><div className="tagline">TOGETHER AGAIN</div><p className="intro-copy">Some moments refuse to disappear.</p><div className="menu-actions"><button className="primary-button" onClick={start}>PLAY <span>↗</span></button><button className="secondary-button" onClick={()=>openSettings('menu')}>SETTINGS</button></div><div className="title-foot">A story told in the spaces between memories</div></section>}
 {screen==='playing'&&<><div className="crosshair"><i/></div><MapPanel position={mapPosition}/><div className="hud-top"><span>CHAPTER 01</span><span>THE WARD</span></div><div className="echo-status"><span className={echoRun.length?'status-light active':'status-light'}/>{echoRun.length?'ECHO PRESENT':'RECORDING'}</div><div className="hud-bottom"><div className="objective"><span className="objective-dot"/>{message}</div><div className="controls-strip">{keyName(bindings.forward)}{keyName(bindings.left)}{keyName(bindings.back)}{keyName(bindings.right)} MOVE · {keyName(bindings.jump)} JUMP · {keyName(bindings.interact)} INTERACT · {keyName(bindings.replay)} REPLAY · {keyName(bindings.pause)} PAUSE</div></div><div className="game-actions"><button className="replay-button" onClick={replay}>↻ &nbsp; REPLAY LAST RUN</button><button className="pause-button" onClick={pause}>Ⅱ</button></div></>}
 {screen==='paused'&&<section className="overlay-screen"><div className="modal-panel"><div className="panel-kicker">CHAPTER 01 · THE ROOM</div><h2>PAUSED</h2><p className="panel-subtitle">Your current recording is preserved.</p><div className="stack-actions"><button className="primary-button" onClick={resume}>RESUME</button><button className="secondary-button" onClick={()=>openSettings('paused')}>SETTINGS</button><button className="secondary-button" onClick={()=>{replay();resume()}}>REPLAY LAST RUN</button><button className="text-button" onClick={()=>{document.exitPointerLock?.();setScreen('menu')}}>MAIN MENU</button></div></div></section>}
 {screen==='settings'&&<section className="overlay-screen">{settingsPanel}</section>}
 </main>
}
