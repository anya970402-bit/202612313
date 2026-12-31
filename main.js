import * as THREE from 'three';

let scene, camera, mirrorCam, mirrorRT, renderer, hemiLight, dirLight;
let gameState = 'DRONE';
const questions = [], usedIds = [];
let selectedHead = 'helmet', selectedHand = 'book', feedCount = 0, hintUsed = false;
let explorerGroup, explorerFace, headGearMesh, handGearMesh, cartGroup, steeringWheel, roofRackGroup, exitGateBars;
let parrotGroup, parrotWingL, parrotWingR;
const wheels = [], headlights = [], feedBoxes = [], foodDrops = [], confetti = [], npcs = [], exitAnimals = [], animals = [], stageGates = [];
let activeNpc = null, currentQuiz = null, bgmOn = true, bgmStep = 0, endTimer = 0;

const car = { x: 0, z: 4, yaw: 0, speed: 0, turn: 0 };
const lookOffset = { yaw: 0, pitch: 0, dragging: false, lastX: 0, lastY: 0 };
const keys = { up: false, down: false, left: false, right: false };
const raycaster = new THREE.Raycaster(), mouse = new THREE.Vector2();

const clay = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.04 });

function makeFace(s = 1, beak = false, expr = 'cross') {
  const f = new THREE.Group();
  const wM = clay(0xffffff), bM = clay(0x111111);
  if (expr === 'cross') {
    const ew = new THREE.SphereGeometry(0.16 * s, 10, 10), ep = new THREE.SphereGeometry(0.075 * s, 8, 8);
    const lE = new THREE.Mesh(ew, wM); lE.position.set(-0.18 * s, 0.08 * s, 0);
    const lP = new THREE.Mesh(ep, bM); lP.position.set(0.05 * s, 0, 0.13 * s); lE.add(lP);
    const rE = new THREE.Mesh(ew, wM); rE.position.set(0.18 * s, 0.08 * s, 0);
    const rP = new THREE.Mesh(ep, bM); rP.position.set(-0.05 * s, 0, 0.13 * s); rE.add(rP);
    const mG = beak ? new THREE.TorusGeometry(0.11 * s, 0.055 * s, 8, 14) : new THREE.SphereGeometry(0.075 * s, 8, 8);
    const m = new THREE.Mesh(mG, clay(beak ? 0xe53935 : 0xff8a80)); m.position.set(0, -0.11 * s, 0.08 * s);
    f.add(lE, rE, m);
  } else if (expr === 'happy') {
    const arch = new THREE.TorusGeometry(0.12 * s, 0.038 * s, 8, 12, Math.PI);
    const lH = new THREE.Mesh(arch, bM); lH.position.set(-0.18 * s, 0.06 * s, 0.06 * s);
    const rH = new THREE.Mesh(arch, bM); rH.position.set(0.18 * s, 0.06 * s, 0.06 * s);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.11 * s, 0.035 * s, 8, 12, Math.PI), clay(0xe53935));
    smile.rotation.x = Math.PI; smile.position.set(0, -0.07 * s, 0.08 * s);
    f.add(lH, rH, smile);
  } else {
    const eyeArch = new THREE.TorusGeometry(0.11 * s, 0.035 * s, 8, 12, Math.PI);
    const lE = new THREE.Mesh(eyeArch, bM); lE.position.set(-0.18 * s, 0.06 * s, 0.08 * s);
    const rE = new THREE.Mesh(eyeArch, bM); rE.position.set(0.18 * s, 0.06 * s, 0.08 * s);
    const browGeo = new THREE.BoxGeometry(0.22 * s, 0.04 * s, 0.04 * s);
    const bL = new THREE.Mesh(browGeo, bM); bL.position.set(-0.2 * s, 0.2 * s, 0.1 * s); bL.rotation.z = 0.45;
    const bR = new THREE.Mesh(browGeo, bM); bR.position.set(0.2 * s, 0.2 * s, 0.1 * s); bR.rotation.z = -0.45;
    const tearMat = clay(0x29b6f6);
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.36 * s, 0.05 * s), tearMat); tL.position.set(-0.19 * s, -0.14 * s, 0.11 * s);
    const tR = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.36 * s, 0.05 * s), tearMat); tR.position.set(0.19 * s, -0.14 * s, 0.11 * s);
    const cryMouth = new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 10, 10), clay(0x6d1b1b));
    cryMouth.scale.set(0.85, 1.25, 0.5); cryMouth.position.set(0, -0.15 * s, 0.09 * s);
    f.add(lE, rE, bL, bR, tL, tR, cryMouth);
  }
  return f;
}

function makeCowboyHat() {
  const hat = new THREE.Group();
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 18), clay(0x6d4c41));
  brim.scale.set(1.05, 1, 0.92);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.42, 16), clay(0x8d6e63));
  crown.position.y = 0.22;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.08, 16), clay(0xd84315));
  band.position.y = 0.06;
  hat.add(brim, crown, band);
  return hat;
}

const roadX = z => (z > -12 || z < -122) ? 0 : Math.sin((z + 12) * 0.055) * 14;

