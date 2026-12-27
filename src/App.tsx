import { useCallback, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import * as THREE from 'three'

type Pose = { t: number; x: number; y: number; z: number; yaw: number; pitch: number }
type Run = Pose[]
const LEDGE = { x: 0, z: -4.5, w: 4.4, d: 3.2, top: 2.25 }

function World() {
  return <>
    <color attach="background" args={['#080d13']} />
    <fog attach="fog" args={['#111c27', 13, 34]} />
    <ambientLight intensity={0.5} color="#c5d7e5" />
    <hemisphereLight args={['#dcecff', '#202a34', 0.55]} />
    <directionalLight position={[-4, 9, 4]} intensity={1.2} castShadow shadow-mapSize={[2048, 2048]} />
    <pointLight position={[0, 5.7, -4]} intensity={13} distance={13} color="#c5e1f5" />
    <pointLight position={[0, 3, 5]} intensity={4} distance={9} color="#8eb5d0" />
    <Stars radius={75} depth={40} count={500} factor={2} fade speed={0.12} />
    <mesh position={[0, -0.18, 0]} receiveShadow><boxGeometry args={[13, .36, 15]} /><meshStandardMaterial color="#35414b" roughness={.82} /></mesh>
    <mesh position={[0, 3.25, -7.35]}><boxGeometry args={[13, 6.5, .3]} /><meshStandardMaterial color="#c6cdd1" roughness={.92} /></mesh>
    <mesh position={[-6.35, 3.25, 0]}><boxGeometry args={[.3, 6.5, 15]} /><meshStandardMaterial color="#aeb9c2" roughness={.9} /></mesh>
    <mesh position={[6.35, 3.25, 0]}><boxGeometry args={[.3, 6.5, 15]} /><meshStandardMaterial color="#aeb9c2" roughness={.9} /></mesh>
    <mesh position={[0, 6.55, 0]}><boxGeometry args={[13, .2, 15]} /><meshStandardMaterial color="#e0e4e6" roughness={.9} /></mesh>
    <mesh position={[0, LEDGE.top-.18, LEDGE.z]} castShadow receiveShadow><boxGeometry args={[LEDGE.w, .36, LEDGE.d]} /><meshStandardMaterial color="#687783" roughness={.65} metalness={.16} /></mesh>
    <mesh position={[0, LEDGE.top+.015, LEDGE.z]}><boxGeometry args={[LEDGE.w-.12, .035, LEDGE.d-.12]} /><meshStandardMaterial color="#a9b7c0" roughness={.6} /></mesh>
    <mesh position={[0, 6.27, -1]}><boxGeometry args={[4.2, .035, .35]} /><meshStandardMaterial color="#f3f5f3" emissive="#d7e8f5" emissiveIntensity={2} /></mesh>
    {/* An indistinct bed-like shape: a clue, not an explanation. */}
    <mesh position={[0, .55, 5.1]} castShadow><boxGeometry args={[2.8,.25,1.35]} /><meshStandardMaterial color="#d9dfe2" roughness={.9} /></mesh>
    <mesh position={[0,.74,5.1]}><boxGeometry args={[2.65,.12,1.2]} /><meshStandardMaterial color="#eef0ed" roughness={.95} /></mesh>
    <mesh position={[0,.86,5.68]}><boxGeometry args={[2.8,.55,.12]} /><meshStandardMaterial color="#87949e" metalness={.3} /></mesh>
    {[-1.15,1.15].map(x=><mesh key={x} position={[x,.25,5.1]}><cylinderGeometry args={[.05,.05,.5,12]} /><meshStandardMaterial color="#66737d" metalness={.7} /></mesh>)}
  </>
}

function Echo({ pose }: { pose: Pose | null }) {
  if (!pose) return null
  return <group position={[pose.x, pose.y-1.65, pose.z]} rotation={[0,pose.yaw,0]}>
    <mesh position={[0,.88,0]} castShadow><capsuleGeometry args={[.29,.82,5,12]} /><meshStandardMaterial color="#9bdcff" emissive="#4da8d8" emissiveIntensity={1.15} transparent opacity={.34} depthWrite={false} roughness={.2} /></mesh>
    <mesh position={[0,1.58,0]}><sphereGeometry args={[.23,20,16]} /><meshStandardMaterial color="#d9f4ff" emissive="#70cafa" emissiveIntensity={1.5} transparent opacity={.46} depthWrite={false} /></mesh>
    <pointLight position={[0,1.1,0]} color="#69caff" intensity={.8} distance={2.5} />
  </group>
}

function Console({ onRestart }: { onRestart: () => void }) {
  const [near,setNear]=useState(false)
  const fired=useRef(false)
  useFrame(({camera})=>{ const n=camera.position.distanceTo(new THREE.Vector3(0,.7,6.25))<2.15; if(n!==near)setNear(n) })
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{ if(e.code==='KeyE' && near && !fired.current){fired.current=true;onRestart();setTimeout(()=>{fired.current=false},500)} }
    window.addEventListener('keydown',key); return ()=>window.removeEventListener('keydown',key)
  },[near,onRestart])
  return <group position={[0,0,6.55]}>
    <mesh position={[0,.68,0]} castShadow><boxGeometry args={[.72,1.3,.28]} /><meshStandardMaterial color="#293640" metalness={.65} roughness={.35} /></mesh>
    <mesh position={[0,1.13,-.16]}><boxGeometry args={[.42,.22,.035]} /><meshStandardMaterial color="#9ac9e2" emissive="#4b91bc" emissiveIntensity={2} /></mesh>
    <mesh position={[0,.7,-.18]}><cylinderGeometry args={[.15,.15,.08,32]} /><meshStandardMaterial color="#d5e6ef" emissive="#7db9d9" emissiveIntensity={1.8} /></mesh>
    {near&&<pointLight position={[0,1.1,-.5]} color="#8ed6ff" intensity={2.5} distance={3}/>}
  </group>
}

