import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Line, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

export type EchoPose = { t:number; x:number; y:number; z:number; yaw:number; pitch:number }

const steel = '#829397'
const brightSteel = '#c1cccd'
const darkSteel = '#42545a'
const porcelain = '#e6e9e4'
const blueFabric = '#d7e3e3'

function Pipe({ from, to, radius = 0.025, color = steel }: { from:[number,number,number]; to:[number,number,number]; radius?:number; color?:string }) {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const direction = new THREE.Vector3().subVectors(b,a)
  const position = new THREE.Vector3().addVectors(a,b).multiplyScalar(0.5)
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.clone().normalize())
  return <mesh position={position} quaternion={quaternion} castShadow>
    <cylinderGeometry args={[radius,radius,direction.length(),12]} />
    <meshStandardMaterial color={color} metalness={0.78} roughness={0.28} />
  </mesh>
}

function Caster({ position, scale = 1 }: { position:[number,number,number]; scale?:number }) {
  return <group position={position} scale={scale}>
    <mesh position={[0,.075,0]} rotation={[0,0,Math.PI/2]} castShadow>
      <cylinderGeometry args={[.075,.075,.045,20]} />
      <meshStandardMaterial color="#263238" roughness={0.78} />
    </mesh>
    <mesh position={[0,.12,0]}>
      <cylinderGeometry args={[.035,.035,.11,12]} />
      <meshStandardMaterial color={brightSteel} metalness={0.85} roughness={0.24} />
    </mesh>
    <mesh position={[0,.19,0]}>
      <sphereGeometry args={[.045,12,10]} />
      <meshStandardMaterial color={steel} metalness={0.72} roughness={0.3} />
    </mesh>
  </group>
}