async function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 55, 185);
  camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 260);
  camera.position.set(0, 56, 0);

  mirrorRT = new THREE.WebGLRenderTarget(512, 256);
  mirrorCam = new THREE.PerspectiveCamera(65, 2, 0.1, 120);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(innerWidth, innerHeight);
  document.getElementById('canvas-container').appendChild(renderer.domElement);

  hemiLight = new THREE.HemisphereLight(0xffffff, 0x558b2f, 0.95);
  dirLight = new THREE.DirectionalLight(0xffffff, 1.15); dirLight.position.set(25, 40, 20);
  scene.add(hemiLight, dirLight);

  try {
    const res = await fetch('data/questions.csv');
    const lines = (await res.text()).trim().split('\n');
    for (let i = 1; i < lines.length; i++) {
      const c = lines[i].split(',');
      if (c.length >= 10) questions.push({ id: c[0].trim(), zone: c[1].trim(), q: c[2].trim(), A: c[3].trim(), B: c[4].trim(), C: c[5].trim(), D: c[6].trim(), ans: c[7].trim(), hint: c[8].trim(), exp: c[9].trim() });
    }
  } catch (e) {}

  buildZooWorld();
  buildCarPlayerAndParrot();
  buildNpcsAndAnimals();
  bindEvents();
  setInterval(playBGM, 320);
  onresize = () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); };
  animate();
}
function buildZooWorld() {
  const rMat = clay(0x8d8d8d);
  for (let z = 12; z >= -168; z -= 2.2) {
    const cx = roadX(z), nx = roadX(z - 2.2);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.12, 2.8), rMat);
    seg.position.set(cx, 0.04, z); seg.rotation.y = Math.atan2(nx - cx, -2.2); scene.add(seg);
  }
  [[0x7cb342, 4, 32], [0xdce775, -29.5, 35], [0x81c784, -64.5, 35], [0x80deea, -99.5, 35], [0x558b2f, -148, 62]].forEach(g => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(180, g[2]), clay(g[0])); m.rotation.x = -Math.PI / 2; m.position.set(0, 0, g[1]); scene.add(m);
  });

  makeGate(0, "ZOO 歡樂動物園", 0xff9800, false);
  exitGateBars = makeGate(-128, "EXIT 園區出口大門", 0xf44336, true);

  stageGates.push(makeStageBarrier(-45, 0xff7043));
  stageGates.push(makeStageBarrier(-80, 0xec407a));
  stageGates.push(makeStageBarrier(-114, 0x0288d1));

  makeSign(roadX(-14) + 6.2, -14, "🦁 野生動物園區", 0xff7043, false);
  makeSign(roadX(-48) - 6.2, -48, "🐰 可愛動物園區", 0xec407a, true);
  makeSign(roadX(-83) + 6.2, -83, "🐬 海洋動物園區", 0x0288d1, false);

  for (let z = -12; z >= -116; z -= 3) {
    const rx = roadX(z), nx = roadX(z - 3), ang = Math.atan2(nx - rx, -3);
    [-5.6, 5.6].forEach(offset => {
      const f = new THREE.Group(); f.position.set(rx + offset, 0, z); f.rotation.y = ang;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.35), clay(0x6d4c41)); post.position.y = 0.67;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 3.2), clay(0x8d6e63)); b1.position.y = 1.05;
      const b2 = b1.clone(); b2.position.y = 0.55;
      f.add(post, b1, b2); scene.add(f);
    });
  }

  for (let i = 0; i < 110; i++) {
    const rz = THREE.MathUtils.randFloat(-122, 8), side = Math.random() > 0.5 ? 1 : -1;
    if (rz < -81 && rz > -115 && side > 0) continue;
    const tx = roadX(rz) + side * THREE.MathUtils.randFloat(8.5, 36);
    if (i % 3 === 0) makeTree(tx, rz, rz > -47 ? 0x9ccc65 : 0x4caf50, 1.0);
    else if (i % 3 === 1) {
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.1, 5), clay(0x558b2f));
        blade.position.set(tx + (b - 1) * 0.22, 0.55, rz); blade.rotation.z = (b - 1) * 0.25; scene.add(blade);
      }
    } else {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), clay([0xff5252, 0xffeb3b, 0xff80ab, 0xffffff][i % 4]));
      fl.position.set(tx, 0.22, rz); scene.add(fl);
    }
  }

  const forestCols = new Array(0x2e7d32, 0x388e3c, 0x43a047, 0x558b2f, 0x689f38);
  for (let i = 0; i < 240; i++) {
    const fz = THREE.MathUtils.randFloat(-175, 25);
    const side = Math.random() > 0.5 ? 1 : -1;
    const fx = roadX(fz) + side * THREE.MathUtils.randFloat(34, 88);
    makeTree(fx, fz, forestCols[i % forestCols.length], THREE.MathUtils.randFloat(1.2, 1.8));
  }

  for (let i = 0; i < 85; i++) {
    const jz = THREE.MathUtils.randFloat(-175, -135);
    const minOff = jz > -154 ? 6.5 : 0;
    const side = Math.random() > 0.5 ? 1 : -1;
    const jx = side * THREE.MathUtils.randFloat(minOff, 32);
    makeTree(jx, jz, forestCols[i % forestCols.length], THREE.MathUtils.randFloat(1.2, 1.7));
  }

  makeSmallPond(roadX(-24) - 14, -24);
  makeWoodPlatform(roadX(-32) + 12, -32);
  makeWoodPlatform(roadX(-66) + 11, -66);
  makeSmallPond(roadX(-58) - 13, -58);

  const px = roadX(-98) + 16;
  const pool = new THREE.Mesh(new THREE.BoxGeometry(19, 0.9, 31), new THREE.MeshStandardMaterial({ color: 0x03a9f4, transparent: true, opacity: 0.6 }));
  pool.position.set(px, 0.45, -98); scene.add(pool);
  const ice = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 4.2, 2.2, 7), clay(0xe1f5fe)); ice.position.set(px - 2.5, 1.1, -89); scene.add(ice);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1), clay(0x90a4ae)); rock.position.set(px - 7.5, 1.0, -96); scene.add(rock);
}

function makeTree(x, z, col, s = 1) {
  const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.set(s, s, s);
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.2, 8), clay(0x6d4c41)); tk.position.y = 1.6;
  const lf1 = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 10), clay(col)); lf1.position.y = 4.0;
  const lf2 = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), clay(col)); lf2.position.set(0.6, 5.1, 0.3);
  t.add(tk, lf1, lf2); scene.add(t);
}
function makeStageBarrier(z, col) {
  const rx = roadX(z);
  const g = new THREE.Group(); g.position.set(rx, 0, z);
  const pL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.6, 0.6), clay(col)); pL.position.set(-4.8, 1.3, 0);
  const pR = pL.clone(); pR.position.x = 4.8;
  const armPivot = new THREE.Group(); armPivot.position.set(-4.6, 1.8, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.28, 0.28), clay(0xffeb3b)); bar.position.set(4.7, 0, 0);
  armPivot.add(bar);
  g.add(pL, pR, armPivot); scene.add(g);
  return { z, armPivot, open: false };
}

function makeGate(z, txt, col, hasDoor) {
  const g = new THREE.Group(); g.position.set(0, 0, z);
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 1.3), clay(col)); p1.position.set(-6.5, 3.1, 0);
  const p2 = p1.clone(); p2.position.x = 6.5;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(15, 1.6, 1.6), clay(col)); bar.position.y = 6.4;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 512, 128);
  cx.fillStyle = '#d84315'; cx.font = 'bold 46px sans-serif'; cx.textAlign = 'center'; cx.fillText(txt, 256, 80);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sg.position.set(0, 6.4, 0.85);
  g.add(p1, p2, bar, sg);
  let doors = null;
  if (hasDoor) {
    doors = new THREE.Group();
    const dL = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.2, 0.3), clay(0xffca28)); dL.position.set(-2.9, 2.1, 0);
    const dR = dL.clone(); dR.position.x = 2.9;
    doors.add(dL, dR); g.add(doors);
  }
  scene.add(g);
  return doors;
}

function makeSign(x, z, txt, col, extraFlowers) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0), clay(0x6d4c41)); pL.position.set(-1.5, 1.0, 0);
  const pR = pL.clone(); pR.position.x = 1.5;
  const bd = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 0.22), clay(col)); bd.position.y = 2.65;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const cx = cv.getContext('2d'); cx.fillStyle = '#fffde7'; cx.fillRect(0, 0, 512, 128);
  cx.fillStyle = '#222'; cx.font = 'bold 40px sans-serif'; cx.textAlign = 'center'; cx.fillText(txt, 256, 78);
  const fc = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); fc.position.set(0, 2.65, 0.13);
  g.add(pL, pR, bd, fc);
  if (extraFlowers) {
    for (let k = -2; k <= 2; k++) {
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), clay([0xff4081, 0xffeb3b, 0xff80ab][Math.abs(k) % 3]));
      fl.position.set(k * 0.85, 0.3, 0.45); g.add(fl);
    }
  }
  scene.add(g);
}

function makeSmallPond(x, z) {
  const w = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.15, 16), clay(0x29b6f6));
  w.position.set(x, 0.08, z); scene.add(w);
}

function makeWoodPlatform(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 2.6), clay(0xa1887f)); top.position.y = 1.4;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.4), clay(0x6d4c41)); leg.position.set(-1.4, 0.7, 0);
  const leg2 = leg.clone(); leg2.position.x = 1.4;
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 2.4), clay(0x8d6e63));
  ladder.position.set(-2.3, 0.7, 0); ladder.rotation.z = 0.58;
  g.add(top, leg, leg2, ladder); scene.add(g);
}

