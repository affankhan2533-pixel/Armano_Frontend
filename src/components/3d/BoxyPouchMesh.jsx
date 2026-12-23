'use client';

import { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLeatherGrainBump, getMicroRoughnessMap } from './proceduralTextures';

/**
 * Genuine Volumetric 3D Mesh for AR-001 (Classic Zip-Top Rectangular Cosmetic Pouch)
 * Faithfully models the crisp Ivory & Crimson boxy rectangular silhouettes in AR-001.png:
 * - Self-standing boxy rectangular geometry with folded corner gussets & pebbled grain
 * - Recessed zipper tape, metallic zipper teeth & polished gold slider + puller tab
 * - Smaller matching crimson companion boxy pouch
 */
export function BoxyPouchMesh({
  primaryColor = '#F2F1EE',
  companionColor = '#C81D4E',
  prefersReducedMotion = false,
}) {
  const mainRef = useRef(null);
  const compRef = useRef(null);
  const elapsedRef = useRef(0);
  const leatherBump = useMemo(() => getLeatherGrainBump(), []);
  const roughnessMap = useMemo(() => getMicroRoughnessMap(), []);

  const [geos, setGeos] = useState(null);

  useEffect(() => {
    let active = true;
    function buildBox(w, h, d, r) {
      const shape = new THREE.Shape();
      const hw = w / 2 - r;
      const hh = h / 2 - r;
      shape.absarc(-hw, -hh, r - 0.001, Math.PI, Math.PI * 1.5, false);
      shape.absarc(hw, -hh, r - 0.001, Math.PI * 1.5, Math.PI * 2, false);
      shape.absarc(hw, hh, r - 0.001, 0, Math.PI * 0.5, false);
      shape.absarc(-hw, hh, r - 0.001, Math.PI * 0.5, Math.PI, false);

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: d - r * 2,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: r,
        bevelThickness: r,
      });
      geo.center();
      geo.computeVertexNormals();
      return geo;
    }

    const created = {
      mainGeo: buildBox(2.05, 1.15, 0.92, 0.09),
      compGeo: buildBox(1.42, 0.84, 0.68, 0.07),
    };
    queueMicrotask(() => {
      if (active) setGeos(created);
    });
    return () => {
      active = false;
      Object.values(created).forEach((g) => g?.dispose?.());
    };
  }, []);

  useFrame((_, delta) => {
    if (prefersReducedMotion) return;
    elapsedRef.current += delta;
    const t = elapsedRef.current;
    if (mainRef.current) {
      mainRef.current.position.y = 0.04 + Math.sin(t * 0.65) * 0.025;
      mainRef.current.rotation.z = Math.sin(t * 0.32) * 0.01;
    }
    if (compRef.current) {
      compRef.current.position.y = -0.28 + Math.sin(t * 0.82 + 1.1) * 0.03;
      compRef.current.rotation.z = -0.04 + Math.cos(t * 0.4) * 0.015;
    }
  });

  if (!geos) return null;

  return (
    <group position={[0, 0.02, 0]} dispose={null}>
      {/* Main Ivory Boxy Rectangular Pouch */}
      <group ref={mainRef} position={[-0.38, 0.04, 0]} rotation={[0.26, -0.42, 0]} scale={0.9}>
        <mesh geometry={geos.mainGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={primaryColor}
            roughness={0.72}
            roughnessMap={roughnessMap}
            metalness={0.01}
            clearcoat={0.02}
            sheen={0.55}
            sheenColor="#FFFFFF"
            bumpMap={leatherBump}
            bumpScale={0.015}
          />
        </mesh>
        {/* Top Zipper Tape, Metallic Teeth & Gold Slider + Puller */}
        <mesh position={[0, 0.668, 0]} castShadow>
          <boxGeometry args={[1.90, 0.022, 0.11]} />
          <meshPhysicalMaterial color="#DFDDD7" roughness={0.82} roughnessMap={roughnessMap} />
        </mesh>
        <mesh position={[0, 0.684, 0]} castShadow>
          <boxGeometry args={[1.86, 0.022, 0.046]} />
          <meshStandardMaterial color="#C8A96A" metalness={0.88} roughness={0.26} />
        </mesh>
        <group position={[-0.80, 0.704, 0.02]}>
          <mesh castShadow>
            <boxGeometry args={[0.075, 0.048, 0.05]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[0, -0.09, 0.024]} rotation={[0.22, 0, 0]} castShadow>
            <boxGeometry args={[0.042, 0.14, 0.014]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
          </mesh>
        </group>
      </group>

      {/* Smaller Crimson Companion Boxy Pouch (Secondary scale, matching AR-001.png) */}
      <group ref={compRef} position={[1.02, -0.32, 0.42]} rotation={[0.24, 0.34, -0.04]} scale={0.68}>
        <mesh geometry={geos.compGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={companionColor}
            roughness={0.74}
            roughnessMap={roughnessMap}
            metalness={0.01}
            clearcoat={0.02}
            sheen={0.6}
            sheenColor="#FF9BB3"
            bumpMap={leatherBump}
            bumpScale={0.014}
          />
        </mesh>
        <mesh position={[0, 0.494, 0]} castShadow>
          <boxGeometry args={[1.26, 0.02, 0.095]} />
          <meshPhysicalMaterial color="#A81841" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.510, 0]} castShadow>
          <boxGeometry args={[1.22, 0.02, 0.044]} />
          <meshStandardMaterial color="#C8A96A" metalness={0.88} roughness={0.26} />
        </mesh>
        <mesh position={[-0.50, 0.528, 0.02]} castShadow>
          <boxGeometry args={[0.068, 0.048, 0.045]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}
