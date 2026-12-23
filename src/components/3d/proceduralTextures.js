'use client';

import * as THREE from 'three';

let cachedLeatherBump = null;
let cachedRoughnessMap = null;
let cachedFabricMicro = null;
let cachedWovenBump = null;
let cachedSaffiano = null;
let cachedVelvet = null;

/**
 * Fine-grain pebbled leatherette bump map for structured pouches (AR-001, AR-002 base)
 */
export function getLeatherGrainBump() {
  if (cachedLeatherBump) return cachedLeatherBump;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const cell1 = Math.sin(x * 0.85 + Math.cos(y * 0.45)) * Math.cos(y * 0.85 + Math.sin(x * 0.45));
        const cell2 = Math.sin((x + y) * 1.65) * 0.35;
        const micro = (Math.random() - 0.5) * 0.45;
        const val = Math.min(255, Math.max(0, Math.round(128 + (cell1 * 22 + cell2 * 12 + micro * 16))));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 4);
    tex.needsUpdate = true;
    cachedLeatherBump = tex;
    return tex;
  } catch {
    return null;
  }
}

/**
 * Subtle organic roughness variation map (breaks up uniform plastic specular highlights)
 */
export function getMicroRoughnessMap() {
  if (cachedRoughnessMap) return cachedRoughnessMap;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const weave = Math.sin(x * 1.2) * Math.cos(y * 1.2) * 12;
        const grain = (Math.random() - 0.5) * 18;
        const val = Math.min(255, Math.max(155, Math.round(212 + weave + grain)));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 4);
    tex.needsUpdate = true;
    cachedRoughnessMap = tex;
    return tex;
  } catch {
    return null;
  }
}

/**
 * Quilted nylon twill + 5x4 stitch trench bump map (AR-009)
 */
export function getFabricMicroTexture() {
  if (cachedFabricMicro) return cachedFabricMicro;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    const cols = 5;
    const rows = 4;

    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const idx = (y * size + x) * 4;
        const twill = Math.sin((x + y) * 1.8) * Math.cos((x - y) * 1.8) * 6.5;
        const stipple = (Math.sin(x * 3.4) + Math.cos(y * 3.4)) * 3.0;
        const crease1 = Math.sin((x * 0.35 + y * 0.15) * 0.12) * 5.0;
        const crease2 = Math.cos((x * 0.15 - y * 0.45) * 0.1) * 4.5;

        const cellU = (u * cols) % 1;
        const cellV = (v * rows) % 1;
        const distU = Math.min(cellU, 1 - cellU);
        const distV = Math.min(cellV, 1 - cellV);
        const seamDist = Math.min(distU, distV);

        let stitchImpression = 0;
        if (seamDist < 0.024) {
          const trench = (1 - seamDist / 0.024) * 18.0;
          const stitchFreq = (distU < distV ? y : x) * 0.18;
          const stitchPunctuation = Math.sin(stitchFreq * Math.PI * 2) > 0 ? 6.0 : -6.0;
          stitchImpression = -trench + stitchPunctuation;
        }

        const noise = (Math.random() - 0.5) * 7.0;
        const val = Math.min(
          255,
          Math.max(0, 128 + twill + stipple + crease1 + crease2 + stitchImpression + noise)
        );
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }

    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(6, 4);
    texture.needsUpdate = true;
    cachedFabricMicro = texture;
    return texture;
  } catch {
    return null;
  }
}

/**
 * Herringbone woven textile bump map (AR-002 upper body)
 */
export function getWovenBumpTexture() {
  if (cachedWovenBump) return cachedWovenBump;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const diag = ((x + y) >> 2) % 2 === 0 ? 1 : -1;
        const weave = Math.sin(x * 1.4 * diag) * 14 + Math.cos(y * 1.4) * 12;
        const val = Math.min(255, Math.max(0, 128 + weave + (Math.random() - 0.5) * 8));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 5);
    tex.needsUpdate = true;
    cachedWovenBump = tex;
    return tex;
  } catch {
    return null;
  }
}

/**
 * Saffiano crossgrain leatherette bump map (AR-005)
 */
export function getSaffianoTexture() {
  if (cachedSaffiano) return cachedSaffiano;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const hatch1 = Math.sin((x + y) * 1.1) * 9;
        const hatch2 = Math.cos((x - y) * 1.1) * 9;
        const val = Math.min(255, Math.max(0, 128 + hatch1 + hatch2 + (Math.random() - 0.5) * 6));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 5);
    tex.needsUpdate = true;
    cachedSaffiano = tex;
    return tex;
  } catch {
    return null;
  }
}

/**
 * Velvet micro-nap bump map (AR-004)
 */
export function getVelvetTexture() {
  if (cachedVelvet) return cachedVelvet;
  try {
    const size = 256;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const nap = Math.sin(x * 0.9) * Math.cos(y * 0.9) * 8 + (Math.random() - 0.5) * 16;
        const val = Math.min(255, Math.max(0, 128 + nap));
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(5, 4);
    tex.needsUpdate = true;
    cachedVelvet = tex;
    return tex;
  } catch {
    return null;
  }
}