function buildCarPlayerAndParrot() {
  cartGroup = new THREE.Group(); cartGroup.position.set(car.x, 0, car.z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 4.4), clay(0xffca28)); body.position.y = 0.92;
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.62, 1.5), clay(0xffa000)); hood.position.set(0, 1.2, -1.55);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 0.45), clay(0x37474f)); dash.position.set(0, 1.5, -0.75);
  cartGroup.add(body, hood, dash);

  const tirePositions = new Array(
    new Array(-1.52, 0.58, -1.35),
    new Array(1.52, 0.58, -1.35),
    new Array(-1.52, 0.58, 1.35),
    new Array(1.52, 0.58, 1.35)
  );
  tirePositions.forEach(p => {
    const wGrp = new THREE.Group();
    wGrp.position.set(p[0], p[1], p[2]);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.44, 18), clay(0x212121));
    tire.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.46, 12), clay(0xeceff1));
    hub.rotation.z = Math.PI / 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.08), clay(0x546e7a));
    wGrp.add(tire, hub, spoke);
    cartGroup.add(wGrp);
    wheels.push(wGrp);
  });

  steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.74, -0.52);
  steeringWheel.rotation.x = -0.55;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 18), clay(0x212121));
  const wSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.04), clay(0x424242));
  steeringWheel.add(rim, wSpoke);
  cartGroup.add(steeringWheel);

  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.06), clay(0x263238));
  mirrorFrame.position.set(0.56, 2.55, -0.72); mirrorFrame.rotation.y = -0.22;
  const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.28), new THREE.MeshBasicMaterial({ map: mirrorRT.texture }));
  mirrorGlass.scale.x = -1;
  mirrorGlass.position.set(0, 0, 0.035);
  mirrorFrame.add(mirrorGlass);
  cartGroup.add(mirrorFrame);

  [-0.85, 0.85].forEach(xp => {
    const sp = new THREE.SpotLight(0xfff59d, 0, 32, Math.PI / 4, 0.4);
    sp.position.set(xp, 1.3, -2.4); sp.target.position.set(xp, 0.5, -14);
    cartGroup.add(sp, sp.target); headlights.push(sp);
  });

  [[-1.2, 2.1, -0.2], [1.2, 2.1, -0.2], [-1.2, 2.1, 1.9], [1.2, 2.1, 1.9]].forEach(p => {
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6), clay(0x424242)); pl.position.set(p[0], p[1], p[2]); cartGroup.add(pl);
  });
  roofRackGroup = new THREE.Group();
  const rp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.15, 2.4), clay(0x5d4037)); rp.position.set(0, 2.9, 0.85);
  roofRackGroup.add(rp); cartGroup.add(roofRackGroup);

  explorerGroup = new THREE.Group(); explorerGroup.position.set(0, 0, 7.2);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.65), clay(0x29b6f6)); torso.position.y = 1.1;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), clay(0xff7043)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.62;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 16), clay(0xffcc80)); head.position.y = 2.05;
  explorerFace = makeFace(0.95, false, 'cross'); explorerFace.position.set(0, 2.08, 0.45);
  headGearMesh = new THREE.Group(); headGearMesh.position.set(0, 2.05, 0);
  handGearMesh = new THREE.Group(); handGearMesh.position.set(0.68, 1.25, 0.35);
  explorerGroup.add(torso, scarf, head, explorerFace, headGearMesh, handGearMesh);
  updateGear();
  scene.add(explorerGroup, cartGroup);

  parrotGroup = new THREE.Group();
  const pb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), clay(0xf44336));
  const pf = makeFace(0.44, true, 'cross'); pf.position.set(0, 0.04, 0.15);
  parrotWingL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.12), clay(0x2196f3)); parrotWingL.position.set(-0.22, 0, 0);
  parrotWingR = parrotWingL.clone(); parrotWingR.position.x = 0.22;
  parrotGroup.add(pb, pf, parrotWingL, parrotWingR);
  parrotGroup.position.set(-0.56, 1.98, -1.25);
  parrotGroup.rotation.y = 0.38;
  cartGroup.add(parrotGroup);
}
function updateGear() {
  headGearMesh.clear(); handGearMesh.clear();
  if (selectedHead === 'helmet') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.58, 18, 18, 0, Math.PI * 2, 0, Math.PI * 0.68), clay(0xe53935));
    shell.position.y = 0.04;
    const chin = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.5, 0.28, 16, 1, true, Math.PI * 0.6, Math.PI * 0.8), clay(0xc62828));
    chin.position.y = -0.12;
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.26, 16, 1, true, -Math.PI * 0.32, Math.PI * 0.64),
      new THREE.MeshStandardMaterial({ color: 0x80deea, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
    visor.position.set(0, 0.08, 0.04);
    headGearMesh.add(shell, chin, visor);
  } else if (selectedHead === 'hat') {
    const hat = makeCowboyHat(); hat.position.y = 0.34;
    headGearMesh.add(hat);
  } else {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.14, 16), clay(0x37474f)); b.position.y = 0.34;
    const l1 = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 10), clay(0x00e5ff)); l1.rotation.x = Math.PI / 2; l1.position.set(-0.2, 0.36, 0.46);
    const l2 = l1.clone(); l2.position.x = 0.2; headGearMesh.add(b, l1, l2);
  }
  if (selectedHand === 'book') handGearMesh.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.45), clay(0x3f51b5)));
  else if (selectedHand === 'net') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3), clay(0x8d6e63)); st.position.y = 0.3;
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 14), clay(0xffffff)); rg.position.y = 1.0; handGearMesh.add(st, rg);
  } else {
    const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7), clay(0xff9800));
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.35, 0.08), clay(0xb0bec5)); sc.position.y = 0.45; handGearMesh.add(hd, sc);
  }
}

