// Escena 3D del iPhone (three.js puro, sin React Three Fiber): se importa bajo demanda desde AppsInHand cuando la
// sección entra en pantalla, para no cargar three.js en el resto de la web.
// Modelo: "Apple iPhone 15 Pro Max Black" de polyman (Sketchfab), CC BY 4.0. El crédito se muestra junto al lienzo.
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  Color,
  DirectionalLight,
  Group,
  MathUtils,
  MeshBasicMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const MODEL_URL = '/assets/3d/iphone.glb';
// el modelo viene comprimido con Draco; el decodificador (wasm) se sirve desde la propia web
const DRACO_PATH = '/assets/3d/draco/';
// nombres del modelo: la pantalla y los materiales que no cambian con el color del titanio (cristal, cámara, logo…)
const SCREEN_NODE = 'xXDHkMplTIDAXLN';
const SCREEN_MATERIAL = 'pIJKfZsazmcpEiU';
// el modelo mira hacia -Z: girado 180° deja la pantalla de frente a la cámara
const FRONT = Math.PI;
const FIXED_MATERIALS = new Set(['zFdeDaGNRwzccye', 'ujsvqBWRMnqdwPx', 'hUlRcbieVuIiOXG', 'jlzuBkUzuJqgiAK', 'xNrofRCqOXXHVZt']);

export const mountPhone = (canvas, { screen, color, reducedMotion = false, onReady, onError } = {}) => {
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    onError?.(error);
    return { setScreen() {}, setColor() {}, dispose() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTexture;

  scene.add(new AmbientLight(0xffffff, 0.35));
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 4, 5);
  scene.add(key);
  // contraluz cálido, el naranja de la marca
  const rim = new DirectionalLight(0xff8a3d, 1.6);
  rim.position.set(-4, 1, -3);
  scene.add(rim);

  const camera = new PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 5.4);

  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.6;
  controls.minPolarAngle = Math.PI / 2 - 0.45;
  controls.maxPolarAngle = Math.PI / 2 + 0.45;
  controls.autoRotate = !reducedMotion;
  controls.autoRotateSpeed = 1.4;
  // OrbitControls bloquea el scroll táctil (touch-action: none); así el deslizamiento vertical sigue moviendo la página
  canvas.style.touchAction = 'pan-y';
  // al soltar, vuelve a girar solo pasados unos segundos
  let resumeTimer;
  controls.addEventListener('start', () => {
    controls.autoRotate = false;
    clearTimeout(resumeTimer);
  });
  controls.addEventListener('end', () => {
    if (reducedMotion) return;
    resumeTimer = setTimeout(() => { controls.autoRotate = true; }, 3500);
  });

  const holder = new Group();
  scene.add(holder);

  const textureLoader = new TextureLoader();
  let screenMaterial;
  let bodyMaterials = [];
  let currentColor = color;
  let disposed = false;
  let intro = reducedMotion ? 1 : 0;

  const loadScreen = (url) => {
    if (!url) return;
    textureLoader.load(url, (texture) => {
      if (disposed) return texture.dispose();
      texture.colorSpace = SRGBColorSpace;
      // las UV de la pantalla de este modelo esperan la imagen volteada en vertical (al revés que el resto del glTF)
      texture.flipY = true;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const old = screenMaterial?.map;
      if (screenMaterial) {
        screenMaterial.map = texture;
        screenMaterial.needsUpdate = true;
      }
      old?.dispose();
    });
  };

  const applyColor = (hex) => {
    currentColor = hex;
    bodyMaterials.forEach((material) => {
      material.color = new Color(hex);
      material.needsUpdate = true;
    });
  };

  const draco = new DRACOLoader().setDecoderPath(DRACO_PATH).setDecoderConfig({ type: 'wasm' });
  new GLTFLoader().setDRACOLoader(draco).load(
    MODEL_URL,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      const materials = new Set();
      model.traverse((child) => {
        if (!child.isMesh) return;
        if (child.name === SCREEN_NODE || child.material?.name === SCREEN_MATERIAL) {
          // pantalla encendida: sin luz ni tone mapping, con los colores reales de la captura
          screenMaterial = new MeshBasicMaterial({ toneMapped: false });
          child.material = screenMaterial;
          return;
        }
        materials.add(child.material);
      });
      bodyMaterials = [...materials].filter((material) => material && !FIXED_MATERIALS.has(material.name));
      if (currentColor) applyColor(currentColor);
      loadScreen(screen);

      // centra el modelo y lo escala a 2 unidades de alto
      const box = new Box3().setFromObject(model);
      const size = box.getSize(new Vector3());
      const center = box.getCenter(new Vector3());
      model.position.sub(center);
      holder.scale.setScalar(2 / Math.max(size.y, 0.0001));
      holder.rotation.y = reducedMotion ? FRONT : FRONT - Math.PI * 0.9;
      holder.add(model);
      onReady?.();
    },
    undefined,
    (error) => {
      console.warn('[3d] No se pudo cargar el iPhone:', error);
      onError?.(error);
    },
  );

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement ?? canvas;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // en pantallas estrechas se aleja la cámara para que quepa el teléfono entero
    camera.position.setLength(width / height < 0.8 ? 6.6 : 5.4);
    camera.updateProjectionMatrix();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas.parentElement ?? canvas);
  resize();

  // solo se dibuja cuando el lienzo está en pantalla
  let visible = true;
  const visibility = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  visibility.observe(canvas);

  let frame;
  let last = performance.now();
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!visible) return;
    if (intro < 1 && holder.children.length) {
      // entrada: el teléfono llega girando desde atrás
      intro = Math.min(intro + delta / 1.6, 1);
      const eased = 1 - Math.pow(1 - intro, 3);
      holder.rotation.y = MathUtils.lerp(FRONT - Math.PI * 0.9, FRONT, eased);
      holder.position.y = MathUtils.lerp(-0.4, 0, eased);
    }
    controls.update();
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(tick);

  return {
    setScreen: loadScreen,
    setColor: applyColor,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(resumeTimer);
      resizeObserver.disconnect();
      visibility.disconnect();
      controls.dispose();
      scene.traverse((child) => {
        if (!child.isMesh) return;
        child.geometry?.dispose();
        [].concat(child.material).forEach((material) => {
          material?.map?.dispose();
          material?.dispose();
        });
      });
      draco.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
};
