'use client';

import * as THREE from 'three';

/**
 * Generates a procedural DataTexture bump map tailored to each SKU's real material.
 */
function makeProceduralBump(size, sampleFn, repeatX = 1, repeatY = 1) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      const val = Math.min(255, Math.max(0, Math.round(sampleFn(u, v, x, y))));
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Helper: creates a rounded rectangle THREE.Shape centered at (0, 0).
 */
function createRoundedRectShape(width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  const hw = width / 2;
  const hh = height / 2;
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Helper: creates a realistic zipper slider + ring + tapered pull tab.
 */
function createZipperPull(goldMat, track, pullLength = 0.22) {
  const g = new THREE.Group();
  const bodyGeo = new THREE.BoxGeometry(0.062, 0.044, 0.052);
  const ringGeo = new THREE.TorusGeometry(0.015, 0.004, 8, 16);
  const tabGeo = new THREE.BoxGeometry(0.036, pullLength, 0.012);
  track.geometries.push(bodyGeo, ringGeo, tabGeo);

  const body = new THREE.Mesh(bodyGeo, goldMat);
  const ring = new THREE.Mesh(ringGeo, goldMat);
  ring.position.set(0, -0.026, 0.018);
  ring.rotation.x = Math.PI / 2;

  const tabPivot = new THREE.Group();
  tabPivot.position.set(0, -0.038, 0.022);
  const tab = new THREE.Mesh(tabGeo, goldMat);
  tab.position.set(0, -pullLength / 2, 0);
  tabPivot.add(tab);

  g.add(body, ring, tabPivot);
  return { group: g, tabPivot };
}

/**
 * AR-002: Two-Tone Contrast Base Vanity Pouch + Matching Flat Companion Pouch
 * Distinct silhouette: structured rounded rectangular vanity case, top carry handle,
 * camel contrast base, woven oat herringbone upper, wrap-around double gold zipper.
 */
export function buildAR002VanityModel() {
  const owned = { geometries: [], materials: [], textures: [] };
  const root = new THREE.Group();
  const swayPivots = [];

  const weaveTex = makeProceduralBump(
    128,
    (u, v, x, y) => {
      const diag = Math.sin((x + y) * 1.45) * 11;
      const cross = Math.cos((x - y) * 1.45) * 8;
      const fine = Math.sin(x * 3.1) * Math.cos(y * 3.1) * 4;
      return 128 + diag + cross + fine;
    },
    4,
    3
  );
  owned.textures.push(weaveTex);

  const oatMat = new THREE.MeshPhysicalMaterial({
    color: '#E2D4C0',
    roughness: 0.72,
    metalness: 0.01,
    sheen: 0.65,
    sheenColor: '#F5EDE0',
    bumpMap: weaveTex,
    bumpScale: 0.012,
  });
  const camelMat = new THREE.MeshPhysicalMaterial({
    color: '#AE866B',
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.45,
    sheenColor: '#D6B89E',
    bumpMap: weaveTex,
    bumpScale: 0.008,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    metalness: 0.94,
    roughness: 0.22,
  });
  const pipingMat = new THREE.MeshPhysicalMaterial({
    color: '#C7B29A',
    roughness: 0.66,
    metalness: 0.01,
  });
  owned.materials.push(oatMat, camelMat, goldMat, pipingMat);

  // Main vanity box positioned slightly right so companion balances left
  const vanity = new THREE.Group();
  vanity.position.set(0.32, 0.02, 0.04);

  const vShape = createRoundedRectShape(1.62, 1.02, 0.16);

  // Camel contrast bottom base (lower 28%)
  const baseGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: 0.30,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.028,
    bevelThickness: 0.032,
  });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.translate(0, -0.52, 0);
  owned.geometries.push(baseGeo);
  vanity.add(new THREE.Mesh(baseGeo, camelMat));

  // Oat woven main mid-body
  const bodyGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.022,
    bevelThickness: 0.016,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  bodyGeo.translate(0, -0.20, 0);
  owned.geometries.push(bodyGeo);
  vanity.add(new THREE.Mesh(bodyGeo, oatMat));

  // Oat woven hinged top lid
  const lidGeo = new THREE.ExtrudeGeometry(vShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: 0.028,
    bevelThickness: 0.03,
  });
  lidGeo.rotateX(-Math.PI / 2);
  lidGeo.translate(0, 0.28, 0);
  owned.geometries.push(lidGeo);
  vanity.add(new THREE.Mesh(lidGeo, oatMat));

  // Wrap-around metallic zipper band between body & lid
  const zipPts = vShape.getSpacedPoints(72).map((p) => new THREE.Vector3(p.x * 1.028, 0.255, -p.y * 1.028));
  const zipCurve = new THREE.CatmullRomCurve3(zipPts, true);
  const zipGeo = new THREE.TubeGeometry(zipCurve, 72, 0.021, 10, true);
  owned.geometries.push(zipGeo);
  vanity.add(new THREE.Mesh(zipGeo, goldMat));

  // Top & bottom subtle piping welts
  const topWeltPts = vShape.getSpacedPoints(64).map((p) => new THREE.Vector3(p.x * 0.99, 0.545, -p.y * 0.99));
  const topWeltGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(topWeltPts, true), 64, 0.012, 8, true);
  owned.geometries.push(topWeltGeo);
  vanity.add(new THREE.Mesh(topWeltGeo, pipingMat));

  // Arched padded top carry handle + stitched anchor tabs
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.38, 0.555, 0),
    new THREE.Vector3(-0.24, 0.72, 0),
    new THREE.Vector3(0, 0.76, 0),
    new THREE.Vector3(0.24, 0.72, 0),
    new THREE.Vector3(0.38, 0.555, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 28, 0.042, 10, false);
  handleGeo.scale(1, 0.65, 1.55);
  handleGeo.translate(0, 0.20, 0);
  owned.geometries.push(handleGeo);
  vanity.add(new THREE.Mesh(handleGeo, oatMat));

  const tabAnchorGeo = new THREE.BoxGeometry(0.16, 0.022, 0.14);
  owned.geometries.push(tabAnchorGeo);
  for (const ax of [-0.38, 0.38]) {
    const anchor = new THREE.Mesh(tabAnchorGeo, oatMat);
    anchor.position.set(ax, 0.555, 0);
    vanity.add(anchor);
  }

  // Dual front gold zipper pulls with long woven fabric tabs (matching AR-002 photo)
  const fabricPullGeo = new THREE.BoxGeometry(0.056, 0.25, 0.014);
  owned.geometries.push(fabricPullGeo);
  for (const px of [-0.075, 0.075]) {
    const pull = createZipperPull(goldMat, owned, 0.08);
    pull.group.position.set(px, 0.245, 0.54);
    const fabricTail = new THREE.Mesh(fabricPullGeo, oatMat);
    fabricTail.position.set(0, -0.18, 0.008);
    pull.tabPivot.add(fabricTail);
    pull.tabPivot.rotation.z = px < 0 ? 0.08 : -0.10;
    vanity.add(pull.group);
    swayPivots.push(pull.tabPivot);
  }

  // Matching flat two-tone companion pouch angled in front-left
  const companion = new THREE.Group();
  companion.position.set(-0.96, -0.34, 0.34);
  companion.rotation.set(-0.18, 0.42, 0.06);

  const compShape = createRoundedRectShape(0.84, 0.58, 0.07);
  const compGeo = new THREE.ExtrudeGeometry(compShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.022,
    bevelThickness: 0.022,
  });
  compGeo.center();
  owned.geometries.push(compGeo);
  companion.add(new THREE.Mesh(compGeo, oatMat));

  // Camel accent band on companion left side
  const bandGeo = new THREE.BoxGeometry(0.16, 0.62, 0.13);
  owned.geometries.push(bandGeo);
  const band = new THREE.Mesh(bandGeo, camelMat);
  band.position.set(-0.34, 0, 0);
  companion.add(band);

  // Companion top zipper
  const compZipGeo = new THREE.BoxGeometry(0.84, 0.028, 0.036);
  owned.geometries.push(compZipGeo);
  const compZip = new THREE.Mesh(compZipGeo, goldMat);
  compZip.position.set(0, 0.30, 0);
  companion.add(compZip);

  const compPull = createZipperPull(goldMat, owned, 0.13);
  compPull.group.position.set(0.41, 0.28, 0.01);
  compPull.tabPivot.rotation.z = -0.55;
  companion.add(compPull.group);
  swayPivots.push(compPull.tabPivot);

  root.add(vanity, companion);
  root.rotation.set(0.16, -0.44, 0);
  root.scale.setScalar(0.95);

  return { root, owned, swayPivots, baseY: -0.04, baseRotX: 0.16 };
}