function Player({ active, setLiveRun, echoRun, setEchoPose, restartToken, setMapPosition }: {
  active:boolean; setLiveRun:(r:Run)=>void; echoRun:Run; setEchoPose:(p:Pose|null)=>void; restartToken:number; setMapPosition:(p:{x:number;z:number})=>void
}) {
  const {camera}=useThree()
  const keys=useRef<Record<string,boolean>>({})
  const yaw=useRef(0), pitch=useRef(0), vy=useRef(0), elapsed=useRef(0), runStart=useRef(0), sample=useRef(0)
  const runRef=useRef<Run>([])
  const echoRef=useRef(echoRun)
  const echoTime=useRef(0)
  const echoPoseRef=useRef<Pose|null>(null)
  const wasGrounded=useRef(true)
  const velocity=useRef(new THREE.Vector3())
  useEffect(()=>{camera.position.set(0,1.65,1.9)},[camera])
  useEffect(()=>{runRef.current=liveRun},[liveRun])
  useEffect(()=>{echoRef.current=echoRun;echoTime.current=0;echoPoseRef.current=null;runStart.current=elapsed.current},[echoRun,restartToken])
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{keys.current[e.code]=true;if(e.code==='Space')e.preventDefault()}
    const up=(e:KeyboardEvent)=>{keys.current[e.code]=false}
    const look=(e:MouseEvent)=>{if(document.pointerLockElement===document.querySelector('canvas')){yaw.current-=e.movementX*.0022;pitch.current=THREE.MathUtils.clamp(pitch.current-e.movementY*.002,-1.3,1.3)}}
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('mousemove',look)
    return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('mousemove',look)}
  },[])
  useFrame((_,delta)=>{
    if(!active)return
    const dt=Math.min(delta,.04)
    const f=Number(keys.current.KeyW||keys.current.ArrowUp)-Number(keys.current.KeyS||keys.current.ArrowDown)
    const s=Number(keys.current.KeyD||keys.current.ArrowRight)-Number(keys.current.KeyA||keys.current.ArrowLeft)
    const input=new THREE.Vector3(s,0,-f)
    if(input.lengthSq()>1)input.normalize()
    input.applyAxisAngle(new THREE.Vector3(0,1,0),yaw.current)
    const speed=keys.current.ShiftLeft?5.2:3.45
    const desired=input.multiplyScalar(speed)
    const accel=desired.lengthSq()>0?15:19
    const blend=1-Math.exp(-accel*dt)
    velocity.current.x=THREE.MathUtils.lerp(velocity.current.x,desired.x,blend)
    velocity.current.z=THREE.MathUtils.lerp(velocity.current.z,desired.z,blend)
    camera.position.x=THREE.MathUtils.clamp(camera.position.x+velocity.current.x*dt,-6,6)
    camera.position.z=THREE.MathUtils.clamp(camera.position.z+velocity.current.z*dt,-7,7)
    if(keys.current.Space&&wasGrounded.current){vy.current=6.1;wasGrounded.current=false;keys.current.Space=false}
    vy.current-=16*dt
    camera.position.y+=vy.current*dt
    let floor=1.65
    const ep=echoPoseRef.current
    if(ep&&Math.hypot(camera.position.x-ep.x,camera.position.z-ep.z)<.48&&camera.position.y<=ep.y+.24&&camera.position.y>=ep.y-.65&&vy.current<=0)floor=Math.max(floor,ep.y+.24)
    if(camera.position.x>LEDGE.x-LEDGE.w/2-.15&&camera.position.x<LEDGE.x+LEDGE.w/2+.15&&camera.position.z>LEDGE.z-LEDGE.d/2-.15&&camera.position.z<LEDGE.z+LEDGE.d/2+.15)floor=Math.max(floor,LEDGE.top+1.65)
    if(camera.position.y<=floor){camera.position.y=floor;vy.current=0;wasGrounded.current=true}else wasGrounded.current=false
    camera.rotation.order='YXZ';camera.rotation.set(pitch.current,yaw.current,0)
    elapsed.current+=dt;sample.current+=dt
    if(sample.current>=.05){sample.current=0;setMapPosition({x:camera.position.x,z:camera.position.z});const p:Pose={t:elapsed.current-runStart.current,x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw.current,pitch:pitch.current};runRef.current=[...runRef.current,p];setLiveRun(runRef.current)}
    if(echoRef.current.length>1){
      const duration=echoRef.current[echoRef.current.length-1].t
      echoTime.current=Math.min(echoTime.current+dt,duration)
      const arr=echoRef.current;let i=0
      while(i<arr.length-2&&arr[i+1].t<echoTime.current)i++
      const a=arr[i],b=arr[Math.min(i+1,arr.length-1)],mix=b.t===a.t?0:(echoTime.current-a.t)/(b.t-a.t)
      const p:Pose={t:echoTime.current,x:THREE.MathUtils.lerp(a.x,b.x,mix),y:THREE.MathUtils.lerp(a.y,b.y,mix),z:THREE.MathUtils.lerp(a.z,b.z,mix),yaw:THREE.MathUtils.lerp(a.yaw,b.yaw,mix),pitch:0}
      echoPoseRef.current=p;setEchoPose(p)
    }else{echoPoseRef.current=null;setEchoPose(null)}
  })
  return null
}

