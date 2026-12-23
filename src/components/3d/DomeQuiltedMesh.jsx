'use client';

import { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getMicroRoughnessMap, getVelvetTexture } from './proceduralTextures';

/**
 * Genuine Volumetric 3D Mesh for AR-004 (Rounded Corner Dome Cosmetic Case — Crimson Velvet)
 * Faithfully models:
 * - Arched semi-circular dome silhouette with tapered flat standing base
 * - Diamond-quilted padded front & back panels
 * - Structural perimeter piping & continuous curved metallic zipper arc
 */
export function DomeQuiltedMesh({
  bodyColor = '#7D141D',
  prefersReducedMotion = false,
}) {
  const groupRef = useRef(null);
  const elapsedRef = useRef(0);
  const velvetTexture = useMemo(() => getVelvetTexture(), []);
  const roughnessMap = useMemo(() => getMicroRoughnessMap(), []);

  const [geos, setGeos] = useState(null);

  useEffect(() => {
    let active = true;
    const width = 2.25;
    const height = 1.52;
    const depth = 0.72;
    const segX = 72;
    const segY = 54;

    function getHalfWidthAtV(v) {
      // Smooth standing base widening into a true rounded semi-elliptical dome arch
      if (v <= 0.32) {
        return (width * 0.5) * (0.86 + 0.14 * Math.sin((v / 0.32) * (Math.PI / 2)));
      }
      const t = (v - 0.32) / 0.68;
      return (width * 0.5) * Math.sqrt(Math.max(0.015, 1 - t * t * 0.97));
    }

    function getYAtV(v, normX) {
      const subtleCurve = Math.pow(normX, 2) * 0.03 * v;
      return -height / 2 + v * height - subtleCurve;
    }

    function buildDomePanel(signZ) {
      const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) + 0.5;
        const v = pos.getY(i) + 0.5;
        const hw = getHalfWidthAtV(v);
        const normX = Math.abs(u - 0.5) * 2;
        const x = (u - 0.5) * hw * 2;
        const y = getYAtV(v, normX);

        // Volumetric thickness tapering toward curved zipper
        const baseZ = (depth * 0.5) * (1 - v * 0.65);
        const bow = (1 - Math.pow(normX, 2) * 0.4) * Math.sin(v * Math.PI) * 0.14;

        // Diamond quilting grid (45-degree rotated coordinates)
        const du = (u * 5.0 + v * 3.4) % 1;
        const dv = (u * 5.0 - v * 3.4 + 10) % 1;
        const cu = Math.abs(du - 0.5) * 2;
        const cv = Math.abs(dv - 0.5) * 2;
        const dome = Math.pow(Math.max(0, Math.cos(cu * Math.PI * 0.5) * Math.cos(cv * Math.PI * 0.5)), 0.75) * 0.036;
        const distSeam = Math.min(1 - cu, 1 - cv);
        const trench = Math.exp(-Math.pow(distSeam * 14.0, 2)) * 0.018;
        const edgeFade = Math.min(1, Math.min(u, 1 - u, v, 1 - v) * 10);

        const z = signZ * (baseZ + (bow + dome - trench) * edgeFade);
        pos.setXYZ(i, x, y, z);
      }
      if (signZ < 0) {
        const idx = geo.index;
        for (let i = 0; i < idx.count; i += 3) {
          const tmp = idx.getX(i);
          idx.setX(i, idx.getX(i + 1));
          idx.setX(i + 1, tmp);
        }
      }
      geo.computeVertexNormals();
      return geo;
    }

    const frontGeo = buildDomePanel(1);
    const backGeo = buildDomePanel(-1);

    // Continuous curved perimeter zipper arc along the rounded dome arch
    const zipPoints = [];
    for (let i = 0; i <= 48; i++) {
      const angle = Math.PI - (i / 48) * Math.PI;
      const sinA = Math.sin(angle);
      const v = 0.32 + sinA * 0.68;
      const x = Math.cos(angle) * (width * 0.5);
      const y = -height / 2 + v * height + 0.012;
      zipPoints.push(new THREE.Vector3(x, y, 0));
    }
    const zipCurve = new THREE.CatmullRomCurve3(zipPoints);
    const zipGeo = new THREE.TubeGeometry(zipCurve, 48, 0.022, 10, false);

    // Gusset body connecting front & back
    const gussetGeo = new THREE.CylinderGeometry(depth * 0.34, depth * 0.48, width * 0.78, 24, 1, false);
    gussetGeo.rotateZ(Math.PI / 2);
    gussetGeo.scale(1, 0.82, 1);

    const created = { frontGeo, backGeo, zipGeo, gussetGeo };
    queueMicrotask(() => {
      if (active) setGeos(created);
    });
    return () => {
      active = false;
      Object.values(created).forEach((g) => g?.dispose?.());
    };
  }, []);

  useFrame((_, delta) => {
    if (prefersReducedMotion || !groupRef.current) return;
    elapsedRef.current += delta;
    const t = elapsedRef.current;
    groupRef.current.position.y = Math.sin(t * 0.65) * 0.025;
    groupRef.current.rotation.z = Math.sin(t * 0.32) * 0.008;
  });

  if (!geos) return null;

  return (
    <group ref={groupRef} position={[0, 0.02, 0]} rotation={[0.08, -0.35, 0]} scale={0.95} dispose={null}>
      <mesh geometry={geos.frontGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={bodyColor}
          roughness={0.86}
          roughnessMap={roughnessMap}
          metalness={0.01}
          sheen={0.95}
          sheenColor="#C93B47"
          bumpMap={velvetTexture}
          bumpScale={0.014}
        />
      </mesh>
      <mesh geometry={geos.backGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={bodyColor}
          roughness={0.86}
          roughnessMap={roughnessMap}
          metalness={0.01}
          sheen={0.95}
          sheenColor="#C93B47"
          bumpMap={velvetTexture}
          bumpScale={0.014}
        />
      </mesh>
      <mesh geometry={geos.gussetGeo} position={[0, -0.44, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color={bodyColor} roughness={0.86} roughnessMap={roughnessMap} sheen={0.9} sheenColor="#C93B47" />
      </mesh>
      {/* Metallic Curved Perimeter Zipper & Gold Slider */}
      <mesh geometry={geos.zipGeo} castShadow>
        <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
      </mesh>
      <group position={[-0.74, 0.56, 0.02]} rotation={[0, 0, 0.58]}>
        <mesh castShadow>
          <boxGeometry args={[0.068, 0.048, 0.048]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.09, 0.02]} castShadow>
          <boxGeometry args={[0.038, 0.13, 0.014]} />
          <meshStandardMaterial color="#D4AF37" metalness={0.92} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}
