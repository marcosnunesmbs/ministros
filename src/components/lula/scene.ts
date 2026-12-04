/**
 * Lula técnico de futebol em 2D (Three.js, câmera ortográfica, peças "recortadas").
 * Adaptado do protótipo "Lula Técnico de Futebol 2D": sempre com o agasalho vermelho,
 * fundo transparente e controle de pausa para não gastar bateria fora da tela.
 */
import * as THREE from "three";

export type CoachAction = "makeL" | "wave" | "coach";

export const ACTION_DURATION: Record<CoachAction, number> = { makeL: 2.4, wave: 2.6, coach: 2.8 };

export interface CoachSceneOptions {
  /** Altura visível em unidades do mundo e centro vertical do enquadramento. */
  frustumHeight: number;
  centerY: number;
  /** Menos movimento parado (prefers-reduced-motion). */
  calm?: boolean;
}

export interface CoachScene {
  play(action: CoachAction): void;
  resize(): void;
  setRunning(running: boolean): void;
  dispose(): void;
}

// Agasalho vermelho (o "clássico" do protótipo): é o único usado no site.
const KIT = {
  jacketMain: 0xb91c1c,
  jacketSide: 0x991b1b,
  stripe: 0xf8fafc,
  collar: 0x7f1d1d,
  pants: 0x1e293b,
  pantsStripe: 0xef4444,
  crestBg: 0xf8fafc,
  crestInner: 0xb91c1c,
  shoe: 0x18181b,
  shoeAccent: 0xef4444,
};

type Draw = (s: THREE.Shape) => void;

interface Particle extends THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  userData: {
    vx: number;
    vy: number;
    gravity: number;
    rotSpeed: number;
    life: number;
    maxLife: number;
    phase: number;
  };
}

