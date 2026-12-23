'use client';

import { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLeatherGrainBump, getMicroRoughnessMap, getWovenBumpTexture } from './proceduralTextures';

/**
 * Rounded Box BufferGeometry builder for authentic structured vanity silhouette
 */
function createRoundedBoxGeometry(width, height, depth, radius = 0.14, segments = 10, bevelThick = radius) {
  const shape = new THREE.Shape();
  const eps = 0.00001;
  const r = radius - eps;
  const hw = width / 2 - radius;
  const hh = height / 2 - radius;

  shape.absarc(-hw, -hh, r, Math.PI, Math.PI * 1.5, false);
  shape.absarc(hw, -hh, r, Math.PI * 1.5, Math.PI * 2, false);
  shape.absarc(hw, hh, r, 0, Math.PI * 0.5, false);
  shape.absarc(-hw, hh, r, Math.PI * 0.5, Math.PI, false);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevelThick * 2),
    bevelEnabled: true,
    bevelSegments: segments,
    steps: 1,
    bevelSize: r,
    bevelThickness: bevelThick,
    curveSegments: segments,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Genuine Volumetric 3D Mesh for AR-002 (Two-Tone Contrast Base Vanity Pouch + Companion Flat Pouch)
 * Faithfully models:
 * - Woven textured upper vanity case with hinged lid seam
 * - Smooth contrasting camel base gusset
 * - Arched top carry handle with stitched anchor tabs
 * - Wrap-around champagne gold zipper track + dual pull tabs
 * - Authentic matching smaller flat companion pouch floating independently
 */