function addAnimal(type, x, z, mode = 'LAND') {
  const g = new THREE.Group(); g.position.set(x, mode === 'WATER' ? 0.52 : (mode === 'ICE' ? 2.2 : 0), z);
  const addLegs = (col, w, h, dz) => {
    new Array(new Array(-w, -dz), new Array(w, -dz), new Array(-w, dz), new Array(w, dz)).forEach(p => {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 8), clay(col)); lg.position.set(p[0], h / 2, p[1]); g.add(lg);
    });
  };
  const addEars = (col, r, ex, ey, ez, sx = 1, sy = 1) => {
    new Array(-ex, ex).forEach(xp => {
      const er = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), clay(col));
      er.scale.set(sx, sy, 0.5); er.position.set(xp, ey, ez); g.add(er);
    });
  };

  if (type === 'lion') {
    addLegs(0xffb74d, 0.45, 0.65, 0.65);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 14), clay(0xffb74d)); bd.scale.set(0.85, 0.85, 1.35); bd.position.y = 0.95;
    const mn = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 14), clay(0xd84315)); mn.position.set(0, 1.32, 0.82);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 14), clay(0xffcc80)); hd.position.set(0, 1.32, 1.05);
    addEars(0xffb74d, 0.18, 0.42, 1.75, 1.0);
    const fc = makeFace(1.05, false, 'cross'); fc.position.set(0, 1.34, 1.54);
    g.add(bd, mn, hd, fc);
  } else if (type === 'giraffe') {
    addLegs(0xffd54f, 0.42, 1.1, 0.65);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 14), clay(0xffd54f)); bd.scale.set(0.85, 0.85, 1.3); bd.position.y = 1.45;
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 2.3, 10), clay(0xffd54f)); nk.position.set(0, 2.75, 0.65);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), clay(0xffe082)); hd.position.set(0, 3.95, 0.78);
    addEars(0xffd54f, 0.15, 0.38, 4.15, 0.75, 1.3, 0.7);
    const fc = makeFace(0.95, false, 'cross'); fc.position.set(0, 3.98, 1.16);
    g.add(bd, nk, hd, fc);
  } else if (type === 'elephant') {
    addLegs(0x78909c, 0.6, 0.85, 0.75);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 14), clay(0x78909c)); bd.scale.set(0.95, 0.9, 1.25); bd.position.y = 1.45;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 14), clay(0x90a4ae)); hd.position.set(0, 1.85, 1.15);
    addEars(0xffab91, 0.52, 0.82, 1.9, 1.0, 0.25, 1.1);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 1.2, 8), clay(0x90a4ae)); tr.position.set(0, 1.4, 1.9); tr.rotation.x = 0.7;
    const fc = makeFace(1.15, false, 'cross'); fc.position.set(0, 1.98, 1.88);
    g.add(bd, hd, tr, fc);
  } else if (type === 'cheetah') {
    addLegs(0xffa726, 0.35, 0.65, 0.75);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), clay(0xffa726)); bd.scale.set(0.75, 0.78, 1.5); bd.position.y = 0.85;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), clay(0xffb74d)); hd.position.set(0, 1.15, 0.95);
    addEars(0xffa726, 0.14, 0.34, 1.48, 0.9);
    const fc = makeFace(0.88, false, 'cross'); fc.position.set(0, 1.18, 1.34);
    g.add(bd, hd, fc);
  } else if (type === 'pingu') {
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.64, 16, 16), clay(0x1a1a1a)); bd.scale.set(0.95, 1.35, 0.9); bd.position.y = 0.92;
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 14), clay(0xffffff)); bl.scale.set(0.88, 1.25, 0.58); bl.position.set(0, 0.88, 0.32);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.46, 14, 14), clay(0x1a1a1a)); hd.position.set(0, 1.82, 0.04);
    const wL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), clay(0x1a1a1a)); wL.scale.set(0.35, 2.4, 0.85); wL.position.set(-0.6, 1.05, 0); wL.rotation.z = 0.25;
    const wR = wL.clone(); wR.position.x = 0.6; wR.rotation.z = -0.25;
    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.55), clay(0xff7043)); fL.position.set(-0.25, 0.08, 0.2);
    const fR = fL.clone(); fR.position.x = 0.25;
    const fc = makeFace(0.95, true, 'cross'); fc.position.set(0, 1.85, 0.46);
    g.add(bd, bl, hd, wL, wR, fL, fR, fc);
  } else if (type === 'polarbear') {
    addLegs(0xf5f5f5, 0.48, 0.7, 0.65);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 14), clay(0xffffff)); bd.scale.set(0.9, 0.9, 1.25); bd.position.y = 1.05;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 14), clay(0xffffff)); hd.position.set(0, 1.48, 0.88);
    addEars(0xffffff, 0.16, 0.38, 1.88, 0.82);
    const fc = makeFace(0.95, false, 'cross'); fc.position.set(0, 1.5, 1.34);
    g.add(bd, hd, fc);
  } else {
    const cols = { rabbit: 0xffffff, panda: 0xffffff, koala: 0x90a4ae, kangaroo: 0xd87a38, otter: 0x8d6e63, dolphin: 0x29b6f6, fish: 0xff5722, turtle: 0x43a047, jellyfish: 0xf48fb1 };
    const isSwim = (type === 'dolphin' || type === 'fish' || type === 'otter' || type === 'turtle');
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), clay(cols[type] || 0xff9800));
    if (isSwim) { bd.scale.set(0.8, 0.75, 1.5); bd.position.y = 0.45; }
    else { bd.scale.set(0.95, 1.05, 0.95); bd.position.y = 0.62; }
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), clay(cols[type] || 0xff9800));
    hd.position.set(0, isSwim ? 0.6 : 1.38, isSwim ? 0.68 : 0.1);
    const fc = makeFace(0.88, false, 'cross'); fc.position.set(0, hd.position.y + 0.03, hd.position.z + 0.41);
    g.add(bd, hd, fc);

    if (type === 'rabbit') addEars(0xf8bbd0, 0.13, 0.17, 1.98, 0.1, 0.75, 2.8);
    if (type === 'panda') addEars(0x212121, 0.22, 0.42, 1.78, 0.1);
    if (type === 'koala') addEars(0x78909c, 0.26, 0.46, 1.55, 0.08);
    if (type === 'kangaroo') addEars(0xd87a38, 0.14, 0.22, 1.9, 0.1, 0.7, 2.1);
    if (type === 'otter') addEars(0x6d4c41, 0.12, 0.34, 0.92, 0.62);
  }
  g.userData.animalType = type;
  scene.add(g);
  animals.push({ mesh: g, type, mode, hx: x, hz: z, tx: x, tz: z, mood: 'W', timer: 0, cd: 0, ph: Math.random() * 6 });
  return g;
}

function buildNpcsAndAnimals() {
  const configs = new Array(
    { zone: 'wild', name: '🤠 野生區牛仔導覽員阿獅', intro: '「Yeehaw！我是牛仔阿獅！答完這 4 題，第 1 關閘門就會為你打開喔！」', z: -28, c: 0xd84315, style: 'cowboy' },
    { zone: 'cute', name: '🧸 可愛區玩偶裝飼育員小兔', intro: '「萌萌噠～我穿著小熊玩偶裝陪大家！答完 4 題就能前往海洋館囉！」', z: -63, c: 0x8d6e63, style: 'bear' },
    { zone: 'ocean', name: '🤿 海洋區潛水訓練師海豚哥', intro: '「咕嚕嚕～海洋館最後 4 題來囉！答完就能開往出口大門餵動物啦！」', z: -98, c: 0x0288d1, style: 'diver' }
  );
  configs.forEach(cfg => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 1.4, 12), clay(cfg.c)); b.position.y = 0.7;
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 14), clay(0xffe0b2)); h.position.y = 1.75;
    const f = makeFace(0.85, false, 'cross'); f.position.set(0, 1.78, 0.42);
    const rg = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 20), new THREE.MeshBasicMaterial({ color: 0xffeb3b, side: THREE.DoubleSide }));
    rg.rotation.x = -Math.PI / 2; rg.position.y = 0.08;
    g.add(b, h, f, rg);

    if (cfg.style === 'cowboy') {
      const hat = makeCowboyHat(); hat.position.y = 2.08;
      const grass = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 6), clay(0x7cb342));
      grass.position.set(0.65, 1.1, 0.3); grass.rotation.z = -0.4;
      g.add(hat, grass);
    } else if (cfg.style === 'bear') {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.53, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), clay(0x6d4c41));
      hood.position.y = 1.78; hood.rotation.x = -0.25;
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), clay(0x5d4037)); eL.position.set(-0.38, 2.22, -0.05);
      const eR = eL.clone(); eR.position.x = 0.38;
      g.add(hood, eL, eR);
    } else {
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.24, 0.2), clay(0x00e5ff)); mask.position.set(0, 1.82, 0.44);
      const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.45, 10), clay(0xff9800)); bucket.position.set(0.65, 0.65, 0.2);
      g.add(mask, bucket);
    }
    g.position.set(roadX(cfg.z) + 3.6, 0, cfg.z);
    g.rotation.y = -Math.PI / 2;
    scene.add(g);
    npcs.push({ ...cfg, mesh: g, asked: 0 });
  });

  const w1 = roadX(-20), w2 = roadX(-35);
  addAnimal('lion', w1 + 9.5, -19); addAnimal('lion', w1 + 12.5, -24); addAnimal('lion', w1 + 10, -28);
  addAnimal('elephant', w1 - 10, -22); addAnimal('elephant', w2 - 12, -36);
  addAnimal('giraffe', w2 + 9.5, -31); addAnimal('giraffe', w2 + 13, -35);
  addAnimal('cheetah', w2 + 10, -40); addAnimal('cheetah', w2 - 10, -41);

  const c1 = roadX(-54), c2 = roadX(-70);
  addAnimal('rabbit', c1 + 9, -52); addAnimal('rabbit', c1 + 11.5, -55); addAnimal('rabbit', c1 + 9.5, -58);
  addAnimal('panda', c1 - 9.5, -54); addAnimal('panda', c1 - 12, -59);
  addAnimal('koala', c2 + 9.5, -67); addAnimal('koala', c2 - 9.5, -70);
  addAnimal('kangaroo', c2 + 10, -75); addAnimal('kangaroo', c2 + 13, -78);

  const or = roadX(-98), px = or + 16;
  addAnimal('polarbear', px - 2.5, -89, 'ICE');
  addAnimal('pingu', or + 8.5, -87); addAnimal('pingu', or + 9.2, -91); addAnimal('pingu', or + 8.8, -95);
  addAnimal('otter', px - 4.5, -93, 'WATER'); addAnimal('otter', px - 3.0, -93, 'WATER');
  addAnimal('dolphin', px + 1.5, -97, 'WATER'); addAnimal('dolphin', px + 4.5, -104, 'WATER');
  addAnimal('fish', px - 3, -98, 'WATER'); addAnimal('fish', px + 2, -92, 'WATER');
  addAnimal('turtle', px - 2, -102, 'WATER'); addAnimal('jellyfish', px + 1, -106, 'WATER');

  const exitTypes = new Array('pingu', 'lion', 'panda', 'rabbit');
  new Array(-3.8, -1.3, 1.3, 3.8).forEach((xp, i) => {
    const bk = addAnimal(exitTypes[i], xp, -123, 'LAND');
    bk.userData.blk = true; exitAnimals.push(bk);
  });
}