export function createCoachScene(container: HTMLElement, options: CoachSceneOptions): CoachScene {
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // ---------- Auxiliares de geometria 2D ----------
  function flatMat(color: number, opacity = 1, transparent = false) {
    return track(
      new THREE.MeshBasicMaterial({ color, opacity, transparent: transparent || opacity < 1, side: THREE.DoubleSide }),
    );
  }
  function shapeMesh(draw: Draw, material: THREE.MeshBasicMaterial, z = 0, keep = true) {
    const shape = new THREE.Shape();
    draw(shape);
    const geom = new THREE.ShapeGeometry(shape, 24);
    if (keep) track(geom);
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.z = z;
    return mesh;
  }
  function circleMesh(radius: number, material: THREE.MeshBasicMaterial, z = 0, segments = 32) {
    const mesh = new THREE.Mesh(track(new THREE.CircleGeometry(radius, segments)), material);
    mesh.position.z = z;
    return mesh;
  }
  function ringMesh(innerR: number, outerR: number, material: THREE.MeshBasicMaterial, z = 0, segments = 32, keep = true) {
    const geom = new THREE.RingGeometry(innerR, outerR, segments);
    if (keep) track(geom);
    const mesh = new THREE.Mesh(geom, material);
    mesh.position.z = z;
    return mesh;
  }
  function starShape(size: number, material: THREE.MeshBasicMaterial, z = 0, keep = true) {
    return shapeMesh(
      (s) => {
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? size : size * 0.44;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        s.closePath();
      },
      material,
      z,
      keep,
    );
  }
  const rect = (x0: number, y0: number, x1: number, y1: number): Draw => (s) => {
    s.moveTo(x0, y0);
    s.lineTo(x1, y0);
    s.lineTo(x1, y1);
    s.lineTo(x0, y1);
  };

  // ---------- Cena, câmera e renderer ----------
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.z = 10;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  container.appendChild(renderer.domElement);

  const parts = {} as Record<string, THREE.Object3D>;
  const effectParticles: Particle[] = [];
  const soundWaves: Particle[] = [];

  function buildGroundShadow() {
    const shadow = circleMesh(1.65, flatMat(0x0f172a, 0.18, true), -5.4);
    shadow.scale.set(1.15, 0.2, 1);
    shadow.position.set(0, -3.86, -5.4);
    scene.add(shadow);
  }

  // ---------- Personagem ----------
  function buildCoach() {
    const m = {
      jacketMain: flatMat(KIT.jacketMain),
      jacketSide: flatMat(KIT.jacketSide),
      stripe: flatMat(KIT.stripe),
      collar: flatMat(KIT.collar),
      pants: flatMat(KIT.pants),
      pantsStripe: flatMat(KIT.pantsStripe),
      crestBg: flatMat(KIT.crestBg),
      crestInner: flatMat(KIT.crestInner),
      shoe: flatMat(KIT.shoe),
      shoeAccent: flatMat(KIT.shoeAccent),
      skin: flatMat(0xe8b796),
      skinShadow: flatMat(0xd49d79),
      skinOutline: flatMat(0xb87f5b),
      beardMain: flatMat(0xe2e8f0),
      beardShadow: flatMat(0xcbd5e1),
      hatStraw: flatMat(0xf3e5ab),
      hatStrawShade: flatMat(0xe2cf8d),
      hatRibbon: flatMat(0x18181b),
    };

    const root = new THREE.Group();
    root.position.set(0, -0.45, 0);
    scene.add(root);

    // Pernas e tênis
    const legs = new THREE.Group();
    root.add(legs);
    const leftLeg = shapeMesh(
      (s) => {
        s.moveTo(-0.78, -1.05);
        s.lineTo(-0.06, -1.05);
        s.lineTo(-0.18, -3.05);
        s.lineTo(-0.74, -3.05);
        s.closePath();
      },
      m.pants,
      0.05,
    );
    const rightLeg = shapeMesh(
      (s) => {
        s.moveTo(0.06, -1.05);
        s.lineTo(0.78, -1.05);
        s.lineTo(0.74, -3.05);
        s.lineTo(0.18, -3.05);
        s.closePath();
      },
      m.pants,
      0.05,
    );
    const lPantStripe = shapeMesh(
      (s) => {
        s.moveTo(-0.78, -1.05);
        s.lineTo(-0.69, -1.05);
        s.lineTo(-0.66, -3.05);
        s.lineTo(-0.74, -3.05);
      },
      m.pantsStripe,
      0.06,
    );
    const rPantStripe = shapeMesh(
      (s) => {
        s.moveTo(0.69, -1.05);
        s.lineTo(0.78, -1.05);
        s.lineTo(0.74, -3.05);
        s.lineTo(0.66, -3.05);
      },
      m.pantsStripe,
      0.06,
    );
    const soleMat = flatMat(0xf8fafc);
    function createShoe(x: number) {
      const g = new THREE.Group();
      const body = shapeMesh(
        (s) => {
          s.moveTo(x * 0.16, -3.02);
          s.lineTo(x * 0.76, -3.02);
          s.quadraticCurveTo(x * 1.05, -3.12, x * 1.02, -3.32);
          s.lineTo(x * 0.14, -3.32);
          s.closePath();
        },
        m.shoe,
        0.08,
      );
      const sole = shapeMesh(
        (s) => {
          s.moveTo(x * 0.14, -3.32);
          s.lineTo(x * 1.02, -3.32);
          s.lineTo(x * 1.0, -3.39);
          s.lineTo(x * 0.14, -3.39);
        },
        soleMat,
        0.09,
      );
      const accent = shapeMesh(
        (s) => {
          s.moveTo(x * 0.35, -3.14);
          s.lineTo(x * 0.72, -3.14);
          s.lineTo(x * 0.68, -3.22);
          s.lineTo(x * 0.32, -3.22);
        },
        m.shoeAccent,
        0.09,
      );
      g.add(body, sole, accent);
      return g;
    }
    legs.add(leftLeg, rightLeg, lPantStripe, rPantStripe, createShoe(-1), createShoe(1));

    // Tronco
    const body = new THREE.Group();
    root.add(body);
    parts.bodyGroup = body;
    const torso = shapeMesh(
      (s) => {
        s.moveTo(-0.98, 0.92);
        s.quadraticCurveTo(0, 1.08, 0.98, 0.92);
        s.quadraticCurveTo(1.12, -0.1, 0.92, -1.15);
        s.quadraticCurveTo(0, -1.26, -0.92, -1.15);
        s.quadraticCurveTo(-1.12, -0.1, -0.98, 0.92);
      },
      m.jacketMain,
      0.15,
    );
    const sideL = shapeMesh(
      (s) => {
        s.moveTo(-0.98, 0.88);
        s.lineTo(-0.68, 0.82);
        s.lineTo(-0.64, -1.14);
        s.lineTo(-0.92, -1.12);
        s.closePath();
      },
      m.jacketSide,
      0.17,
    );
    const sideR = shapeMesh(
      (s) => {
        s.moveTo(0.98, 0.88);
        s.lineTo(0.68, 0.82);
        s.lineTo(0.64, -1.14);
        s.lineTo(0.92, -1.12);
        s.closePath();
      },
      m.jacketSide,
      0.17,
    );
    const zipper = shapeMesh(rect(-0.03, 0.98, 0.03, -1.2), flatMat(0xe2e8f0), 0.2);
    const collar = shapeMesh(
      (s) => {
        s.moveTo(-0.52, 0.92);
        s.lineTo(0.52, 0.92);
        s.lineTo(0.45, 1.24);
        s.lineTo(-0.45, 1.24);
        s.closePath();
      },
      m.collar,
      0.21,
    );
    const crest = new THREE.Group();
    crest.position.set(0.44, 0.42, 0.22);
    const shield = shapeMesh(
      (s) => {
        s.moveTo(-0.18, 0.2);
        s.lineTo(0.18, 0.2);
        s.lineTo(0.18, -0.02);
        s.quadraticCurveTo(0, -0.24, -0.18, -0.02);
        s.closePath();
      },
      m.crestBg,
      0,
    );
    const crestStar = starShape(0.09, m.crestInner, 0.01);
    crestStar.position.y = 0.02;
    crest.add(shield, crestStar);
    body.add(torso, sideL, sideR, zipper, collar, crest);

    // Apito
    const whistle = new THREE.Group();
    whistle.position.set(0, 0.95, 0.28);
    body.add(whistle);
    parts.whistleGroup = whistle;
    const cordMat = flatMat(0x1e293b);
    const lanyardL = shapeMesh(
      (s) => {
        s.moveTo(-0.28, 0.15);
        s.lineTo(-0.23, 0.15);
        s.lineTo(0.02, -0.92);
        s.lineTo(-0.03, -0.92);
      },
      cordMat,
      0,
    );
    const lanyardR = shapeMesh(
      (s) => {
        s.moveTo(0.28, 0.15);
        s.lineTo(0.23, 0.15);
        s.lineTo(-0.02, -0.92);
        s.lineTo(0.03, -0.92);
      },
      cordMat,
      0,
    );
    const whistleBody = circleMesh(0.11, flatMat(0xcbd5e1), 0.02, 20);
    whistleBody.position.set(0, -0.98, 0.02);
    const whistleMouth = shapeMesh(rect(0.04, -0.92, 0.22, -1.0), flatMat(0x94a3b8), 0.01);
    const whistleShine = circleMesh(0.035, flatMat(0xffffff, 0.8, true), 0.03, 12);
    whistleShine.position.set(-0.03, -0.95, 0.03);
    whistle.add(lanyardL, lanyardR, whistleBody, whistleMouth, whistleShine);

    function createFinger(x: number, y: number, width: number, length: number, angle = 0, zBase = 0.01) {
      const g = new THREE.Group();
      g.position.set(x, y, zBase);
      g.rotation.z = angle;
      const hw = width / 2;
      const pad = 0.016;
      const outline = shapeMesh(
        (s) => {
          s.moveTo(-hw - pad, 0);
          s.lineTo(hw + pad, 0);
          s.lineTo(hw + pad, length);
          s.quadraticCurveTo(0, length + hw + pad * 2, -hw - pad, length);
          s.closePath();
        },
        m.skinOutline,
        -0.005,
      );
      const fingerBody = shapeMesh(
        (s) => {
          s.moveTo(-hw, 0);
          s.lineTo(hw, 0);
          s.lineTo(hw, length);
          s.quadraticCurveTo(0, length + hw, -hw, length);
          s.closePath();
        },
        m.skin,
        0,
      );
      g.add(outline, fingerBody);
      return g;
    }

    // Braço esquerdo do personagem (lado direito da tela): mão de 4 dedos, dá tchau
    const leftArm = new THREE.Group();
    leftArm.position.set(0.96, 0.78, 0.35);
    body.add(leftArm);
    parts.leftArmGroup = leftArm;
    leftArm.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.12, 0.16);
          s.lineTo(0.26, 0.12);
          s.lineTo(0.52, -1.18);
          s.lineTo(0.08, -1.24);
          s.closePath();
        },
        m.jacketMain,
        0,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(0.14, 0.14);
          s.lineTo(0.22, 0.12);
          s.lineTo(0.48, -1.18);
          s.lineTo(0.4, -1.19);
        },
        m.stripe,
        0.01,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(0.08, -1.14);
          s.lineTo(0.52, -1.08);
          s.lineTo(0.52, -1.22);
          s.lineTo(0.08, -1.26);
        },
        m.collar,
        0.02,
      ),
    );
    const leftHandPivot = new THREE.Group();
    leftHandPivot.position.set(0.3, -1.34, 0.06);
    leftArm.add(leftHandPivot);
    parts.leftHandPivot = leftHandPivot;
    const leftHand = new THREE.Group();
    leftHand.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.2, -0.18);
          s.lineTo(0.13, -0.18);
          s.quadraticCurveTo(0.23, -0.05, 0.19, 0.14);
          s.lineTo(-0.19, 0.14);
          s.quadraticCurveTo(-0.24, -0.02, -0.2, -0.18);
        },
        m.skinOutline,
        -0.008,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.18, -0.16);
          s.lineTo(0.11, -0.16);
          s.quadraticCurveTo(0.2, -0.04, 0.16, 0.12);
          s.lineTo(-0.17, 0.12);
          s.quadraticCurveTo(-0.21, -0.02, -0.18, -0.16);
        },
        m.skin,
        0,
      ),
      createFinger(-0.15, -0.05, 0.09, 0.24, 0.95, 0.01),
      createFinger(-0.11, 0.1, 0.082, 0.3, 0.12, 0.01),
      createFinger(-0.01, 0.11, 0.084, 0.34, 0.0, 0.012),
      createFinger(0.09, 0.09, 0.08, 0.28, -0.14, 0.01),
    );
    leftHand.rotation.z = Math.PI;
    leftHandPivot.add(leftHand);

    // Braço direito do personagem (lado esquerdo da tela): faz o "L" e segura a prancheta
    const rightArm = new THREE.Group();
    rightArm.position.set(-0.96, 0.78, 0.35);
    body.add(rightArm);
    parts.rightArmGroup = rightArm;
    rightArm.add(
      shapeMesh(
        (s) => {
          s.moveTo(0.12, 0.16);
          s.lineTo(-0.26, 0.12);
          s.lineTo(-0.52, -1.18);
          s.lineTo(-0.08, -1.24);
          s.closePath();
        },
        m.jacketMain,
        0,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.14, 0.14);
          s.lineTo(-0.22, 0.12);
          s.lineTo(-0.48, -1.18);
          s.lineTo(-0.4, -1.19);
        },
        m.stripe,
        0.01,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.08, -1.14);
          s.lineTo(-0.52, -1.08);
          s.lineTo(-0.52, -1.22);
          s.lineTo(-0.08, -1.26);
        },
        m.collar,
        0.02,
      ),
    );

    // Prancheta tática
    const board = new THREE.Group();
    board.position.set(-0.48, -1.12, 0.03);
    board.rotation.z = 0.25;
    const white85 = flatMat(0xffffff, 0.85, true);
    const midCircle = ringMesh(0.11, 0.13, white85, 0.02, 24);
    midCircle.position.y = -0.015;
    const yellow = flatMat(0xfacc15);
    for (const [ox, oy] of [
      [-0.22, 0.28],
      [0.22, 0.25],
      [0, -0.25],
    ]) {
      const o = ringMesh(0.04, 0.065, yellow, 0.03, 16);
      o.position.set(ox, oy, 0.03);
      board.add(o);
    }
    const whiteSolid = flatMat(0xffffff);
    for (const [xx, xy] of [
      [-0.2, -0.32],
      [0.24, -0.28],
    ]) {
      const x1 = shapeMesh(rect(-0.06, -0.015, 0.06, 0.015), whiteSolid, 0.03);
      x1.position.set(xx, xy, 0.03);
      x1.rotation.z = Math.PI / 4;
      const x2 = x1.clone();
      x2.rotation.z = -Math.PI / 4;
      board.add(x1, x2);
    }
    board.add(
      shapeMesh(rect(-0.55, -0.72, 0.55, 0.72), flatMat(0x1e293b), 0),
      shapeMesh(rect(-0.2, 0.64, 0.2, 0.78), flatMat(0x94a3b8), 0.02),
      shapeMesh(rect(-0.46, -0.62, 0.46, 0.56), flatMat(0x15803d), 0.01),
      shapeMesh(rect(-0.44, -0.03, 0.44, 0.0), white85, 0.02),
      midCircle,
    );
    board.visible = false;
    parts.clipboardGroup = board;
    rightArm.add(board);

    const rightHandPivot = new THREE.Group();
    rightHandPivot.position.set(-0.3, -1.34, 0.09);
    rightArm.add(rightHandPivot);
    parts.rightHandPivot = rightHandPivot;

    const handOpen = new THREE.Group();
    handOpen.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.22, -0.18);
          s.lineTo(0.2, -0.18);
          s.quadraticCurveTo(0.24, -0.02, 0.19, 0.14);
          s.lineTo(-0.21, 0.14);
          s.quadraticCurveTo(-0.26, -0.02, -0.22, -0.18);
        },
        m.skinOutline,
        -0.008,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.2, -0.16);
          s.lineTo(0.18, -0.16);
          s.quadraticCurveTo(0.21, -0.02, 0.17, 0.12);
          s.lineTo(-0.19, 0.12);
          s.quadraticCurveTo(-0.23, -0.02, -0.2, -0.16);
        },
        m.skin,
        0,
      ),
      createFinger(0.15, -0.05, 0.09, 0.24, -0.95, 0.01),
      createFinger(0.12, 0.1, 0.078, 0.3, -0.12, 0.01),
      createFinger(0.03, 0.11, 0.08, 0.34, 0.0, 0.012),
      createFinger(-0.06, 0.1, 0.078, 0.3, 0.12, 0.01),
      createFinger(-0.15, 0.07, 0.07, 0.23, 0.26, 0.01),
    );
    handOpen.rotation.z = Math.PI;
    rightHandPivot.add(handOpen);
    parts.rightHandOpen = handOpen;

    // Mão fazendo o "L"
    const handL = new THREE.Group();
    for (const [idx, fx] of [-0.01, -0.1, -0.18].entries()) {
      const h = idx === 2 ? 0.14 : 0.17;
      handL.add(
        shapeMesh(
          (s) => {
            s.moveTo(fx - 0.044, -0.06);
            s.lineTo(fx + 0.044, -0.06);
            s.lineTo(fx + 0.044, -0.06 + h);
            s.lineTo(fx - 0.044, -0.06 + h);
            s.closePath();
          },
          m.skinOutline,
          0.018,
        ),
        shapeMesh(
          (s) => {
            s.moveTo(fx - 0.032, -0.048);
            s.lineTo(fx + 0.032, -0.048);
            s.lineTo(fx + 0.032, -0.06 + h - 0.012);
            s.lineTo(fx - 0.032, -0.06 + h - 0.012);
            s.closePath();
          },
          m.skinShadow,
          0.022,
        ),
      );
    }
    handL.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.22, -0.18);
          s.lineTo(0.16, -0.18);
          s.lineTo(0.16, 0.16);
          s.lineTo(-0.22, 0.16);
          s.closePath();
        },
        m.skinOutline,
        -0.008,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.2, -0.16);
          s.lineTo(0.14, -0.16);
          s.lineTo(0.14, 0.14);
          s.lineTo(-0.2, 0.14);
          s.closePath();
        },
        m.skin,
        0,
      ),
      createFinger(0.08, 0.1, 0.095, 0.44, 0, 0.015),
      createFinger(0.1, -0.09, 0.095, 0.38, -Math.PI / 2, 0.015),
    );
    handL.visible = false;
    rightHandPivot.add(handL);
    parts.rightHandL = handL;

    // Cabeça
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0.5);
    body.add(head);
    parts.headGroup = head;
    head.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.28, -0.45);
          s.lineTo(0.28, -0.45);
          s.lineTo(0.26, -0.78);
          s.lineTo(-0.26, -0.78);
        },
        m.skinShadow,
        -0.1,
      ),
    );
    for (const side of [-1, 1]) {
      head.add(
        shapeMesh(
          (s) => {
            s.moveTo(side * 0.62, 0.32);
            s.quadraticCurveTo(side * 0.78, 0.1, side * 0.68, -0.12);
            s.lineTo(side * 0.56, -0.05);
            s.closePath();
          },
          m.beardShadow,
          -0.04,
        ),
      );
      const ear = circleMesh(0.16, m.skinShadow, -0.06);
      ear.position.set(side * 0.66, 0.02, -0.06);
      head.add(ear);
    }
    const face = circleMesh(0.68, m.skin, 0);
    face.scale.set(0.98, 1.04, 1);
    head.add(face);

    const eyes = new THREE.Group();
    eyes.position.set(0, 0.14, 0.08);
    head.add(eyes);
    parts.eyesGroup = eyes;
    const sclera = flatMat(0xffffff);
    const irisMat = flatMat(0x3f2e21);
    const pupilMat = flatMat(0x0f172a);
    function createEye(x: number) {
      const c = new THREE.Group();
      c.position.set(x, 0, 0);
      const iris = circleMesh(0.068, irisMat, 0.015);
      const pupil = circleMesh(0.036, pupilMat, 0.025);
      const glint = circleMesh(0.02, sclera, 0.035);
      glint.position.set(0.024, 0.024, 0.035);
      iris.add(pupil, glint);
      c.add(circleMesh(0.125, sclera, 0), iris);
      eyes.add(c);
      return iris;
    }
    parts.leftPupil = createEye(-0.23);
    parts.rightPupil = createEye(0.23);

    for (const side of [-1, 1]) {
      head.add(
        shapeMesh(
          (s) => {
            s.moveTo(side * 0.39, 0.32);
            s.quadraticCurveTo(side * 0.23, 0.42, side * 0.08, 0.34);
            s.quadraticCurveTo(side * 0.23, 0.3, side * 0.39, 0.27);
          },
          m.beardShadow,
          0.14,
        ),
      );
    }
    head.add(
      shapeMesh(
        (s) => {
          s.moveTo(0, 0.12);
          s.quadraticCurveTo(0.12, -0.05, 0.09, -0.12);
          s.quadraticCurveTo(0, -0.17, -0.09, -0.12);
          s.quadraticCurveTo(-0.12, -0.05, 0, 0.12);
        },
        m.skinShadow,
        0.12,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.62, -0.06);
          s.quadraticCurveTo(-0.62, -0.58, 0, -0.78);
          s.quadraticCurveTo(0.62, -0.58, 0.62, -0.06);
          s.quadraticCurveTo(0.46, -0.22, 0, -0.24);
          s.quadraticCurveTo(-0.46, -0.22, -0.62, -0.06);
        },
        m.beardMain,
        0.06,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(0, -0.12);
          s.quadraticCurveTo(0.24, -0.08, 0.44, -0.24);
          s.quadraticCurveTo(0.22, -0.3, 0, -0.22);
          s.quadraticCurveTo(-0.22, -0.3, -0.44, -0.24);
          s.quadraticCurveTo(-0.24, -0.08, 0, -0.12);
        },
        m.beardShadow,
        0.13,
      ),
    );

    const smile = new THREE.Group();
    smile.position.set(0, -0.3, 0.15);
    head.add(smile);
    const smileCalm = shapeMesh(
      (s) => {
        s.moveTo(-0.22, 0.02);
        s.quadraticCurveTo(0, -0.12, 0.22, 0.02);
        s.quadraticCurveTo(0, -0.04, -0.22, 0.02);
      },
      flatMat(0x7c2d12),
      0,
    );
    const smileOpen = new THREE.Group();
    smileOpen.add(
      shapeMesh(
        (s) => {
          s.moveTo(-0.26, 0.04);
          s.lineTo(0.26, 0.04);
          s.quadraticCurveTo(0, -0.24, -0.26, 0.04);
        },
        flatMat(0x7f1d1d),
        0,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.22, 0.03);
          s.lineTo(0.22, 0.03);
          s.lineTo(0.18, -0.04);
          s.lineTo(-0.18, -0.04);
        },
        flatMat(0xffffff),
        0.01,
      ),
    );
    smileOpen.visible = false;
    smile.add(smileCalm, smileOpen);
    parts.smileCalm = smileCalm;
    parts.smileOpen = smileOpen;

    // Chapéu panamá
    const hat = new THREE.Group();
    hat.position.set(0, 0.48, 0.22);
    head.add(hat);
    parts.hatGroup = hat;
    hat.add(
      shapeMesh(
        (s) => {
          s.moveTo(-1.26, 0.04);
          s.quadraticCurveTo(0, -0.18, 1.26, 0.04);
          s.quadraticCurveTo(1.12, 0.22, 0, 0.18);
          s.quadraticCurveTo(-1.12, 0.22, -1.26, 0.04);
        },
        m.hatStrawShade,
        0,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.74, 0.06);
          s.quadraticCurveTo(-0.68, 0.72, -0.34, 0.86);
          s.quadraticCurveTo(0, 0.78, 0.34, 0.86);
          s.quadraticCurveTo(0.68, 0.72, 0.74, 0.06);
          s.closePath();
        },
        m.hatStraw,
        0.02,
      ),
      shapeMesh(
        (s) => {
          s.moveTo(-0.73, 0.08);
          s.quadraticCurveTo(0, 0.02, 0.73, 0.08);
          s.lineTo(0.71, 0.26);
          s.quadraticCurveTo(0, 0.2, -0.71, 0.26);
          s.closePath();
        },
        m.hatRibbon,
        0.04,
      ),
    );
  }

  // ---------- Efeitos ----------
  const CONFETTI = [0xfacc15, 0x34d399, 0x38bdf8, 0xfef08a, 0xffffff, 0xf87171];

  function spawnConfetti(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      // Materiais e geometrias dos efeitos são descartados quando a partícula some.
      const mat = new THREE.MeshBasicMaterial({
        color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
      });
      const mesh = (
        Math.random() > 0.45 ? starShape(0.07 + Math.random() * 0.06, mat, 1.8, false) : shapeMesh(rect(-0.06, -0.035, 0.06, 0.035), mat, 1.8, false)
      ) as unknown as Particle;
      mesh.position.set(x, y, 1.8);
      const angle = Math.PI * 0.15 + Math.random() * Math.PI * 0.7;
      const speed = 2.2 + Math.random() * 4.2;
      mesh.userData = {
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1) * 0.8 + (Math.random() - 0.5) * 2.5,
        vy: Math.sin(angle) * speed + 1.2,
        gravity: -4.2,
        rotSpeed: (Math.random() - 0.5) * 8,
        life: 0,
        maxLife: 1.2 + Math.random() * 0.8,
        phase: 0,
      };
      scene.add(mesh);
      effectParticles.push(mesh);
    }
  }

  function spawnWhistleWave() {
    const pos = new THREE.Vector3();
    parts.headGroup.getWorldPosition(pos);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const wave = ringMesh(0.12, 0.2, mat, 1.7, 32, false) as unknown as Particle;
    wave.position.set(pos.x + 0.15, pos.y - 0.32, 1.7);
    wave.userData = { life: 0, maxLife: 0.75, vx: 0, vy: 0, gravity: 0, rotSpeed: 0, phase: 0 };
    scene.add(wave);
    soundWaves.push(wave);
  }

  function removeParticle(list: Particle[], i: number) {
    const p = list[i];
    scene.remove(p);
    p.geometry.dispose();
    p.material.dispose();
    list.splice(i, 1);
  }

  // ---------- Estado e ações ----------
  const state = {
    mouse: new THREE.Vector2(),
    targetMouse: new THREE.Vector2(),
    blinkTimer: 2.5,
    isBlinking: false,
    blinkProgress: 0,
    action: "idle" as CoachAction | "idle",
    actionTime: 0,
    actionDuration: 0,
    whistleWaveTimer: 0,
  };
  let confettiTimer: ReturnType<typeof setTimeout> | null = null;

  function setSmileOpen(open: boolean) {
    parts.smileCalm.visible = !open;
    parts.smileOpen.visible = open;
  }

  function play(action: CoachAction) {
    state.action = action;
    state.actionTime = 0;
    state.actionDuration = ACTION_DURATION[action];
    state.whistleWaveTimer = 0;
    parts.rightHandOpen.visible = action !== "makeL";
    parts.rightHandL.visible = action === "makeL";
    parts.clipboardGroup.visible = action === "coach";
    setSmileOpen(action === "makeL" || action === "wave");
    if (action === "makeL") {
      if (confettiTimer) clearTimeout(confettiTimer);
      confettiTimer = setTimeout(() => {
        const pos = new THREE.Vector3();
        parts.rightHandPivot.getWorldPosition(pos);
        spawnConfetti(pos.x, pos.y + 0.25, 28);
      }, 260);
    }
    setRunning(true);
  }

  // ---------- Loop ----------
  const idle = options.calm ? 0 : 1;
  let last = performance.now();
  let elapsed = 0;
  let frame = 0;
  let running = false;

  const lerpRot = (o: THREE.Object3D, target: number, k: number) => {
    o.rotation.z += (target - o.rotation.z) * k;
  };

  function tick() {
    frame = requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    const t = elapsed;

    state.mouse.lerp(state.targetMouse, 0.12);
    const px = THREE.MathUtils.clamp(state.mouse.x * 0.05, -0.04, 0.04);
    const py = THREE.MathUtils.clamp(state.mouse.y * 0.04, -0.032, 0.032);
    parts.leftPupil.position.set(px, py, 0.015);
    parts.rightPupil.position.set(px, py, 0.015);

    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0 && !state.isBlinking) {
      state.isBlinking = true;
      state.blinkProgress = 0;
    }
    if (state.isBlinking) {
      state.blinkProgress += dt * 9;
      parts.eyesGroup.scale.y = Math.max(0.08, Math.abs(Math.cos(state.blinkProgress * Math.PI)));
      if (state.blinkProgress >= 1) {
        state.isBlinking = false;
        parts.eyesGroup.scale.y = 1;
        state.blinkTimer = 2.4 + Math.random() * 3.2;
      }
    }

    parts.bodyGroup.position.y = Math.sin(t * 2.1) * 0.055 * idle;
    parts.whistleGroup.rotation.z = Math.sin(t * 1.9 + 0.4) * 0.06 * idle;
    let headZ = Math.sin(t * 1.2) * 0.025 * idle;
    let hatY = 0.48 + Math.sin(t * 2.1 - 0.5) * 0.02 * idle;
    let hatZ = Math.sin(t * 1.2 - 0.3) * 0.02 * idle;
    let leftArmZ = Math.sin(t * 1.6) * 0.03 * idle;
    let leftHandZ = 0;
    let rightArmZ = -Math.sin(t * 1.6) * 0.03 * idle;
    let rightHandZ = 0;
    let whistleY = 0.95;

    if (state.action !== "idle") {
      state.actionTime += dt;
      const p = Math.min(1, state.actionTime / state.actionDuration);
      const edge = state.action === "makeL" ? 0.18 : 0.15;
      const env = p < edge ? p / edge : p > 1 - edge ? (1 - p) / edge : 1;
      const ease = env * env * (3 - 2 * env);

      if (state.action === "makeL") {
        rightArmZ = -ease * 2.55;
        rightHandZ = -rightArmZ;
        headZ = ease * 0.09;
        hatY = 0.48 + ease * 0.04;
      } else if (state.action === "wave") {
        const osc = Math.sin(state.actionTime * 11) * 0.28 * ease;
        leftArmZ = ease * 2.35 + osc;
        leftHandZ = osc * 0.55;
        headZ = Math.sin(state.actionTime * 5.5) * 0.06 * ease;
        hatZ = -headZ * 0.8;
      } else {
        rightArmZ = -ease * 1.45 + Math.sin(state.actionTime * 6) * 0.08 * ease;
        leftArmZ = ease * 0.85 + Math.sin(state.actionTime * 8) * 0.15 * ease;
        whistleY = 0.95 + ease * 1.45;
        headZ = ease * 0.05;
        if (p > 0.15 && p < 0.82) {
          state.whistleWaveTimer += dt;
          if (state.whistleWaveTimer > 0.28) {
            state.whistleWaveTimer = 0;
            spawnWhistleWave();
          }
        }
      }

      if (p >= 1) {
        state.action = "idle";
        parts.rightHandOpen.visible = true;
        parts.rightHandL.visible = false;
        parts.clipboardGroup.visible = false;
        setSmileOpen(false);
      }
    }

    lerpRot(parts.leftArmGroup, leftArmZ, 0.18);
    lerpRot(parts.leftHandPivot, leftHandZ, 0.2);
    lerpRot(parts.rightArmGroup, rightArmZ, 0.18);
    lerpRot(parts.rightHandPivot, rightHandZ, 0.2);
    lerpRot(parts.headGroup, headZ, 0.14);
    parts.hatGroup.position.y += (hatY - parts.hatGroup.position.y) * 0.14;
    lerpRot(parts.hatGroup, hatZ, 0.14);
    parts.whistleGroup.position.y += (whistleY - parts.whistleGroup.position.y) * 0.18;

    for (let i = effectParticles.length - 1; i >= 0; i--) {
      const ep = effectParticles[i];
      const d = ep.userData;
      d.life += dt;
      d.vy += d.gravity * dt;
      ep.position.x += d.vx * dt;
      ep.position.y += d.vy * dt;
      ep.rotation.z += d.rotSpeed * dt;
      const ratio = 1 - d.life / d.maxLife;
      ep.material.opacity = Math.max(0, ratio);
      if (ratio <= 0) removeParticle(effectParticles, i);
    }

    for (let i = soundWaves.length - 1; i >= 0; i--) {
      const sw = soundWaves[i];
      sw.userData.life += dt;
      const ratio = sw.userData.life / sw.userData.maxLife;
      sw.scale.setScalar(1 + ratio * 7.5);
      sw.material.opacity = Math.max(0, (1 - ratio) * 0.85);
      if (ratio >= 1) removeParticle(soundWaves, i);
    }

    renderer.render(scene, camera);
  }

  function setRunning(next: boolean) {
    if (next === running) return;
    running = next;
    if (running) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else {
      cancelAnimationFrame(frame);
    }
  }

  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    const aspect = w / h;
    // Telas muito estreitas: aumenta a altura visível para o corpo e os braços caberem.
    const fh = aspect < 0.62 ? options.frustumHeight * (0.62 / aspect) : options.frustumHeight;
    const fw = fh * aspect;
    camera.left = -fw / 2;
    camera.right = fw / 2;
    camera.top = options.centerY + fh / 2;
    camera.bottom = options.centerY - fh / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!running) renderer.render(scene, camera);
  }

  function onPointer(clientX: number, clientY: number) {
    // Olhos seguem o ponteiro em relação ao próprio personagem.
    const r = container.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height * 0.3;
    state.targetMouse.set(
      THREE.MathUtils.clamp((clientX - cx) / (window.innerWidth / 2), -1, 1),
      THREE.MathUtils.clamp(-(clientY - cy) / (window.innerHeight / 2), -1, 1),
    );
  }
  const onMouseMove = (e: MouseEvent) => onPointer(e.clientX, e.clientY);
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 0) onPointer(e.touches[0].clientX, e.touches[0].clientY);
  };

  buildGroundShadow();
  buildCoach();
  resize();
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("touchmove", onTouchMove, { passive: true });

  return {
    play,
    resize,
    setRunning,
    dispose() {
      setRunning(false);
      if (confettiTimer) clearTimeout(confettiTimer);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      for (let i = effectParticles.length - 1; i >= 0; i--) removeParticle(effectParticles, i);
      for (let i = soundWaves.length - 1; i >= 0; i--) removeParticle(soundWaves, i);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