export function TwoToneVanityMesh({
  upperColor = '#E0D1BC',
  baseColor = '#AC8970',
  hasCompanion = true,
  prefersReducedMotion = false,
}) {
  const mainRef = useRef(null);
  const companionRef = useRef(null);
  const elapsedRef = useRef(0);

  const wovenTexture = useMemo(() => getWovenBumpTexture(), []);
  const leatherBump = useMemo(() => getLeatherGrainBump(), []);
  const roughnessMap = useMemo(() => getMicroRoughnessMap(), []);

  const [geos, setGeos] = useState(null);

  useEffect(() => {
    let active = true;
    // Main vanity upper woven section
    const upperGeo = createRoundedBoxGeometry(2.05, 0.96, 1.18, 0.15, 10);
    // Contrasting smooth lower base section
    const baseGeo = createRoundedBoxGeometry(2.08, 0.44, 1.21, 0.14, 10);
    // Sleek wrap-around zipper track extruded vertically then rotated onto XZ plane
    const zipShape = new THREE.Shape();
    const zw = 2.095 / 2 - 0.145;
    const zd = 1.225 / 2 - 0.145;
    const zr = 0.145 - 0.00001;
    zipShape.absarc(-zw, -zd, zr, Math.PI, Math.PI * 1.5, false);
    zipShape.absarc(zw, -zd, zr, Math.PI * 1.5, Math.PI * 2, false);
    zipShape.absarc(zw, zd, zr, 0, Math.PI * 0.5, false);
    zipShape.absarc(-zw, zd, zr, Math.PI * 0.5, Math.PI, false);
    const zipperBandGeo = new THREE.ExtrudeGeometry(zipShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.006,
      bevelThickness: 0.006,
      curveSegments: 8,
    });
    zipperBandGeo.rotateX(Math.PI / 2);
    zipperBandGeo.center();
    zipperBandGeo.computeVertexNormals();

    // Top carry handle curve
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.0, 0),
      new THREE.Vector3(-0.34, 0.24, 0),
      new THREE.Vector3(0, 0.30, 0),
      new THREE.Vector3(0.34, 0.24, 0),
      new THREE.Vector3(0.46, 0.0, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 28, 0.048, 10, false);

    // Companion flat pouch (smaller matching accessory visible in AR-002.png)
    const compBodyGeo = createRoundedBoxGeometry(1.18, 0.72, 0.22, 0.08, 3);
    const compTrimGeo = createRoundedBoxGeometry(1.20, 0.14, 0.235, 0.07, 3);

    const created = {
      upperGeo,
      baseGeo,
      zipperBandGeo,
      handleGeo,
      compBodyGeo,
      compTrimGeo,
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
      mainRef.current.position.y = Math.sin(t * 0.7) * 0.03;
      mainRef.current.rotation.z = Math.sin(t * 0.35) * 0.012;
      mainRef.current.rotation.y = -0.38 + Math.sin(t * 0.25) * 0.03;
    }
    if (companionRef.current) {
      companionRef.current.position.y = -0.38 + Math.sin(t * 0.85 + 1.4) * 0.04;
      companionRef.current.rotation.z = -0.14 + Math.cos(t * 0.45) * 0.02;
      companionRef.current.rotation.y = 0.36 + Math.sin(t * 0.3) * 0.03;
    }
  });

  if (!geos) return null;

  return (
    <group position={[0, 0.02, 0]} dispose={null}>
      {/* Main Two-Tone Vanity Case */}
      <group ref={mainRef} position={[hasCompanion ? -0.40 : 0, 0.04, 0]} rotation={[0.14, -0.36, 0]} scale={0.92}>
        {/* Woven Upper Body */}
        <mesh geometry={geos.upperGeo} position={[0, 0.22, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={upperColor}
            roughness={0.78}
            roughnessMap={roughnessMap}
            metalness={0.01}
            sheen={0.65}
            sheenColor="#FFFFFF"
            bumpMap={wovenTexture}
            bumpScale={0.020}
          />
        </mesh>

        {/* Smooth Contrast Pebbled Leatherette Base */}
        <mesh geometry={geos.baseGeo} position={[0, -0.42, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={baseColor}
            roughness={0.64}
            roughnessMap={roughnessMap}
            metalness={0.01}
            clearcoat={0.02}
            sheen={0.4}
            bumpMap={leatherBump}
            bumpScale={0.012}
          />
        </mesh>

        {/* Wrap-Around Champagne Gold Zipper Track */}
        <mesh geometry={geos.zipperBandGeo} position={[0, 0.15, 0]} castShadow>
          <meshStandardMaterial color="#C8A24A" metalness={0.78} roughness={0.32} />
        </mesh>

        {/* Dual Gold Sliders + Leather Pull Tabs on Front */}
        {[-0.08, 0.08].map((xPos, i) => (
          <group key={i} position={[xPos, 0.15, 0.62]}>
            <mesh castShadow>
              <boxGeometry args={[0.062, 0.05, 0.042]} />
              <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, -0.14, 0.012]} rotation={[0.08 * (i === 0 ? -1 : 1), 0, 0]} castShadow>
              <boxGeometry args={[0.052, 0.21, 0.016]} />
              <meshPhysicalMaterial color={upperColor} roughness={0.62} bumpMap={wovenTexture} bumpScale={0.01} />
            </mesh>
          </group>
        ))}

        {/* Top Carry Handle + Stitched Anchor Tabs */}
        <group position={[0, 0.69, 0]}>
          <mesh geometry={geos.handleGeo} castShadow>
            <meshPhysicalMaterial
              color={upperColor}
              roughness={0.64}
              bumpMap={wovenTexture}
              bumpScale={0.015}
            />
          </mesh>
          {[-0.46, 0.46].map((xTab, i) => (
            <mesh key={i} position={[xTab, -0.01, 0]} castShadow>
              <boxGeometry args={[0.16, 0.04, 0.16]} />
              <meshPhysicalMaterial color={upperColor} roughness={0.64} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Smaller Matching Flat Companion Pouch (Secondary scale, cleanly separated) */}
      {hasCompanion && (
        <group ref={companionRef} position={[1.22, -0.34, 0.42]} rotation={[-0.14, 0.34, -0.10]} scale={0.66}>
          <mesh geometry={geos.compBodyGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={upperColor}
              roughness={0.78}
              roughnessMap={roughnessMap}
              bumpMap={wovenTexture}
              bumpScale={0.018}
            />
          </mesh>
          <mesh geometry={geos.compTrimGeo} position={[0, 0.29, 0]} castShadow>
            <meshPhysicalMaterial color={baseColor} roughness={0.64} roughnessMap={roughnessMap} bumpMap={leatherBump} bumpScale={0.01} />
          </mesh>
          {/* Gold Top Zipper & Puller */}
          <mesh position={[0, 0.365, 0]} castShadow>
            <boxGeometry args={[1.14, 0.025, 0.04]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.22} />
          </mesh>
          <mesh position={[0.48, 0.365, 0.035]} castShadow>
            <boxGeometry args={[0.055, 0.045, 0.04]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.20} />
          </mesh>
        </group>
      )}
    </group>
  );
}
