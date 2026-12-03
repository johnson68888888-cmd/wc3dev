// RTS placement preview: the real model drawn in place with a green / red glowing overlay and a
// footprint grid of cells under it. Needs THREE. See lib/README.md.
//
//   const ghost = PlacementGhost(scene, { time: uniforms.uTime });
//   every frame:  ghost.begin();
//                 ghost.model('house', () => buildHouseGroup(), x, z, ok);          // cached Object3D, real materials
//                 ghost.inst('wall', wallGeo, wallMat, x, z, ok, ry);              // many copies (wall drag lines)
//                 ghost.cell(cx, cz, 1, cellOk);                                   // one footprint square per cell
//                 ghost.end();
//   ghost.hide() hides everything.
import * as THREE from 'three';
export function ghostOverlayMat(time, col = [0.3, 1.5, 0.4]) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: time, uCol: { value: new THREE.Color(...col) } },
    vertexShader: /* glsl */ `
      uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vY;
      void main() {
        vec4 p = vec4(position, 1.0); vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p; vY = w.y; vec4 mv = viewMatrix * w; vV = -mv.xyz;
        vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * n);
        vC = uCol;
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vC; varying float vY;
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
        float scan = smoothstep(0.75, 1.0, sin(vY * 9.0 - uTime * 5.0));
        gl_FragColor = vec4(vC * (0.16 + 0.75 * f + 0.25 * scan), 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
export function PlacementGhost(scene, o = {}) {
  const time = o.time ?? { value: 0 },
    maxCells = o.maxCells ?? 400;
  const OK = new THREE.Color(...(o.ok ?? [0.3, 1.5, 0.4])),
    BAD = new THREE.Color(...(o.bad ?? [1.8, 0.25, 0.15]));
  const dummy = new THREE.Object3D();
  // footprint cells: square with a bright border, coloured per instance
  const cellMat = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vC;
      void main() { vUv = uv; vC = vec3(1.0);
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uTime; varying vec2 vUv; varying vec3 vC;
      void main() { float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float line = 1.0 - smoothstep(0.035, 0.075, e);
        gl_FragColor = vec4(vC * (0.12 + 0.05 * sin(uTime * 4.0) + 0.75 * line), 1.0); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cells = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), cellMat, maxCells);
  cells.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(maxCells * 3), 3);
  cells.frustumCulled = false;
  cells.count = 0;
  cells.renderOrder = 5;
  scene.add(cells);
  const overOK = ghostOverlayMat(time, o.ok),
    overBAD = ghostOverlayMat(time, o.bad ?? [1.8, 0.25, 0.15]);
  const models = new Map(),
    insts = new Map();
  let nCells = 0;
  const api = {
    begin() {
      nCells = 0;
      for (const m of models.values()) m.group.visible = false;
      for (const v of insts.values()) v.n = 0;
    },
    cell(x, z, size, ok) {
      if (nCells >= maxCells) return;
      dummy.position.set(x, o.y ?? 0.05, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(size * 0.98, 1, size * 0.98);
      dummy.updateMatrix();
      cells.setMatrixAt(nCells, dummy.matrix);
      cells.setColorAt(nCells, ok ? OK : BAD);
      nCells++;
    },
    // one cached model; make() is called once per key and must return an Object3D with meshes
    model(key, make, x, z, ok, ry = 0) {
      let m = models.get(key);
      if (!m) {
        const group = new THREE.Group(),
          base = make(),
          over = [];
        base.traverse((c) => {
          if (c.isMesh) {
            c.castShadow = false;
            c.receiveShadow = true;
          }
        });
        group.add(base);
        base.updateMatrixWorld(true);
        base.traverse((c) => {
          if (c.isMesh && !c.material.transparent) {
            const ov = new THREE.Mesh(c.geometry, overOK);
            ov.matrixAutoUpdate = false;
            ov.matrix.copy(c.matrixWorld);
            ov.renderOrder = 6;
            group.add(ov);
            over.push(ov);
          }
        });
        m = { group, over };
        models.set(key, m);
        scene.add(group);
      }
      m.group.visible = true;
      m.group.position.set(x, 0, z);
      m.group.rotation.y = ry;
      for (const ov of m.over) ov.material = ok ? overOK : overBAD;
      return m.group;
    },
    // instanced copies of one geometry (e.g. a row of wall segments while dragging)
    inst(key, geo, mat, x, z, ok, ry = 0, max = 400) {
      let v = insts.get(key);
      if (!v) {
        const base = new THREE.InstancedMesh(geo, mat, max),
          over = new THREE.InstancedMesh(geo, overOK, max);
        over.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
        for (const im of [base, over]) {
          im.frustumCulled = false;
          im.count = 0;
          scene.add(im);
        }
        over.renderOrder = 6;
        base.receiveShadow = true;
        v = { base, over, n: 0, max };
        insts.set(key, v);
      }
      if (v.n >= v.max) return;
      dummy.position.set(x, 0, z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      v.base.setMatrixAt(v.n, dummy.matrix);
      v.over.setMatrixAt(v.n, dummy.matrix);
      v.over.setColorAt(v.n, ok ? OK : BAD);
      v.n++;
    },
    end() {
      cells.count = nCells;
      cells.instanceMatrix.needsUpdate = true;
      if (cells.instanceColor) cells.instanceColor.needsUpdate = true;
      for (const v of insts.values())
        for (const im of [v.base, v.over]) {
          im.count = v.n;
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
    },
    hide() {
      api.begin();
      api.end();
    },
  };
  return api;
}