function showBubble(txt, ms = 4200) {
  const b = document.getElementById('speech-bubble');
  b.innerText = txt; b.style.display = 'block';
  clearTimeout(b._t); b._t = setTimeout(() => b.style.display = 'none', ms);
}

function triggerAnimalVoice(type, isClick = false) {
  const voices = {
    lion: { f: new Array(115, 95, 85), msg: "🦁 獅子大王：吼～～牛仔拿那什麼草，我又不吃素！", fact: "💡【獅子小知識】獅子是唯一群居的貓科動物，公獅脖子上的濃密鬃毛可以保護頸部並展現威嚴喔！" },
    elephant: { f: new Array(320, 480, 560, 520), msg: "🐘 大象：叭～～（甩長鼻子）歡迎來到大草原！", fact: "💡【大象小知識】大象的長鼻子有超過 4 萬條肌肉，既能拔起大樹也能靈巧地撿起地上一顆小花生！" },
    giraffe: { f: new Array(440, 520), msg: "🦒 長頸鹿：脖子長長看得好遠呀～", fact: "💡【長頸鹿小知識】長頸鹿雖然脖子超長，但頸椎骨頭數量跟人類一樣都是 7 節，只是每一節都特別長！" },
    cheetah: { f: new Array(680, 820, 950), msg: "🐆 獵豹：刷！我是陸地上跑最快的選手！", fact: "💡【獵豹小知識】獵豹衝刺時速可達 110 公里，臉上的黑色「淚痕」能幫忙吸收刺眼陽光、看清獵物！" },
    rabbit: { f: new Array(880, 1040, 960), msg: "🐰 小白兔：蹦蹦跳～我有長長的粉紅耳朵喔！", fact: "💡【兔子小知識】兔子的長耳朵裡布滿血管，除了能聽見四面八方的聲音，也是幫身體散熱的大空調！" },
    panda: { f: new Array(520, 460, 520), msg: "🐼 大熊貓：嚼嚼嚼～竹子真好吃！", fact: "💡【大熊貓小知識】大熊貓前掌多長出了一根「偽拇指」，讓牠們能像人類一樣穩穩握住細細的竹子吃飯！" },
    koala: { f: new Array(380, 320), msg: "🐨 無尾熊：哈欠～我每天都要睡 20 小時呢！", fact: "💡【無尾熊小知識】尤加利葉熱量很低又有微毒，所以無尾熊每天要睡 18～20 小時來節省體力消化樹葉！" },
    kangaroo: { f: new Array(620, 740, 620), msg: "🦘 袋鼠媽媽：育兒袋裡暖呼呼的喔！", fact: "💡【袋鼠小知識】剛出生的小袋鼠只有一顆花生米那麼大，會自己爬進媽媽的育兒袋裡喝奶長大！" },
    pingu: { f: new Array(580, 580, 660), msg: "🐧 Pingu企鵝：Noot Noot！搖搖晃晃來歡迎你！", fact: "💡【企鵝小知識】企鵝雖然不會在天上飛，但流線型身體與翅膀讓牠們在海裡像魚雷一樣游得飛快！" },
    polarbear: { f: new Array(150, 130, 110), msg: "🐻‍❄️ 北極熊：吼嗚～站在冰山上吹海風最舒服了！", fact: "💡【北極熊小知識】北極熊的毛其實是透明中空的，裡面的皮膚則是黑色的，能完美吸收太陽熱能保暖！" },
    otter: { f: new Array(760, 880, 760), msg: "🦦 海獺：漂在水面上牽手睡覺最幸福啦！", fact: "💡【海獺小知識】海獺睡覺時會彼此「手牽手」或用海藻纏住身體，才不會被海浪沖散喔！" },
    dolphin: { f: new Array(1200, 1550, 1350, 1700), msg: "🐬 海豚：嗶嗶～看我跳出水面翻跟斗！", fact: "💡【海豚小知識】海豚睡覺時只有「一半的大腦」休息，另一半保持清醒，這樣才能記得浮出水面呼吸！" },
    fish: { f: new Array(950, 1100), msg: "🐠 小丑魚：咕嚕咕嚕～我最喜歡躲在海葵裡！", fact: "💡【小丑魚小知識】小丑魚身上有特殊的黏液保護膜，所以不會被有毒的海葵刺傷，是最佳共生好夥伴！" },
    turtle: { f: new Array(400, 360), msg: "🐢 海龜：慢慢游也能環遊大海喔！", fact: "💡【海龜小知識】母海龜不管游到多遠的海洋，長大產卵時都會靠著地球磁場導航回到自己出生的沙灘！" },
    jellyfish: { f: new Array(1050, 1250, 1050), msg: "🪼 水母：一閃一閃像海裡的粉紅降落傘～", fact: "💡【水母小知識】水母身體有 95% 都是水分，沒有大腦也沒有心臟，已在地球海洋裡生活超過 5 億年！" }
  };
  const v = voices[type] || { f: new Array(750, 850), msg: "🐾 小動物開心地看著你！", fact: "💡【動物小知識】每一種動物都有適應大自然的獨特本領喔！" };
  v.f.forEach((freq, idx) => setTimeout(() => tone(freq, 0.16, 0.12), idx * 130));
  showBubble(isClick ? v.fact : v.msg, isClick ? 5500 : 3200);
}
function animate() {
  requestAnimationFrame(animate);
  const t = Date.now() * 0.004;

  if (parrotGroup && parrotWingL && parrotWingR) {
    parrotWingL.rotation.z = Math.sin(Date.now() * 0.022) * 0.65;
    parrotWingR.rotation.z = -Math.sin(Date.now() * 0.022) * 0.65;
    parrotGroup.position.y = 1.98 + Math.sin(t * 1.9) * 0.11;
    if (gameState === 'PLAY' && Math.random() < 0.0018) {
      const msgs = new Array(
        "🦜 智慧鸚鵡：用滑鼠點一點路邊的動物，就能獲得動物小知識喔！",
        "🦜 智慧鸚鵡：記得要把每一區導覽員的 4 題答完，閘門才會升起喔！",
        "🦜 智慧鸚鵡：你是最棒的小小飼育員，加油加油！",
        "🦜 智慧鸚鵡：抬頭看右上角後照鏡，可以看到你的正臉跟眼睛喔！"
      );
      showBubble(msgs[Math.floor(Math.random() * msgs.length)]);
    }
  }

  stageGates.forEach((sg, idx) => {
    const done = npcs[idx] && npcs[idx].asked >= 4;
    if (done && !sg.open) {
      sg.open = true;
      winTone();
      showBubble("🎉 恭喜通過第 " + (idx + 1) + " 關！前方關卡閘門已升起放行！");
    }
    const targetRot = sg.open ? Math.PI / 2.2 : 0;
    sg.armPivot.rotation.z = THREE.MathUtils.lerp(sg.armPivot.rotation.z, targetRot, 0.08);
  });

  animals.forEach(a => {
    if (a.mesh.userData.blk) return;
    if (a.cd > 0) a.cd--;
    const d = Math.hypot(car.x - a.mesh.position.x, car.z - a.mesh.position.z);

    if (gameState === 'PLAY' && d < 12.5 && a.mood === 'W') {
      a.mood = 'C'; a.timer = 180;
      if (a.cd === 0) {
        triggerAnimalVoice(a.type, false);
        a.cd = 420;
      }
    }

    if (a.mood === 'C' && a.mode === 'LAND') {
      a.timer--;
      const ang = Math.atan2(car.x - a.mesh.position.x, car.z - a.mesh.position.z);
      const nx = a.mesh.position.x + Math.sin(ang) * 0.03;
      const nz = a.mesh.position.z + Math.cos(ang) * 0.03;
      if (Math.abs(nx - roadX(nz)) >= 7.2) {
        a.mesh.position.x = nx; a.mesh.position.z = nz;
      }
      a.mesh.rotation.y = ang;
      if (a.timer <= 0) { a.mood = 'L'; a.timer = 140; }
    } else if (a.mood === 'L' && a.mode === 'LAND') {
      a.timer--;
      const ang = Math.atan2(a.hx - a.mesh.position.x, a.hz - a.mesh.position.z);
      a.mesh.position.x += Math.sin(ang) * 0.035; a.mesh.position.z += Math.cos(ang) * 0.035;
      a.mesh.rotation.y = ang;
      if (a.timer <= 0) a.mood = 'W';
    } else if (a.mode !== 'ICE') {
      if (Math.hypot(a.tx - a.mesh.position.x, a.tz - a.mesh.position.z) < 0.5 || Math.random() < 0.01) {
        const r = a.mode === 'WATER' ? 3.5 : 2.8;
        a.tx = a.hx + THREE.MathUtils.randFloatSpread(r * 2);
        a.tz = a.hz + THREE.MathUtils.randFloatSpread(r * 2);
      }
      const ang = Math.atan2(a.tx - a.mesh.position.x, a.tz - a.mesh.position.z);
      const nx = a.mesh.position.x + Math.sin(ang) * 0.018;
      const nz = a.mesh.position.z + Math.cos(ang) * 0.018;
      if (a.mode === 'WATER' || Math.abs(nx - roadX(nz)) >= 7.2) {
        a.mesh.position.x = nx; a.mesh.position.z = nz;
      }
      a.mesh.rotation.y = ang;
    }

    if (a.type === 'rabbit' || a.type === 'kangaroo' || a.type === 'cheetah') a.mesh.position.y = Math.abs(Math.sin(t * 2.6 + a.ph)) * 0.38;
    else if (a.type === 'dolphin') { a.mesh.position.y = 0.5 + Math.abs(Math.sin(t * 1.5 + a.ph)) * 1.25; a.mesh.rotation.x = Math.cos(t * 1.5 + a.ph) * 0.45; }
    else if (a.mode === 'WATER') a.mesh.position.y = 0.52 + Math.sin(t * 1.8 + a.ph) * 0.1;
    else if (a.mode === 'LAND') a.mesh.rotation.z = Math.sin(t * 2.2 + a.ph) * 0.12;
  });

  for (let i = foodDrops.length - 1; i >= 0; i--) {
    const fd = foodDrops[i]; fd.life--;
    fd.mesh.position.y += fd.vy; fd.vy -= 0.015; fd.mesh.rotation.x += 0.1;
    if (fd.life <= 0) { scene.remove(fd.mesh); foodDrops.splice(i, 1); }
  }

  for (let i = confetti.length - 1; i >= 0; i--) {
    const cf = confetti[i]; cf.life--;
    cf.mesh.position.x += cf.vx; cf.mesh.position.y += cf.vy; cf.mesh.position.z += cf.vz;
    cf.vy -= 0.008; cf.mesh.rotation.x += 0.15; cf.mesh.rotation.y += 0.12;
    if (cf.life <= 0) { scene.remove(cf.mesh); confetti.splice(i, 1); }
  }

  if (gameState === 'DRONE') {
    const droneZ = -65 + Math.sin(t * 0.16) * 62;
    const droneX = Math.cos(t * 0.16) * 26;
    if (camera) {
      camera.position.set(droneX, 56, droneZ + 38);
      camera.lookAt(0, 1.5, droneZ - 16);
    }
  } else if (gameState === 'START') {
    if (camera) { camera.position.set(0, 2.2, 10.6); camera.lookAt(0, 1.55, 7.2); }
  } else if (gameState === 'PLAY') {
    if (!currentQuiz && document.getElementById('feedback-modal').style.display !== 'block') {
      car.speed = THREE.MathUtils.lerp(car.speed, keys.up ? 0.24 : (keys.down ? -0.15 : 0), 0.08);
      car.turn = THREE.MathUtils.lerp(car.turn, (keys.left ? 0.032 : 0) + (keys.right ? -0.032 : 0), 0.15);
      car.yaw += car.turn;
      if (steeringWheel) steeringWheel.rotation.z = car.turn * 24;
      wheels.forEach(w => w.rotation.x -= car.speed * 0.6);

      let nx = car.x - Math.sin(car.yaw) * car.speed;
      let nz = THREE.MathUtils.clamp(car.z - Math.cos(car.yaw) * car.speed, -118, 6);

      for (let sg of stageGates) {
        if (!sg.open && nz < sg.z + 2.2) {
          nz = sg.z + 2.2;
          car.speed = 0;
          if (Math.random() < 0.05) showBubble("🚧 閘門尚未開啟！請先回答完本區導覽員的 4 道題目喔！");
        }
      }

      for (let n of npcs) {
        const distNpc = Math.hypot(nx - n.mesh.position.x, nz - n.mesh.position.z);
        if (n.asked < 4 && distNpc < 6.5 && distNpc > 3.2) {
          const pullX = roadX(n.mesh.position.z) + 0.5;
          const pullZ = n.mesh.position.z + 2.5;
          nx = THREE.MathUtils.lerp(nx, pullX, 0.06);
          nz = THREE.MathUtils.lerp(nz, pullZ, 0.06);
          car.speed *= 0.85;
        }
        if (distNpc < 2.6) {
          const pushAng = Math.atan2(nx - n.mesh.position.x, nz - n.mesh.position.z);
          nx = n.mesh.position.x + Math.sin(pushAng) * 2.6;
          nz = n.mesh.position.z + Math.cos(pushAng) * 2.6;
          car.speed = 0;
        }
      }

      const center = roadX(nz);
      car.x = THREE.MathUtils.clamp(nx, center - 3.6, center + 3.6);
      car.z = nz;
      cartGroup.position.set(car.x, 0, car.z); cartGroup.rotation.y = car.yaw;
    }

    const zl = document.getElementById('hud-zone'), st = document.getElementById('hud-stage');
    if (car.z > -12) { zl.innerText = "動物園大門"; st.innerText = "準備進入第 1 關"; }
    else if (car.z > -45) { zl.innerText = "🦁 野生動物園區"; st.innerText = "第 1 關 (" + npcs[0].asked + "/4 題)"; }
    else if (car.z > -80) { zl.innerText = "🐰 可愛動物園區"; st.innerText = "第 2 關 (" + npcs[1].asked + "/4 題)"; }
    else if (car.z > -114) { zl.innerText = "🐬 海洋動物園區"; st.innerText = "第 3 關 (" + npcs[2].asked + "/4 題)"; }
    else { zl.innerText = "🚪 園區出口大門"; st.innerText = "全部關卡完成！"; }

    activeNpc = null;
    const pb = document.getElementById('interact-prompt');
    for (let n of npcs) {
      if (Math.hypot(car.x - n.mesh.position.x, car.z - n.mesh.position.z) < 6.8 && n.asked < 4) {
        activeNpc = n; pb.style.display = 'block'; pb.innerText = "💬 按 [空白鍵] 與 " + n.name + " 對話 (" + n.asked + "/4)"; break;
      }
    }
    if (!activeNpc && car.z <= -115) { activeNpc = { exit: true }; pb.style.display = 'block'; pb.innerText = "🚪 按 [空白鍵] 讓出口動物爬上車頂吃飼料！"; }
    if (!activeNpc) pb.style.display = 'none';

    exitAnimals.forEach((a, i) => a.position.y = Math.abs(Math.sin(t * 2.5 + i)) * 0.45);

    mirrorCam.position.set(car.x - Math.sin(car.yaw) * 0.85, 2.55, car.z - Math.cos(car.yaw) * 0.85);
    mirrorCam.lookAt(car.x + Math.sin(car.yaw) * 2.5, 2.48, car.z + Math.cos(car.yaw) * 2.5);
    renderer.setRenderTarget(mirrorRT);
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);

    if (!lookOffset.dragging && (keys.up || keys.down)) {
      lookOffset.yaw = THREE.MathUtils.lerp(lookOffset.yaw, 0, 0.08);
      lookOffset.pitch = THREE.MathUtils.lerp(lookOffset.pitch, 0, 0.08);
    }
    const totalYaw = car.yaw + lookOffset.yaw;
    camera.position.set(car.x - Math.sin(car.yaw) * 0.02, 2.26, car.z - Math.cos(car.yaw) * 0.02);
    camera.lookAt(
      car.x - Math.sin(totalYaw) * 11,
      1.58 + lookOffset.pitch * 6,
      car.z - Math.cos(totalYaw) * 11
    );

  } else if (gameState === 'END_EAT' || gameState === 'END') {
    endTimer++;
    if (gameState === 'END_EAT') {
      exitAnimals.forEach((a, i) => {
        a.position.set(car.x + (i - 1.5) * 0.72, 3.05 + Math.abs(Math.sin(t * 4.5 + i)) * 0.35, car.z + 0.65);
        a.rotation.y = Math.PI;
      });
      if (endTimer % 12 === 0 && feedBoxes.length > 0) {
        const bx = feedBoxes.pop(); roofRackGroup.remove(bx);
        const foodCols = new Array(0xd84315, 0xff7043, 0xe53935, 0x7cb342, 0x29b6f6);
        for (let k = 0; k < 4; k++) {
          const fm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), clay(foodCols[(k + endTimer) % 5]));
          fm.position.set(car.x + THREE.MathUtils.randFloatSpread(1.5), 3.35, car.z + 0.55);
          scene.add(fm); foodDrops.push({ mesh: fm, vy: 0.14, life: 45 });
        }
      }
      camera.position.set(car.x, 3.15, car.z - 5.6);
      camera.lookAt(car.x, 2.35, car.z + 0.25);
      if (endTimer > 150) finalizeEnding();
    } else if (feedCount >= 8) {
      if (exitGateBars && exitGateBars.children[0]) exitGateBars.children[0].rotation.y = 1.4;
      if (exitGateBars && exitGateBars.children[1]) exitGateBars.children[1].rotation.y = -1.4;
      car.x = THREE.MathUtils.lerp(car.x, 0, 0.05);
      car.yaw = THREE.MathUtils.lerp(car.yaw, 0, 0.05);
      car.z -= 0.14;
      wheels.forEach(w => w.rotation.x -= 0.12);
      cartGroup.position.set(car.x, 0, car.z); cartGroup.rotation.y = car.yaw;

      exitAnimals.forEach((a, i) => {
        const sideX = i < 2 ? -3.4 - (i * 0.9) : 3.4 + ((i - 2) * 0.9);
        const followZ = Math.max(car.z + (i % 2) * 1.6, -152);
        a.position.set(sideX, Math.abs(Math.sin(t * 3.5 + i)) * 0.45, followZ);
        a.rotation.y = Math.PI;
      });

      if (endTimer % 4 === 0 && car.z > -165) spawnConfetti(car.x, 4.2, car.z);
      const camZ = Math.max(car.z - 5.8, -148);
      camera.position.set(0, 2.85, camZ);
      camera.lookAt(car.x, 2.25, car.z + 0.25);
    } else {
      camera.position.set(car.x - Math.sin(car.yaw) * 5.2, 2.75, car.z - Math.cos(car.yaw) * 5.2);
      camera.lookAt(car.x, 1.65, car.z - 1.2);
    }
  }
  renderer.render(scene, camera);
}

