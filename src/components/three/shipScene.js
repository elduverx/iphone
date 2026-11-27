// Nave SOLARION V de NOVA RIFT en tiempo real (three.js, cargado bajo demanda desde NovaShip3D).
// El GLB sale de las mismas mallas procedurales que usa el juego en Apple Vision Pro (MeshForge) y se ensambla con
// las posiciones y la librea de EntityFactory.
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  PMREMGenerator,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  Scene,
  Box3,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const MODEL_URL = '/assets/3d/nova-solarion.glb';

const makeStars = (count = 1800) => {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // cáscara esférica lejana para que las estrellas no atraviesen la nave
    const r = MathUtils.randFloat(18, 60);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(MathUtils.randFloatSpread(2));
    positions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const material = new PointsMaterial({ color: 0xffffff, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false });
  return new Points(geometry, material);
};

export const mountShip = (canvas, { reducedMotion = false, onReady, onError } = {}) => {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (error) {
    onError?.(error);
    return { dispose() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new Scene();
  scene.background = new Color('#04050a');
  const pmrem = new PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;
  scene.environmentIntensity = 0.55;

  scene.add(new HemisphereLight(0x9fb8ff, 0x110805, 0.6));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 5, 4);
  scene.add(key);
  const rimWarm = new DirectionalLight(0xff7a2e, 3.2); // naranja de la marca y de las toberas
  rimWarm.position.set(-5, 1.5, -4);
  scene.add(rimWarm);
  const rimCool = new DirectionalLight(0x3ad7ff, 2.2); // cian de la cabina
  rimCool.position.set(5, -1, -5);
  scene.add(rimCool);

  const stars = makeStars();
  scene.add(stars);

  const camera = new PerspectiveCamera(32, 16 / 9, 0.1, 200);
  camera.position.set(0, 1.25, 5.4);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.55;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = Math.PI / 2 + 0.25;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 0.9;
  canvas.style.touchAction = 'pan-y';
  let resumeTimer;
  controls.addEventListener('start', () => { controls.autoRotate = false; clearTimeout(resumeTimer); });
  controls.addEventListener('end', () => {
    if (reducedMotion) return;
    resumeTimer = setTimeout(() => { controls.autoRotate = true; }, 3500);
  });

  // bloom para el brillo de toberas, emisores y cabina
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.85, 0.55, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const ship = new Group();
  const floatGroup = new Group();
  floatGroup.add(ship);
  scene.add(floatGroup);
  const plasma = [];
  let disposed = false;
  let intro = reducedMotion ? 1 : 0;

  new GLTFLoader().load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      model.traverse((child) => {
        if (child.isMesh && child.material?.name === 'ThrusterPlasma') {
          child.material = child.material.clone();
          plasma.push(child.material);
        }
      });
      // centrada y escalada a 3,2 unidades de largo, vista de tres cuartos con el morro hacia la cámara
      const box = new Box3().setFromObject(model);
      const size = box.getSize(new Vector3());
      model.position.sub(box.getCenter(new Vector3()));
      ship.scale.setScalar(3.2 / Math.max(size.x, size.z, 0.0001));
      ship.rotation.y = -0.55;
      ship.add(model);
      onReady?.();
    },
    undefined,
    (error) => {
      console.warn('[3d] No se pudo cargar la nave:', error);
      onError?.(error);
    },
  );

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement ?? canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.resolution.set(width, height);
    camera.aspect = width / height;
    camera.position.setLength(width / height < 1 ? 7.6 : 5.6);
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement ?? canvas);
  resize();

  let visible = true;
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  visibility.observe(canvas);

  let frame;
  let last = performance.now();
  let time = 0;
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible) return;
    time += delta;
    if (intro < 1 && ship.children.length) {
      // entrada: la nave llega desde el fondo
      intro = Math.min(intro + delta / 1.8, 1);
      const eased = 1 - Math.pow(1 - intro, 3);
      floatGroup.position.z = MathUtils.lerp(-6, 0, eased);
      floatGroup.rotation.y = MathUtils.lerp(-0.9, 0, eased);
    }
    if (!reducedMotion) {
      floatGroup.position.y = Math.sin(time * 1.1) * 0.06;
      floatGroup.rotation.z = Math.sin(time * 0.7) * 0.05;
      floatGroup.rotation.x = Math.sin(time * 0.9) * 0.025;
      stars.rotation.y += delta * 0.01;
      // parpadeo del plasma de las toberas
      plasma.forEach((material, i) => {
        const flicker = 2.6 + Math.sin(time * 23 + i * 1.7) * 0.35 + Math.random() * 0.4;
        material.emissiveIntensity = flicker;
      });
    }
    controls.update();
    composer.render();
  };
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      resizeObserver.disconnect();
      visibility.disconnect();
      controls.dispose();
      scene.traverse((child) => {
        child.geometry?.dispose();
        [].concat(child.material ?? []).forEach((material) => material.dispose());
      });
      composer.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
};