/**
 * AR-005: Cylinder Barrel Pouch Pair (Blush Rose Saffiano)
 * Distinct silhouette: rounded triangular/teardrop barrel cross-section with
 * curved piped end-caps, full-length top gold zipper, and compact companion pouch.
 */
export function buildAR005BarrelModel() {
  const owned = { geometries: [], materials: [], textures: [] };
  const root = new THREE.Group();
  const swayPivots = [];

  const saffianoTex = makeProceduralBump(
    128,
    (u, v, x, y) => {
      const h1 = Math.sin((x * 1.1 + y * 0.5) * 1.9) * 9;
      const h2 = Math.cos((x * 0.5 - y * 1.1) * 1.9) * 9;
      return 128 + h1 + h2;
    },
    6,
    4
  );
  owned.textures.push(saffianoTex);

  const blushMat = new THREE.MeshPhysicalMaterial({
    color: '#DF9FA9',
    roughness: 0.48,
    metalness: 0.01,
    sheen: 0.55,
    sheenColor: '#FBE0E5',
    bumpMap: saffianoTex,
    bumpScale: 0.008,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: '#C7838F',
    roughness: 0.52,
    metalness: 0.01,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    metalness: 0.94,
    roughness: 0.2,
  });
  owned.materials.push(blushMat, trimMat, goldMat);

  // Rounded triangular/barrel cross-section matching AR-005 side profile
  const barrelProfile = new THREE.Shape();
  barrelProfile.moveTo(-0.34, -0.46);
  barrelProfile.quadraticCurveTo(0, -0.50, 0.34, -0.46);
  barrelProfile.quadraticCurveTo(0.54, -0.34, 0.44, 0.04);
  barrelProfile.quadraticCurveTo(0.26, 0.46, 0, 0.54);
  barrelProfile.quadraticCurveTo(-0.26, 0.46, -0.44, 0.04);
  barrelProfile.quadraticCurveTo(-0.54, -0.34, -0.34, -0.46);

  // Main barrel pouch rotated to show both its signature rounded-triangle end cap and body
  const mainBarrel = new THREE.Group();
  mainBarrel.position.set(0.46, -0.02, 0.02);
  mainBarrel.rotation.set(0, -0.18, 0);

  const bLen = 1.48;
  const barrelGeo = new THREE.ExtrudeGeometry(barrelProfile, {
    depth: bLen,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelSize: 0.025,
    bevelThickness: 0.03,
  });
  barrelGeo.rotateY(Math.PI / 2);
  barrelGeo.translate(-bLen / 2, 0, 0);
  owned.geometries.push(barrelGeo);
  mainBarrel.add(new THREE.Mesh(barrelGeo, blushMat));

  // End-cap piping rings on both sides
  const capPts = barrelProfile.getSpacedPoints(56).map((p) => new THREE.Vector3(0, p.y, -p.x));
  const capGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(capPts, true), 56, 0.017, 8, true);
  owned.geometries.push(capGeo);
  for (const ex of [-bLen / 2 - 0.022, bLen / 2 + 0.022]) {
    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.x = ex;
    mainBarrel.add(cap);
  }

  // Top zipper along the barrel crest
  const zipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-bLen / 2, 0.555, 0),
    new THREE.Vector3(0, 0.568, 0),
    new THREE.Vector3(bLen / 2, 0.555, 0),
  ]);
  const zipGeo = new THREE.TubeGeometry(zipCurve, 32, 0.022, 10, false);
  owned.geometries.push(zipGeo);
  mainBarrel.add(new THREE.Mesh(zipGeo, goldMat));

  const mainPull = createZipperPull(goldMat, owned, 0.16);
  mainPull.group.position.set(-0.56, 0.548, 0.025);
  mainPull.tabPivot.rotation.z = -0.22;
  mainBarrel.add(mainPull.group);
  swayPivots.push(mainPull.tabPivot);

  // Side-profile barrel companion positioned to the left (echoing AR-005 photo composition)
  const sideBarrel = new THREE.Group();
  sideBarrel.position.set(-0.92, -0.02, 0.14);
  sideBarrel.rotation.set(0, 1.38, 0);
  sideBarrel.scale.set(0.92, 0.98, 0.96);

  const compLen = 1.04;
  const compGeo = new THREE.ExtrudeGeometry(barrelProfile, {
    depth: compLen,
    bevelEnabled: true,
    bevelSegments: 5,
    bevelSize: 0.024,
    bevelThickness: 0.028,
  });
  compGeo.rotateY(Math.PI / 2);
  compGeo.translate(-compLen / 2, 0, 0);
  owned.geometries.push(compGeo);
  sideBarrel.add(new THREE.Mesh(compGeo, blushMat));

  for (const ex of [-compLen / 2 - 0.02, compLen / 2 + 0.02]) {
    const cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.x = ex;
    sideBarrel.add(cap);
  }
  const compZipGeo = new THREE.BoxGeometry(compLen * 0.98, 0.036, 0.044);
  owned.geometries.push(compZipGeo);
  const compZip = new THREE.Mesh(compZipGeo, goldMat);
  compZip.position.set(0, 0.555, 0);
  sideBarrel.add(compZip);

  const sidePull = createZipperPull(goldMat, owned, 0.15);
  sidePull.group.position.set(0.32, 0.548, 0.025);
  sideBarrel.add(sidePull.group);
  swayPivots.push(sidePull.tabPivot);

  root.add(mainBarrel, sideBarrel);
  root.rotation.set(0.08, -0.14, 0);
  root.scale.setScalar(0.92);

  return { root, owned, swayPivots, baseY: 0.0, baseRotX: 0.08 };
}

