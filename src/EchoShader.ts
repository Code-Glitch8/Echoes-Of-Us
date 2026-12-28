import * as THREE from 'three'

export interface EchoUniforms {
  uTime: { value: number }
  uPulse: { value: number }
  uColor: { value: THREE.Color }
  uRimColor: { value: THREE.Color }
}

/**
 * Enhances a cloned MeshStandardMaterial (preserving skeletal skinning,
 * UVs, normal maps, and lighting) into a quiet, unsettling spectral Echo
 * material: semi-transparent blue-grey body, subtle internal glow,
 * view-dependent Fresnel silhouette rim, and faint vertical shimmer.
 */
export function createEchoMaterial(
  source: THREE.Material,
  sharedTime: { value: number },
): THREE.MeshStandardMaterial {
  const mat = (source.clone() as THREE.MeshStandardMaterial)
  mat.transparent = true
  mat.opacity = 0.42
  mat.depthWrite = false
  mat.side = THREE.DoubleSide

  if (mat.color) {
    mat.color.lerp(new THREE.Color('#86b9cc'), 0.62)
  }
  if (mat.emissive) {
    mat.emissive.set('#2c6d87')
    mat.emissiveIntensity = 0.58
  }
  mat.roughness = 0.36
  mat.metalness = 0.10

  const rimColor = new THREE.Color('#8ee2f5')
  mat.userData.echoUniforms = {
    uTime: sharedTime,
    uRimColor: { value: rimColor },
  }

  mat.customProgramCacheKey = () => 'echo-spectral-v1'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uEchoTime = sharedTime
    shader.uniforms.uEchoRim = { value: rimColor }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vEchoWorldPos;
         varying vec3 vEchoNormalView;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 echoWp = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           echoWp = instanceMatrix * echoWp;
         #endif
         vEchoWorldPos = (modelMatrix * echoWp).xyz;
         vEchoNormalView = normalize(transformedNormal);`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uEchoTime;
         uniform vec3 uEchoRim;
         varying vec3 vEchoWorldPos;
         varying vec3 vEchoNormalView;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec3 echoV = normalize(vViewPosition);
         vec3 echoN = normalize(normal);
         float echoFresnel = pow(1.0 - abs(dot(echoN, echoV)), 2.6);
         float echoScan = 0.5 + 0.5 * sin(vEchoWorldPos.y * 28.0 - uEchoTime * 3.8);
         float echoWave = 0.85 + 0.15 * sin(vEchoWorldPos.y * 4.5 + uEchoTime * 1.9);
         float echoShimmer = smoothstep(0.55, 1.0, echoScan) * 0.24;
         totalEmissiveRadiance += uEchoRim * (echoFresnel * 1.35 + echoShimmer * 0.45) * echoWave;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `float echoEdgeAlpha = clamp(0.28 + echoFresnel * 0.58 + echoShimmer * 0.12, 0.24, 0.86);
         gl_FragColor.a *= echoEdgeAlpha;
         #include <dithering_fragment>`,
      )
  }

  mat.needsUpdate = true
  return mat
}