function spawnConfetti(x, y, z) {
  const cols = new Array(0xff5252, 0xffeb3b, 0x69f0ae, 0x40c4ff, 0xe040fb);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), clay(cols[Math.floor(Math.random() * cols.length)]));
    m.position.set(x + THREE.MathUtils.randFloatSpread(2), y, z + THREE.MathUtils.randFloatSpread(2));
    scene.add(m);
    confetti.push({ mesh: m, vx: THREE.MathUtils.randFloatSpread(0.14), vy: THREE.MathUtils.randFloat(0.12, 0.24), vz: THREE.MathUtils.randFloatSpread(0.14), life: 90 });
  }
}

function playConfettiSound() {
  try {
    const c = new (AudioContext || webkitAudioContext)();
    const buf = c.createBuffer(1, c.sampleRate * 0.35, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (c.sampleRate * 0.08));
    const src = c.createBufferSource(); src.buffer = buf;
    src.connect(c.destination); src.start();
  } catch (e) {}
  setTimeout(() => winTone(), 180);
}

function playSadWahSound() {
  const wahs = new Array(440, 392, 349, 261);
  wahs.forEach((f, idx) => {
    setTimeout(() => {
      try {
        const c = new (AudioContext || webkitAudioContext)(), o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, c.currentTime);
        o.frequency.linearRampToValueAtTime(f * 0.78, c.currentTime + 0.32);
        g.gain.value = 0.18; o.connect(g); g.connect(c.destination); o.start();
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.34); o.stop(c.currentTime + 0.34);
      } catch (e) {}
    }, idx * 360);
  });
}