/**
 * AR-004: Rounded Corner Dome Cosmetic Case (Crimson Velvet, Diamond-Quilted)
 * Distinct silhouette: curved half-moon / dome case with 45° diamond quilting
 * (never AR-009's 5x4 square grid), plush velvet sheen, and arched metallic zipper.
 */
export function buildAR004DomeModel() {
  const owned = { geometries: [], materials: [], textures: [] };
  const root = new THREE.Group();
  const swayPivots = [];

  const velvetTex = makeProceduralBump(
    128,
    (u, v, x, y) => {
      const nap = Math.sin(x * 2.7 + Math.sin(y * 0.4)) * 7 + Math.cos(y * 2.3) * 6;
      const speck = (Math.sin(x * 13.7 + y * 9.3) * 0.5) * 8;
      return 128 + nap + speck;
    },
    4,
    4
  );
  owned.textures.push(velvetTex);

  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: '#7D141D',
    roughness: 0.84,
    metalness: 0.02,
    sheen: 0.95,
    sheenRoughness: 0.58,
    sheenColor: '#C9414F',
    bumpMap: velvetTex,
    bumpScale: 0.014,
  });
  const pipingMat = new THREE.MeshPhysicalMaterial({
    color: '#670E16',
    roughness: 0.78,
    metalness: 0.02,
    sheen: 0.8,
    sheenColor: '#A92D3A',
  });
  const silverGoldMat = new THREE.MeshStandardMaterial({
    color: '#C7A97A',
    metalness: 0.92,
    roughness: 0.24,
  });
  owned.materials.push(velvetMat, pipingMat, silverGoldMat);

  const segX = 48;
  const segY = 36;
  const baseW = 1.62;
  const maxW = 2.26;
  const height = 1.54;
  const maxDepth = 0.78;
  const topDepth = 0.26;

  function domeWidth(v) {
    // Rounded bowl-like dome curve: narrower flat base, wide rounded mid-sides, curved shoulders
    const midBulge = Math.sin(Math.min(1, v * 1.15) * Math.PI * 0.72);
    const shoulder = v > 0.65 ? Math.pow((v - 0.65) / 0.35, 1.9) * 0.42 : 0;
    return baseW + (maxW - baseW) * midBulge - shoulder;
  }

  function domeTopY(normX) {
    return (height / 2) * (1 - 0.24 * Math.pow(normX, 2.3));
  }

  function domeBottomY(normX) {
    return -(height / 2) * (1 - 0.05 * Math.pow(normX, 3.8));
  }

  function diamondDisplacement(u, v, normX) {
    const localHalfD = ((maxDepth * (1 - v * 0.55) + topDepth * (v * 0.55)) * 0.5);
    const pillow = Math.max(0, 1 - normX * normX * 0.38) * Math.max(0, 1 - Math.pow((v - 0.42) / 0.58, 2) * 0.34) * 0.14;
    const edgeDist = Math.min(u, 1 - u, v, 1 - v);
    const edgeTaper = Math.min(1, edgeDist * 10);

    // 45° rotated DIAMOND quilting pattern
    const diagA = (u * 4.2 + v * 3.2) % 1;
    const diagB = (u * 4.2 - v * 3.2 + 8) % 1;
    const cA = Math.abs(diagA - 0.5) * 2;
    const cB = Math.abs(diagB - 0.5) * 2;
    const diamondDome = Math.pow(Math.max(0, Math.cos(cA * Math.PI * 0.5) * Math.cos(cB * Math.PI * 0.5)), 0.65) * 0.044;
    const seamDist = Math.min(1 - cA, 1 - cB);
    const stitchValley = Math.exp(-Math.pow(seamDist * 14, 2)) * 0.024;

    return localHalfD + (pillow + diamondDome - stitchValley) * edgeTaper;
  }

  const buildPanel = (sign) => {
    const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) + 0.5;
      const v = pos.getY(i) + 0.5;
      const w = domeWidth(v);
      const normX = Math.abs(u - 0.5) * 2;
      const x = (u - 0.5) * w;
      const y = domeBottomY(normX) + (domeTopY(normX) - domeBottomY(normX)) * v;
      const z = sign * diamondDisplacement(u, v, normX);
      pos.setXYZ(i, x, y, z);
    }
    if (sign < 0) {
      const idx = geo.index;
      for (let i = 0; i < idx.count; i += 3) {
        const tmp = idx.getX(i);
        idx.setX(i, idx.getX(i + 1));
        idx.setX(i + 1, tmp);
      }
    }
    geo.computeVertexNormals();
    owned.geometries.push(geo);
    return geo;
  };

  const frontGeo = buildPanel(1);
  const backGeo = buildPanel(-1);
  const fPos = frontGeo.attributes.position;
  const bPos = backGeo.attributes.position;

  // Perimeter gusset stitching front & back panels seamlessly
  const colsCount = segX + 1;
  const loop = [];
  for (let ix = 0; ix <= segX; ix++) loop.push(ix);
  for (let iy = 1; iy <= segY; iy++) loop.push(iy * colsCount + segX);
  for (let ix = segX - 1; ix >= 0; ix--) loop.push(segY * colsCount + ix);
  for (let iy = segY - 1; iy >= 1; iy--) loop.push(iy * colsCount);

  const rings = 6;
  const gPos = [];
  const gIdx = [];
  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    for (let k = 0; k < loop.length; k++) {
      const idx = loop[k];
      const fx = fPos.getX(idx);
      const fy = fPos.getY(idx);
      const fz = fPos.getZ(idx);
      const bz = bPos.getZ(idx);
      gPos.push(fx, fy, fz * (1 - t) + bz * t);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let k = 0; k < loop.length; k++) {
      const nk = (k + 1) % loop.length;
      const i0 = r * loop.length + k;
      const i1 = r * loop.length + nk;
      const i2 = (r + 1) * loop.length + k;
      const i3 = (r + 1) * loop.length + nk;
      gIdx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const gussetGeo = new THREE.BufferGeometry();
  gussetGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  gussetGeo.setIndex(gIdx);
  gussetGeo.computeVertexNormals();
  owned.geometries.push(gussetGeo);

  // Arched metallic zipper along the curved dome crest
  const zipPts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const normX = Math.abs(t - 0.5) * 2;
    const x = (t - 0.5) * (domeWidth(0.96) * 0.96);
    const y = domeTopY(normX) + 0.015;
    zipPts.push(new THREE.Vector3(x, y, 0));
  }
  const zipGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipPts), 40, 0.022, 10, false);
  owned.geometries.push(zipGeo);

  const pull = createZipperPull(silverGoldMat, owned, 0.18);
  pull.group.position.set(-0.78, domeTopY(0.84) + 0.008, 0.018);
  pull.tabPivot.rotation.z = -0.18;
  swayPivots.push(pull.tabPivot);

  root.add(
    new THREE.Mesh(frontGeo, velvetMat),
    new THREE.Mesh(backGeo, velvetMat),
    new THREE.Mesh(gussetGeo, pipingMat),
    new THREE.Mesh(zipGeo, silverGoldMat),
    pull.group
  );
  root.rotation.set(0.06, -0.34, 0);
  root.scale.setScalar(0.94);

  return { root, owned, swayPivots, baseY: 0.02, baseRotX: 0.06 };
}