function HospitalBed() {
  return <group position={[0,0,5.45]}>
    <RoundedBox args={[2.25,.16,.98]} radius={.055} smoothness={4} position={[0,.55,0]} castShadow>
      <meshStandardMaterial color="#aebabc" metalness={.58} roughness={.38} />
    </RoundedBox>
    <RoundedBox args={[2.13,.25,.88]} radius={.09} smoothness={5} position={[0,.76,-.035]} castShadow receiveShadow>
      <meshStandardMaterial color="#e8eae5" roughness={.96} />
    </RoundedBox>
    <RoundedBox args={[.78,.18,.34]} radius={.075} smoothness={5} position={[0,.97,.255]} castShadow>
      <meshStandardMaterial color="#f5f3ed" roughness={1} />
    </RoundedBox>
    <RoundedBox args={[1.3,.10,.36]} radius={.065} smoothness={4} position={[0,.925,-.27]} castShadow>
      <meshStandardMaterial color="#d5e0df" roughness={.98} />
    </RoundedBox>
    {[-.78,.78].map(x => <group key={x}>
      <Pipe from={[x,.31,-.43]} to={[x,.31,.43]} radius={.035} />
      <Pipe from={[x,.31,-.43]} to={[x,.31,.43]} radius={.035} />
      <Pipe from={[x,.31,-.43]} to={[x,.31,.43]} radius={.035} />
      <Pipe from={[x,.30,-.43]} to={[x,.30,.43]} radius={.035} />
      <Pipe from={[x,.30,-.43]} to={[x,.30,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
      <Pipe from={[x,.29,-.43]} to={[x,.29,.43]} radius={.035} />
    </group>)}
    {[[-.96,-.38],[.96,-.38],[-.96,.38],[.96,.38]].map(([x,z],i) => <group key={i}>
      <Pipe from={[x,.12,z]} to={[x,.52,z]} radius={.035} />
      <Caster position={[x,.0,z]} scale={.78} />
    </group>)}
    <Pipe from={[-.96,.48,-.47]} to={[.96,.48,-.47]} radius={.035} />
    <Pipe from={[-.96,.48,.47]} to={[.96,.48,.47]} radius={.035} />
    <Pipe from={[-.96,.48,-.47]} to={[-.96,.48,.47]} radius={.035} />
    <Pipe from={[.96,.48,-.47]} to={[.96,.48,.47]} radius={.035} />
    <RoundedBox args={[.08,.56,.95]} radius={.035} smoothness={3} position={[0,.91,-.53]} castShadow>
      <meshStandardMaterial color="#aebbbd" metalness={.42} roughness={.48} />
    </RoundedBox>
    <RoundedBox args={[.08,.42,.95]} radius={.035} smoothness={3} position={[0,.84,.53]} castShadow>
      <meshStandardMaterial color="#aebbbd" metalness={.42} roughness={.48} />
    </RoundedBox>
    {[-.72,.72].map(x => <group key={x}>
      <Pipe from={[x,.84,-.40]} to={[x,1.13,-.40]} radius={.025} />
      <Pipe from={[x,1.13,-.40]} to={[x,1.13,.40]} radius={.025} />
      <Pipe from={[x,.84,.40]} to={[x,1.13,.40]} radius={.025} />
    </group>)}
    <group position={[.78,.47,.18]} rotation={[0,0,-.25]}>
      <Pipe from={[0,0,0]} to={[.16,-.12,.09]} radius={.012} color={darkSteel} />
      <RoundedBox args={[.16,.07,.025]} radius={.018} position={[.19,-.13,.09]}>
        <meshStandardMaterial color="#313f43" roughness={.6} />
      </RoundedBox>
    </group>
  </group>
}

function PatientMonitor() {
  return <group position={[-2.05,0,5.15]}>
    <RoundedBox args={[.88,.78,.17]} radius={.075} smoothness={5} position={[0,1.56,0]} castShadow>
      <meshStandardMaterial color="#34464c" metalness={.5} roughness={.34} />
    </RoundedBox>
    <RoundedBox args={[.76,.58,.025]} radius={.035} smoothness={4} position={[0,1.58,.098]}>
      <meshStandardMaterial color="#07181d" emissive="#07181d" emissiveIntensity={.25} roughness={.18} />
    </RoundedBox>
    <mesh position={[0,1.58,.116]}>
      <planeGeometry args={[.68,.49]} />
      <meshBasicMaterial color="#071a1c" />
    </mesh>
    <Line points={[[-.31,1.55,.124],[-.22,1.55,.124],[-.17,1.63,.124],[-.12,1.45,.124],[-.06,1.71,.124],[.01,1.55,.124],[.12,1.55,.124],[.17,1.60,.124],[.23,1.55,.124],[.31,1.55,.124]]} color="#75e2c2" lineWidth={2} />
    <Line points={[[-.30,1.40,.124],[-.18,1.40,.124],[-.11,1.43,.124],[-.04,1.40,.124],[.04,1.40,.124],[.12,1.42,.124],[.22,1.40,.124],[.30,1.40,.124]]} color="#5c9dd0" lineWidth={1.4} />
    <mesh position={[.29,1.78,.118]}>
      <circleGeometry args={[.025,16]} />
      <meshBasicMaterial color="#f0bd6a" />
    </mesh>
    <RoundedBox args={[.12,.12,.035]} radius={.025} position={[.31,1.18,.03]}>
      <meshStandardMaterial color="#b6c6c7" metalness={.3} roughness={.45} />
    </RoundedBox>
    <mesh position={[-.27,1.18,.03]}>
      <cylinderGeometry args={[.045,.045,.045,20]} />
      <meshStandardMaterial color="#6cc3bc" emissive="#286b69" emissiveIntensity={.35} />
    </mesh>
    <Pipe from={[0,1.15,-.02]} to={[0,.55,-.02]} radius={.035} color={brightSteel} />
    <RoundedBox args={[.7,.44,.48]} radius={.045} smoothness={4} position={[0,.35,0]} castShadow>
      <meshStandardMaterial color="#aab6b7" metalness={.24} roughness={.55} />
    </RoundedBox>
    {[.18,-.05,-.28].map(y => <group key={y}>
      <RoundedBox args={[.62,.11,.025]} radius={.018} position={[0,.35+y,.25]}>
        <meshStandardMaterial color="#cbd4d3" roughness={.7} />
      </RoundedBox>
      <mesh position={[.18,.35+y,.273]}>
        <sphereGeometry args={[.025,12,10]} />
        <meshStandardMaterial color="#71878a" metalness={.5} />
      </mesh>
      <mesh position={[-.19,.35+y,.273]}>
        <sphereGeometry args={[.018,12,10]} />
        <meshStandardMaterial color="#6ba7a1" emissive="#3b8b82" emissiveIntensity={.6} />
      </mesh>
    </group>)}
    <Pipe from={[-.25,.14,0]} to={[-.25,.08,0]} radius={.025} />
    <Pipe from={[.25,.14,0]} to={[.25,.08,0]} radius={.025} />
    <Pipe from={[-.25,.08,0]} to={[.25,.08,0]} radius={.025} />
    {[-.25,.25].map(x => <Caster key={x} position={[x,.0,.02]} scale={.72} />)}
  </group>
}

function IVStand() {
  return <group position={[2.15,0,5.2]}>
    <Pipe from={[0,.22,0]} to={[0,3.1,0]} radius={.028} color={brightSteel} />
    <Pipe from={[-.30,2.98,0]} to={[.30,2.98,0]} radius={.022} color={brightSteel} />
    <Pipe from={[-.30,2.98,0]} to={[-.43,2.82,0]} radius={.018} color={brightSteel} />
    <Pipe from={[.30,2.98,0]} to={[.43,2.82,0]} radius={.018} color={brightSteel} />
    <Pipe from={[-.43,2.82,0]} to={[-.43,2.72,0]} radius={.018} color={brightSteel} />
    <Pipe from={[.43,2.82,0]} to={[.43,2.72,0]} radius={.018} color={brightSteel} />
    <RoundedBox args={[.36,.54,.12]} radius={.055} smoothness={4} position={[0,2.36,.06]}>
      <meshStandardMaterial color="#edf3ef" transparent opacity={.58} roughness={.32} metalness={.05} />
    </RoundedBox>
    <RoundedBox args={[.32,.21,.105]} radius={.035} smoothness={3} position={[0,2.22,.07]}>
      <meshStandardMaterial color="#91cbd0" transparent opacity={.62} roughness={.22} />
    </RoundedBox>
    <mesh position={[0,2.64,.06]}>
      <cylinderGeometry args={[.035,.035,.07,12]} />
      <meshStandardMaterial color="#e5eeeb" />
    </mesh>
    <mesh position={[0,2.09,.07]}>
      <cylinderGeometry args={[.06,.06,.035,16]} />
      <meshStandardMaterial color="#d1dfdc" />
    </mesh>
    <Line points={[[.12,2.12,.12],[.17,1.7,.12],[.16,1.18,.12],[.08,.85,.12],[.08,.48,.12]]} color="#94c8ca" lineWidth={2} />
    <mesh position={[.08,.44,.12]}>
      <sphereGeometry args={[.045,12,10]} />
      <meshStandardMaterial color="#b5d7d4" transparent opacity={.8} />
    </mesh>
    <mesh position={[0,.15,0]}>
      <cylinderGeometry args={[.19,.19,.08,20]} />
      <meshStandardMaterial color="#7c8d91" metalness={.62} roughness={.36} />
    </mesh>
    {[0,Math.PI/2,Math.PI,Math.PI*1.5].map((angle,i) => <group key={i} rotation={[0,angle,0]}>
      <Pipe from={[0,.15,0]} to={[.28,.12,0]} radius={.025} color={brightSteel} />
      <Caster position={[.28,.0,0]} scale={.58} />
    </group>)}
  </group>
}

function Curtain() {
  return <group position={[3.45,0,2.65]}>
    <Pipe from={[0,5.3,-1.85]} to={[0,5.3,1.85]} radius={.035} color={brightSteel} />
    {Array.from({length:15},(_,i) => {
      const z=-1.62+i*.232
      return <group key={i} position={[0,0,z]}>
        <RoundedBox args={[.045,4.72,.205]} radius={.018} smoothness={3} position={[0,2.7,0]}>
          <meshStandardMaterial color={i%2===0?'#b9ccca':'#d4dfda'} transparent opacity={.5} roughness={.92} side={THREE.DoubleSide} depthWrite={false} />
        </RoundedBox>
        <mesh position={[-.035,5.11,0]}>
          <torusGeometry args={[.065,.012,6,12]} />
          <meshStandardMaterial color={brightSteel} metalness={.7} roughness={.35} />
        </mesh>
      </group>
    })}
  </group>
}

function StorageCabinet() {
  return <group position={[-5.35,0,-3.6]}>
    <RoundedBox args={[1.35,2.35,.7]} radius={.045} smoothness={4} position={[0,1.2,0]} castShadow>
      <meshStandardMaterial color="#b7c2c0" roughness={.66} metalness={.12} />
    </RoundedBox>
    {[.48,1.05,1.62].map((y,i) => <group key={i}>
      <RoundedBox args={[1.19,.49,.035]} radius={.025} smoothness={3} position={[0,y,.365]}>
        <meshStandardMaterial color={i===2?'#c9d2ce':'#aab8b6'} roughness={.52} metalness={.12} />
      </RoundedBox>
      <RoundedBox args={[.22,.035,.045]} radius={.015} position={[0,y+.11,.405]}>
        <meshStandardMaterial color="#69797c" metalness={.72} roughness={.3} />
      </RoundedBox>
    </group>)}
    <RoundedBox args={[1.42,.07,.76]} radius={.025} position={[0,2.4,0]}>
      <meshStandardMaterial color="#d5ddda" roughness={.5} />
    </RoundedBox>
    {[-.45,.45].map(x => <group key={x}>
      <Pipe from={[x,.08,-.22]} to={[x,.08,.22]} radius={.025} />
      <Caster position={[x,.0,.2]} scale={.52} />
    </group>)}
    <mesh position={[.57,1.95,.37]}>
      <boxGeometry args={[.045,.08,.018]} />
      <meshStandardMaterial color="#5e7777" metalness={.6} />
    </mesh>
  </group>
}

function VisitorChair() {
  return <group position={[4.65,0,1.15]}>
    <RoundedBox args={[.92,.16,.78]} radius={.075} smoothness={4} position={[0,.66,0]} castShadow>
      <meshStandardMaterial color="#53676d" roughness={.82} />
    </RoundedBox>
    <RoundedBox args={[.9,.95,.15]} radius={.075} smoothness={4} position={[0,1.18,-.34]} castShadow>
      <meshStandardMaterial color="#60747a" roughness={.82} />
    </RoundedBox>
    <RoundedBox args={[.98,.10,.12]} radius={.04} position={[0,.98,.31]}>
      <meshStandardMaterial color="#9eacad" metalness={.52} roughness={.4} />
    </RoundedBox>
    {[-.38,.38].map(x => <group key={x}>
      <Pipe from={[x,.14,-.25]} to={[x,.64,-.25]} radius={.027} />
      <Pipe from={[x,.64,-.25]} to={[x,.64,.28]} radius={.027} />
      <Pipe from={[x,.14,.28]} to={[x,.64,.28]} radius={.027} />
      <Pipe from={[x,.14,-.25]} to={[x,.14,.28]} radius={.027} />
      <Pipe from={[x,.72,-.18]} to={[x,.72,.28]} radius={.03} color={brightSteel} />
    </group>)}
    <Pipe from={[-.38,.16,-.24]} to={[.38,.16,-.24]} radius={.025} />
    <Pipe from={[-.38,.16,.27]} to={[.38,.16,.27]} radius={.025} />
    <mesh position={[0,.575,.28]}>
      <boxGeometry args={[.56,.035,.025]} />
      <meshStandardMaterial color="#35474d" metalness={.25} />
    </mesh>
  </group>
}

export function HospitalModels() {
  return <>
    <HospitalBed />
    <PatientMonitor />
    <IVStand />
    <Curtain />
    <StorageCabinet />
    <VisitorChair />
  </>
}

function EchoLimb({ from, to, radius, opacity = .36 }: { from:[number,number,number]; to:[number,number,number]; radius:number; opacity?:number }) {
  const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to)
  const direction=new THREE.Vector3().subVectors(b,a)
  const position=new THREE.Vector3().addVectors(a,b).multiplyScalar(.5)
  const quaternion=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),direction.clone().normalize())
  return <mesh position={position} quaternion={quaternion} castShadow>
    <capsuleGeometry args={[radius,Math.max(.01,direction.length()-radius*2),8,14]} />
    <meshStandardMaterial color="#9bdcff" emissive="#4da8d8" emissiveIntensity={.9} transparent opacity={opacity} depthWrite={false} roughness={.25} />
  </mesh>
}

