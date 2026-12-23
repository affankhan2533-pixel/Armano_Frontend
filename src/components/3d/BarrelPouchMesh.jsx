'use client';

import { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getMicroRoughnessMap, getSaffianoTexture } from './proceduralTextures';

/**
 * Genuine Volumetric 3D Mesh for AR-005 (Cylinder Barrel Pouch + Companion Pouch)
 * Faithfully models:
 * - Soft rounded-triangular / tubular barrel cylinder body
 * - Circular-rounded endcaps with continuous perimeter piping rings
 * - Full-length top zipper track with polished gold slider & heart-ring charm pull
 * - Matching companion travel pouch floating independently
 */
export function BarrelPouchMesh({
  bodyColor = '#DF9FA9',
  trimColor = '#C7838F',
  hasCompanion = true,
  prefersReducedMotion = false,
}) {
  const mainRef = useRef(null);
  const companionRef = useRef(null);
  const elapsedRef = useRef(0);

  const saffianoTexture = useMemo(() => getSaffianoTexture(), []);
  const roughnessMap = useMemo(() => getMicroRoughnessMap(), []);

  const [geos, setGeos] = useState(null);

  useEffect(() => {
    let active = true;
    // Tubular barrel body oriented horizontally along X
    const length = 2.05;
    const radius = 0.62;
    const barrelGeo = new THREE.CylinderGeometry(radius, radius, length, 48, 12, false);
    barrelGeo.rotateZ(Math.PI / 2);
    // Subtle organic flat standing base compression
    const pos = barrelGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y < -radius * 0.68) {
        pos.setY(i, -radius * 0.68 + (y + radius * 0.68) * 0.25);
        pos.setZ(i, z * 1.06);
      }
    }
    barrelGeo.computeVertexNormals();

    // Endcap piping rings (with identical bottom compression so piping sits 100% flush)
    const pipingRingGeo = new THREE.TorusGeometry(radius * 0.99, 0.024, 12, 48);
    pipingRingGeo.rotateY(Math.PI / 2);
    const pPos = pipingRingGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const y = pPos.getY(i);
      const z = pPos.getZ(i);
      if (y < -radius * 0.68) {
        pPos.setY(i, -radius * 0.68 + (y + radius * 0.68) * 0.25);
        pPos.setZ(i, z * 1.06);
      }
    }
    pipingRingGeo.computeVertexNormals();

    // Companion pouch (compact curved rectangular pouch from AR-005.png)
    const compShape = new THREE.Shape();
    const w = 1.25;
    const h = 0.78;
    const r = 0.12;
    compShape.moveTo(-w / 2 + r, -h / 2);
    compShape.lineTo(w / 2 - r, -h / 2);
    compShape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    compShape.lineTo(w / 2 * 0.94, h / 2 - r);
    compShape.quadraticCurveTo(w / 2 * 0.94, h / 2, w / 2 * 0.94 - r, h / 2);
    compShape.lineTo(-w / 2 * 0.94 + r, h / 2);
    compShape.quadraticCurveTo(-w / 2 * 0.94, h / 2, -w / 2 * 0.94, h / 2 - r);
    compShape.lineTo(-w / 2, -h / 2 + r);
    compShape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

    const compGeo = new THREE.ExtrudeGeometry(compShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.06,
      bevelThickness: 0.06,
    });
    compGeo.center();
    compGeo.computeVertexNormals();

    const created = {
      barrelGeo,
      pipingRingGeo,
      compGeo,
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
      mainRef.current.position.y = 0.04 + Math.sin(t * 0.68) * 0.03;
      mainRef.current.rotation.z = Math.sin(t * 0.34) * 0.012;
      mainRef.current.rotation.y = 0.42 + Math.sin(t * 0.28) * 0.03;
    }
    if (companionRef.current) {
      companionRef.current.position.y = -0.34 + Math.sin(t * 0.82 + 1.2) * 0.035;
      companionRef.current.rotation.z = 0.10 + Math.cos(t * 0.40) * 0.018;
      companionRef.current.rotation.y = -0.32 + Math.sin(t * 0.28) * 0.03;
    }
  });

  if (!geos) return null;

  return (
    <group position={[0, 0.02, 0]} dispose={null}>
      {/* Main Cylinder Barrel Pouch */}
      <group ref={mainRef} position={[hasCompanion ? -0.38 : 0, 0.04, 0.1]} rotation={[0.14, 0.42, 0]} scale={0.92}>
        <mesh geometry={geos.barrelGeo} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={bodyColor}
            roughness={0.72}
            roughnessMap={roughnessMap}
            metalness={0.01}
            clearcoat={0.02}
            sheen={0.55}
            sheenColor="#FFF0F3"
            bumpMap={saffianoTexture}
            bumpScale={0.016}
          />
        </mesh>

        {/* Left & Right Circular Endcap Piping (Flush) */}
        {[-1.02, 1.02].map((xEnd, idx) => (
          <mesh key={idx} geometry={geos.pipingRingGeo} position={[xEnd, 0, 0]} castShadow>
            <meshPhysicalMaterial color={trimColor} roughness={0.68} roughnessMap={roughnessMap} sheen={0.5} />
          </mesh>
        ))}

        {/* Top Zipper Tape & Gold Zipper Track */}
        <mesh position={[0, 0.625, 0]} castShadow>
          <boxGeometry args={[1.92, 0.032, 0.095]} />
          <meshPhysicalMaterial color={trimColor} roughness={0.62} />
        </mesh>
        <mesh position={[0, 0.642, 0]} castShadow>
          <boxGeometry args={[1.88, 0.018, 0.035]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.22} />
        </mesh>

        {/* Gold Slider + Charm Puller */}
        <group position={[-0.76, 0.65, 0.03]} rotation={[0.25, 0, -0.18]}>
          <mesh castShadow>
            <boxGeometry args={[0.068, 0.048, 0.048]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.20} />
          </mesh>
          <mesh position={[0, -0.11, 0.02]} castShadow>
            <boxGeometry args={[0.038, 0.16, 0.014]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.20} />
          </mesh>
        </group>
      </group>

      {/* Smaller Matching Companion Pouch (Secondary scale, cleanly separated) */}
      {hasCompanion && (
        <group ref={companionRef} position={[1.24, -0.32, 0.38]} rotation={[0.08, -0.32, 0.08]} scale={0.64}>
          <mesh geometry={geos.compGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              color={bodyColor}
              roughness={0.72}
              roughnessMap={roughnessMap}
              clearcoat={0.02}
              sheen={0.55}
              bumpMap={saffianoTexture}
              bumpScale={0.014}
            />
          </mesh>
          {/* Gold Top Zipper */}
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[1.12, 0.024, 0.04]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.22} />
          </mesh>
          <mesh position={[-0.44, 0.45, 0.04]} castShadow>
            <boxGeometry args={[0.055, 0.045, 0.04]} />
            <meshStandardMaterial color="#D4AF37" metalness={0.94} roughness={0.20} />
          </mesh>
        </group>
      )}
    </group>
  );
}
