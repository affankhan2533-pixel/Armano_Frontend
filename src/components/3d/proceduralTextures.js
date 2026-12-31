'use client';

import * as THREE from 'three';

let cachedFabricMicro = null;

/**
 * Quilted nylon twill + 5x4 stitch trench bump map (master quilted pouch)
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