/**
 * AR-001: Classic Zip-Top Rectangular Pouch Set (Ivory & Crimson Boxy)
 * Distinct silhouette: crisp smooth boxy rectangular pouches with pinched side
 * gussets — one Ivory pouch + one Crimson pouch with gold zipper pull.
 */
export function buildAR001BoxyModel() {
  const owned = { geometries: [], materials: [], textures: [] };
  const root = new THREE.Group();
  const swayPivots = [];

  const smoothGrain = makeProceduralBump(
    128,
    (u, v, x, y) => 128 + Math.sin(x * 2.9 + y * 1.7) * 3.5 + Math.cos(x * 1.3 - y * 2.6) * 3.5,
    4,
    4
  );
  owned.textures.push(smoothGrain);

  const ivoryMat = new THREE.MeshPhysicalMaterial({
    color: '#F2F1EE',
    roughness: 0.34,
    metalness: 0.01,
    clearcoat: 0.16,
    clearcoatRoughness: 0.38,
    bumpMap: smoothGrain,
    bumpScale: 0.004,
  });
  const crimsonMat = new THREE.MeshPhysicalMaterial({
    color: '#C81D4E',
    roughness: 0.42,
    metalness: 0.01,
    sheen: 0.45,
    sheenColor: '#FF85A5',
    bumpMap: smoothGrain,
    bumpScale: 0.005,
  });
  const silverZipMat = new THREE.MeshStandardMaterial({
    color: '#D9DDE0',
    metalness: 0.85,
    roughness: 0.25,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#D4AF37',
    metalness: 0.94,
    roughness: 0.2,
  });
  owned.materials.push(ivoryMat, crimsonMat, silverZipMat, goldMat);

  function createBoxyPouch(w, h, d, bodyMat, zipMat, pullMat) {
    const g = new THREE.Group();
    const shape = createRoundedRectShape(w, h, 0.09);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.032,
      bevelThickness: 0.034,
    });
    geo.center();
    // Subtle pinched boxy crease near top zipper
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const normY = (y + h / 2) / h;
      const topPinch = normY > 0.68 ? 1 - Math.pow((normY - 0.68) / 0.32, 1.8) * 0.24 : 1;
      pos.setZ(i, z * topPinch);
    }
    geo.computeVertexNormals();
    owned.geometries.push(geo);
    g.add(new THREE.Mesh(geo, bodyMat));

    const zipGeo = new THREE.BoxGeometry(w * 0.98, 0.032, 0.048);
    owned.geometries.push(zipGeo);
    const zip = new THREE.Mesh(zipGeo, zipMat);
    zip.position.set(0, h / 2 + 0.025, 0);
    g.add(zip);

    const pull = createZipperPull(pullMat, owned, 0.20);
    pull.group.position.set(-w * 0.42, h / 2 + 0.022, 0.022);
    pull.tabPivot.rotation.z = -0.2;
    g.add(pull.group);
    swayPivots.push(pull.tabPivot);
    return g;
  }

  const ivoryPouch = createBoxyPouch(1.42, 0.72, 0.62, ivoryMat, silverZipMat, silverZipMat);
  ivoryPouch.position.set(-0.56, 0.06, -0.04);
  ivoryPouch.rotation.set(0.18, 0.34, 0.04);

  const crimsonPouch = createBoxyPouch(1.38, 0.68, 0.60, crimsonMat, crimsonMat, goldMat);
  crimsonPouch.position.set(0.58, -0.18, 0.28);
  crimsonPouch.rotation.set(0.12, -0.24, -0.03);

  root.add(ivoryPouch, crimsonPouch);
  root.rotation.set(0.14, -0.22, 0);
  root.scale.setScalar(0.95);

  return { root, owned, swayPivots, baseY: 0.0, baseRotX: 0.14 };
}

/**
 * Helper to dispose all owned GPU resources for a procedural model cleanly.
 */
export function disposeModelBundle(bundle) {
  if (!bundle?.owned) return;
  for (const g of bundle.owned.geometries) g.dispose();
  for (const m of bundle.owned.materials) m.dispose();
  for (const t of bundle.owned.textures) t.dispose();
}