function finalizeEnding() {
  gameState = 'END';
  const et = document.getElementById('end-title'), es = document.getElementById('end-story');
  if (feedCount >= 8) {
    playConfettiSound();
    spawnConfetti(car.x, 4.5, car.z);
    explorerFace.visible = false;
    const expHappy = makeFace(0.95, false, 'happy');
    expHappy.position.set(0, 2.08, 0.45);
    explorerGroup.add(expHappy);

    exitAnimals.forEach(a => { a.children[a.children.length - 1].visible = false; const hf = makeFace(1, false, 'happy'); hf.position.set(0, 1.5, 0.55); a.add(hf); });
    et.style.color = '#2e7d32'; et.innerText = '🎉 闖關成功！彩帶齊放・開進叢林回家囉！';
    es.innerText = "太棒了！動物們跳上車頂把 " + feedCount + " 箱裡的雞肉塊、胡蘿蔔、蘋果、牧草和魚全吃光啦！牠們開心地笑著跟著車子一起歡送你開進叢林回家！";
  } else {
    scene.background = new THREE.Color(0x090d24); scene.fog = new THREE.Fog(0x090d24, 20, 85); hemiLight.intensity = 0.22; dirLight.intensity = 0.15; headlights.forEach(s => s.intensity = 5);
    playSadWahSound();

    explorerFace.visible = false;
    const sadFace = makeFace(0.95, false, 'sad');
    sadFace.position.set(0, 2.08, 0.45);
    explorerGroup.add(sadFace);

    const quiltCols = new Array(0xff80ab, 0x80deea, 0xfff59d, 0xc5e1a5);
    exitAnimals.forEach((a, i) => {
      const gx = car.x + (i - 1.5) * 1.45;
      const gz = car.z - 2.9;
      a.position.set(gx, 0.45, gz);
      a.rotation.set(0, Math.PI, Math.PI / 2);
      const quilt = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 1.35), clay(quiltCols[i % 4]));
      quilt.position.set(gx, 0.58, gz);
      scene.add(quilt);
    });

    et.style.color = '#c62828'; et.innerText = '😭 哇哇哇！沒吃飽・探險家大哭陪動物蓋棉被睡覺啦！';
    es.innerText = "糟糕！車頂只有 " + feedCount + " 箱飼料（還差 " + (8 - feedCount) + " 箱），動物們吃完還是好餓，直接躺在車子前方的地板上蓋起小棉被呼呼大睡，探險家傷心地流下兩行大眼淚，伴隨著搖籃曲一起在動物園過夜囉！";
  }
  document.getElementById('end-overlay').style.display = 'flex';
}