export default function App(){
  const [active,setActive]=useState(false)
  const [liveRun,setLiveRun]=useState<Run>([])
  const [echoRun,setEchoRun]=useState<Run>([])
  const [echoPose,setEchoPose]=useState<Pose|null>(null)
  const [mapPosition,setMapPosition]=useState({x:0,z:1.9})
  const [message,setMessage]=useState('The room is quiet. Something here remembers you.')
  const [help,setHelp]=useState(false)
  const [restartToken,setRestartToken]=useState(0)
  const liveRef=useRef(liveRun);liveRef.current=liveRun
  const restart=useCallback(()=>{
    const run=liveRef.current
    if(run.length<12){setMessage('Walk around for a few seconds first. Then activate the console or press R.');return}
    setEchoRun(run);setLiveRun([]);setMessage('An earlier version of you is here. Find a way up.');setRestartToken(v=>v+1)
  },[])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.code==='KeyR'&&active)restart()}
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[active,restart])
  const enter=()=>{document.querySelector('canvas')?.requestPointerLock();setActive(true);setMessage('Explore the room. Your movements are being remembered.')}
  return <main className="game-shell">
    <Canvas shadows camera={{fov:76,near:.1,far:80}} dpr={[1,1.6]} onPointerDown={() => { if(active && document.pointerLockElement!==document.querySelector('canvas')) document.querySelector('canvas')?.requestPointerLock() }}>
      <World/><Echo pose={echoPose}/><Console onRestart={restart}/>
      <Player active={active} setLiveRun={setLiveRun} echoRun={echoRun} setEchoPose={setEchoPose} restartToken={restartToken} setMapPosition={setMapPosition}/>
    </Canvas>
    {!active&&<section className="title-screen">
      <div className="title-kicker">A FIRST-PERSON PUZZLE MYSTERY</div>
      <h1>ECHOES <span>OF</span> US</h1><div className="tagline">TOGETHER AGAIN</div>
      <p className="intro-copy">Some moments refuse to disappear.</p>
      <button className="primary-button" onClick={enter}>ENTER THE ROOM <span>↗</span></button>
      <div className="title-foot">A story told in the spaces between memories</div>
    </section>}
    {active&&<>
      <div className="crosshair"><i/></div>
      <div className="mini-map" aria-label="Room map">
        <div className="map-label">ROOM MAP</div>
        <div className="map-room"><span className="map-ledge">RAISED LEDGE</span><span className="map-console">CONSOLE</span><span className="map-player" style={{left:`${((mapPosition.x+6)/12)*100}%`,top:`${((7-mapPosition.z)/14)*100}%`}}/></div>
      </div>
      <div className="hud-top"><span>CHAPTER 01</span><span>THE ROOM</span></div>
      <div className="echo-status"><span className={echoRun.length?'status-light active':'status-light'}/>{echoRun.length?'ECHO PRESENT':'NO ECHO'}</div>
      <div className="hud-bottom"><div className="objective"><span className="objective-dot"/>{message}</div><div className="controls-strip">WASD MOVE <b>·</b> MOUSE LOOK <b>·</b> SPACE JUMP <b>·</b> R REPLAY</div></div>
      <button className="help-button" onClick={()=>setHelp(v=>!v)}>?</button>
      {help&&<div className="help-panel"><b>HOW TO PLAY</b><p>Walk around to record your movements. Press R to replay the last run as an Echo.</p><p>Try recording a route beneath the raised ledge. Restart, then jump onto the Echo to gain height.</p><p>The glowing console can also restart your recording when you are nearby (E).</p><button onClick={()=>setHelp(false)}>CLOSE</button></div>}
    </>}
  </main>
}