export function EchoCharacter({ pose }: { pose:EchoPose|null }) {
  const root=useRef<THREE.Group>(null)
  useFrame(({clock}) => {
    if(root.current) root.current.position.y=(pose?.y ?? 1.65)-1.65+Math.sin(clock.elapsedTime*2.2)*.025
  })
  if(!pose) return null
  const ghostMat={color:'#b9eaff',emissive:'#5bb9ea',emissiveIntensity:1.0,transparent:true,opacity:.34,depthWrite:false,roughness:.28}
  const limbMat={color:'#8ccff0',emissive:'#3c9bd1',emissiveIntensity:.9,transparent:true,opacity:.34,depthWrite:false,roughness:.3}
  return <group ref={root} position={[pose.x,pose.y-1.65,pose.z]} rotation={[0,pose.yaw,0]}>
    <mesh position={[0,.98,0]} castShadow>
      <capsuleGeometry args={[.235,.55,8,18]} />
      <meshStandardMaterial {...ghostMat} />
    </mesh>
    <mesh position={[0,1.25,0]} scale={[1.22,.72,.9]}>
      <sphereGeometry args={[.25,20,16]} />
      <meshStandardMaterial {...limbMat} />
    </mesh>
    <mesh position={[0,.57,0]}>
      <capsuleGeometry args={[.22,.19,6,14]} />
      <meshStandardMaterial {...limbMat} />
    </mesh>
    <mesh position={[0,1.68,0]} scale={[.86,1.12,.9]} castShadow>
      <sphereGeometry args={[.205,28,22]} />
      <meshStandardMaterial {...ghostMat} />
    </mesh>
    <mesh position={[0,1.48,0]}>
      <cylinderGeometry args={[.095,.11,.18,16]} />
      <meshStandardMaterial {...limbMat} />
    </mesh>
    <mesh position={[-.207,1.68,0]}>
      <sphereGeometry args={[.055,14,12]} />
      <meshStandardMaterial {...limbMat} />
    </mesh>
    <mesh position={[.207,1.68,0]}>
      <sphereGeometry args={[.055,14,12]} />
      <meshStandardMaterial {...limbMat} />
    </mesh>
    <mesh position={[0,1.69,-.18]}>
      <sphereGeometry args={[.024,12,10]} />
      <meshStandardMaterial color="#e8faff" emissive="#a8e5ff" emissiveIntensity={1.4} transparent opacity={.58} depthWrite={false} />
    </mesh>
    {[-1,1].map(side => <group key={side}>
      <EchoLimb from={[side*.22,1.27,0]} to={[side*.32,.94,.015]} radius={.095} />
      <EchoLimb from={[side*.32,.94,.015]} to={[side*.34,.67,-.045]} radius={.075} opacity={.32} />
      <mesh position={[side*.34,.62,-.05]}>
        <sphereGeometry args={[.09,14,12]} />
        <meshStandardMaterial {...limbMat} />
      </mesh>
      <EchoLimb from={[side*.12,.57,0]} to={[side*.14,.30,.015]} radius={.105} />
      <EchoLimb from={[side*.14,.30,.015]} to={[side*.15,.075,-.015]} radius={.082} opacity={.32} />
      <RoundedBox args={[.18,.10,.34]} radius={.055} smoothness={4} position={[side*.15,.065,-.09]}>
        <meshStandardMaterial color="#89c9e9" emissive="#3d9bce" emissiveIntensity={.75} transparent opacity={.34} depthWrite={false} />
      </RoundedBox>
    </group>)}
    <mesh position={[0,.89,.205]} rotation={[Math.PI/2,0,0]}>
      <torusGeometry args={[.21,.045,8,28,Math.PI]} />
      <meshStandardMaterial color="#8bd7fa" emissive="#4da8d8" emissiveIntensity={1.1} transparent opacity={.28} depthWrite={false} />
    </mesh>
    <mesh position={[0,.035,0]} rotation={[-Math.PI/2,0,0]}>
      <ringGeometry args={[.28,.34,40]} />
      <meshBasicMaterial color="#6dc8f0" transparent opacity={.26} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
    <pointLight position={[0,1.05,0]} color="#69caff" intensity={.9} distance={3} />
  </group>
}