function triggerAction() {
  if (gameState !== 'PLAY' || currentQuiz || !activeNpc || document.getElementById('feedback-modal').style.display === 'block') return;
  if (activeNpc.exit) {
    gameState = 'END_EAT'; endTimer = 0;
    document.getElementById('interact-prompt').style.display = 'none';
    showBubble("🐾 哇！動物們全都爬上車頂搶食雞肉、胡蘿蔔、蘋果和鮮魚啦！", 4000);
    return;
  }

  let pool = questions.filter(q => q.zone === activeNpc.zone && !usedIds.includes(q.id));
  if (!pool.length) pool = questions.filter(q => q.zone === activeNpc.zone);
  currentQuiz = pool[Math.floor(Math.random() * pool.length)]; usedIds.push(currentQuiz.id);

  document.getElementById('quiz-npc-name').innerText = activeNpc.name + "（第 " + (activeNpc.asked + 1) + " / 4 題）";
  document.getElementById('quiz-npc-intro').innerText = activeNpc.intro;
  document.getElementById('quiz-question').innerText = currentQuiz.q;
  document.getElementById('hint-text').style.display = 'none';
  document.getElementById('hint-text').innerText = "🦜 鬥雞眼智慧鸚鵡悄悄說：" + currentQuiz.hint;
  document.getElementById('hint-btn').disabled = hintUsed;

  const od = document.getElementById('options-container'); od.innerHTML = '';
  new Array('A', 'B', 'C', 'D').forEach(o => {
    const b = document.createElement('button'); b.className = 'opt-btn'; b.innerText = "(" + o + ") " + currentQuiz[o];
    b.onclick = () => {
      document.getElementById('quiz-modal').style.display = 'none'; activeNpc.asked++;
      const fr = document.getElementById('fb-result');
      if (o === currentQuiz.ans) {
        feedCount++;
        const bx = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.72), clay(0xd84315));
        const idx = feedBoxes.length, ly = Math.floor(idx / 6), pl = idx % 6;
        bx.position.set(((pl % 3) - 1) * 0.8, 3.22 + ly * 0.52, 0.85 + (Math.floor(pl / 3) - 0.5) * 0.85);
        roofRackGroup.add(bx); feedBoxes.push(bx);
        document.getElementById('hud-feed').innerText = feedCount + " / 12 箱"; winTone();
        fr.style.color = '#2e7d32'; fr.innerText = "⭕ 答對了！獲得 1 箱飼料！（目前 " + feedCount + " 箱）";
      } else {
        tone(180, 0.3); fr.style.color = '#c62828'; fr.innerText = "❌ 答錯了！正確答案是 (" + currentQuiz.ans + ")";
      }
      document.getElementById('fb-explain').innerHTML = "<strong>📖 " + activeNpc.name + "的小百科時間：</strong><br>" + currentQuiz.exp;
      document.getElementById('feedback-modal').style.display = 'block'; currentQuiz = null;
    };
    od.appendChild(b);
  });
  document.getElementById('quiz-modal').style.display = 'block'; tone(600, 0.1);
}

function bindEvents() {
  document.getElementById('to-gear-btn').onclick = () => {
    document.getElementById('drone-overlay').style.display = 'none';
    document.getElementById('start-overlay').style.display = 'flex';
    gameState = 'START';
    winTone();
  };

  document.querySelectorAll('#head-gear-options .gear-btn').forEach(b => b.onclick = () => {
    document.querySelectorAll('#head-gear-options .gear-btn').forEach(x => x.classList.remove('selected')); b.classList.add('selected'); selectedHead = b.dataset.val; updateGear();
  });
  document.querySelectorAll('#hand-gear-options .gear-btn').forEach(b => b.onclick = () => {
    document.querySelectorAll('#hand-gear-options .gear-btn').forEach(x => x.classList.remove('selected')); b.classList.add('selected'); selectedHand = b.dataset.val; updateGear();
  });
  document.getElementById('start-btn').onclick = () => {
    document.getElementById('start-overlay').style.display = 'none';
    document.getElementById('hud').style.display = 'flex';
    document.getElementById('windshield-frame').style.display = 'block';
    document.getElementById('mirror-label').style.display = 'block';
    document.getElementById('drive-tip').style.display = 'block';
    explorerGroup.position.set(0, 0.45, 0.25);
    explorerGroup.rotation.y = Math.PI;
    cartGroup.add(explorerGroup);
    gameState = 'PLAY'; winTone();
    showBubble("🦜 智慧鸚鵡：出發囉！抬頭看看後照鏡裡的自己吧！");
  };
  document.getElementById('bgm-btn').onclick = () => { bgmOn = !bgmOn; document.getElementById('bgm-btn').innerText = bgmOn ? '🎵 音樂：開' : '🔇 音樂：關'; };
  document.getElementById('hint-btn').onclick = () => {
    if (!hintUsed) { hintUsed = true; document.getElementById('hint-text').style.display = 'block'; document.getElementById('hint-btn').disabled = true; tone(880, 0.15); }
  };
  document.getElementById('fb-next-btn').onclick = () => document.getElementById('feedback-modal').style.display = 'none';
  document.getElementById('interact-prompt').onclick = triggerAction;

  const cvs = renderer.domElement;
  let downX = 0, downY = 0;
  cvs.addEventListener('pointerdown', e => {
    lookOffset.dragging = true;
    downX = lookOffset.lastX = e.clientX;
    downY = lookOffset.lastY = e.clientY;
  });
  addEventListener('pointermove', e => {
    if (!lookOffset.dragging || gameState !== 'PLAY') return;
    lookOffset.yaw -= (e.clientX - lookOffset.lastX) * 0.006;
    lookOffset.pitch = THREE.MathUtils.clamp(lookOffset.pitch - (e.clientY - lookOffset.lastY) * 0.004, -0.45, 0.55);
    lookOffset.lastX = e.clientX;
    lookOffset.lastY = e.clientY;
  });
  addEventListener('pointerup', e => {
    lookOffset.dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6 && gameState === 'PLAY') {
      mouse.x = (e.clientX / innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / innerHeight) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(animals.map(a => a.mesh), true);
      if (hits.length > 0) {
        let obj = hits[0].object;
        while (obj && !obj.userData.animalType) obj = obj.parent;
        if (obj && obj.userData.animalType) triggerAnimalVoice(obj.userData.animalType, true);
      }
    }
  });

  addEventListener('keydown', e => {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    if (e.code === 'Space' || e.code === 'Enter') triggerAction();
  });
  addEventListener('keyup', e => {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
    if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  });
}

function playBGM() {
  if (!bgmOn) return;
  const zooMarch = new Array(523, 587, 659, 784, 659, 784, 880, 0, 784, 659, 587, 523, 587, 659, 523, 0);
  const winMarch = new Array(523, 659, 784, 1046, 880, 1046, 1175, 1046, 784, 880, 1046, 0);
  const lullaby = new Array(659, 659, 784, 0, 659, 659, 784, 0, 784, 698, 659, 587, 523, 0, 0, 0);
  let seq = zooMarch;
  if (gameState === 'END') seq = feedCount >= 8 ? winMarch : lullaby;
  const freq = seq[bgmStep % seq.length]; bgmStep++;
  if (freq > 0) tone(freq, gameState === 'END' && feedCount < 8 ? 0.34 : 0.14, 0.045);
}

function tone(f, d, vol = 0.12) {
  try {
    const c = new (AudioContext || webkitAudioContext)(), o = c.createOscillator(), g = c.createGain();
    o.frequency.value = f; g.gain.value = vol; o.connect(g); g.connect(c.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d); o.stop(c.currentTime + d);
  } catch (e) {}
}
function winTone() { tone(523, 0.12); setTimeout(() => tone(659, 0.12), 100); setTimeout(() => tone(784, 0.25), 200); }

init();
