// The contribution year as 3D bars (Three.js). Loaded on demand from calendar-views.ts, so
// three.js is its own chunk. The canvas is decorative: the 2D grid stays the keyboard and
// screen-reader path, and focusing a day there lights up its bar here.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Spherical,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CalendarView, TooltipAnchor } from './calendar';
import type { Day } from './github';

const BAR_WIDTH = 0.78; // of one grid step, so bars keep a gap
const MIN_HEIGHT = 0.08; // a day with no contributions is a flat tile
const MAX_HEIGHT = 3.2;
const START = { polar: 0.95, azimuth: -0.12 }; // radians: looking down and a little from the left

interface Bar {
  cell: HTMLTableCellElement;
  level: number;
  height: number;
  top: Vector3; // centre of the bar's top face, for the tooltip
}

export interface Chart3D {
  anchor: TooltipAnchor;
  clearHighlight(): void;
}

/** Reads a colour token (any CSS colour syntax, e.g. oklch) as sRGB through a 1px canvas. */
function tokenColor(probe: CanvasRenderingContext2D, host: Element, token: string, out: Color) {
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = getComputedStyle(host).getPropertyValue(token).trim();
  probe.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0] = probe.getImageData(0, 0, 1, 1).data;
  return out.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
}

export function mountCalendar3D(
  host: HTMLElement,
  table: HTMLTableElement,
  weeks: Day[][],
  view: CalendarView,
): Chart3D {
  const days = weeks.flatMap((week, col) =>
    week.map((day) => ({ day, col, row: new Date(`${day.date}T00:00:00Z`).getUTCDay() })),
  );
  const max = Math.max(1, ...days.map(({ day }) => day.count));
  const centreCol = (weeks.length - 1) / 2;

  const scene = new Scene();
  // Soft light: tops close to the token colour, sides a step darker for depth.
  scene.add(new AmbientLight(0xffffff, 1.1));
  const sun = new DirectionalLight(0xffffff, 1.5);
  sun.position.set(-4, 14, 6);
  scene.add(sun);

  const geometry = new BoxGeometry(BAR_WIDTH, 1, BAR_WIDTH).translate(0, 0.5, 0); // base at y = 0
  const material = new MeshLambertMaterial();
  const mesh = new InstancedMesh(geometry, material, days.length);
  scene.add(mesh);

  const bars: Bar[] = [];
  const barIndex = new Map<HTMLTableCellElement, number>();
  const place = new Object3D();
  days.forEach(({ day, col, row }, i) => {
    const cell = table.querySelector<HTMLTableCellElement>(`td[data-row="${row}"][data-col="${col}"]`);
    if (!cell) return;
    // Square root keeps one busy day from flattening the rest of the year.
    const height = day.count === 0 ? MIN_HEIGHT : 0.3 + Math.sqrt(day.count / max) * MAX_HEIGHT;
    const x = col - centreCol;
    const z = row - 3;
    place.position.set(x, 0, z);
    place.scale.set(1, height, 1);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    bars[i] = { cell, level: day.level, height, top: new Vector3(x, height, z) };
    barIndex.set(cell, i);
  });

  // Colours come from the CSS tokens, so the chart follows the theme.
  // The active day (hover, tap or keyboard focus) also gets a marker drawn over every other
  // bar, so it stays visible even when bars in front of it hide it.
  const marker = new Mesh(geometry, new MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.9 }));
  marker.renderOrder = 1;
  marker.visible = false;
  scene.add(marker);

  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const levels = [0, 1, 2, 3, 4].map(() => new Color());
  const highlight = new Color();
  let active = -1;
  const paint = () => {
    if (!probe) return;
    levels.forEach((color, level) => tokenColor(probe, host, `--level-${level}`, color));
    tokenColor(probe, host, '--color-field-ink', highlight);
    marker.material.color.copy(highlight);
    bars.forEach((bar, i) => mesh.setColorAt(i, i === active ? highlight : (levels[bar.level] ?? levels[0]!)));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  paint();

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const camera = new PerspectiveCamera(30, 1, 0.1, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.enableZoom = false; // the wheel keeps scrolling the page
  controls.enablePan = false;
  // Limits keep the whole year in frame: a tilt from nearly top-down to a low view, and a
  // turn of about 30 degrees each way.
  controls.minPolarAngle = 0.45;
  controls.maxPolarAngle = 1.2;
  controls.minAzimuthAngle = -0.5;
  controls.maxAzimuthAngle = 0.5;
  // On touch screens a drag must scroll the page, so the chart only answers taps there.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse) {
    controls.enabled = false;
    renderer.domElement.style.touchAction = 'pan-x pan-y';
  }

  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  // Frame the whole year: back the camera off until 53 weeks fit the width.
  let framed = false;
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const halfH = Math.tan((camera.fov * Math.PI) / 360);
    // The near end looms larger in perspective, so frame a little more than the year.
    const distance = ((weeks.length / 2) * 1.04) / (halfH * camera.aspect) + 3;
    const spherical = framed ? new Spherical().setFromVector3(camera.position.clone().sub(controls.target)) : null;
    const angles = spherical ? { polar: spherical.phi, azimuth: spherical.theta } : START;
    camera.position.setFromSpherical(new Spherical(distance, angles.polar, angles.azimuth)).add(controls.target);
    camera.updateProjectionMatrix();
    controls.update();
    framed = true;
    render();
  };
  new ResizeObserver(fit).observe(host);

  const setActive = (index: number) => {
    if (index === active) return;
    active = index;
    const bar = bars[index];
    marker.visible = Boolean(bar);
    if (bar) {
      marker.position.set(bar.top.x, 0, bar.top.z);
      marker.scale.set(1, bar.height, 1);
    }
    paint();
    render();
  };

  // Hover (mouse) or tap (touch) a bar: same tooltip as the grid.
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const barAt = (event: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(mesh)[0]?.instanceId ?? -1;
  };
  const pick = (event: PointerEvent) => {
    const index = barAt(event);
    setActive(index);
    const bar = bars[index];
    if (bar) view.show(bar.cell);
    else view.hide();
  };
  let frame = 0;
  renderer.domElement.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons) return; // not while turning the chart
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => pick(event));
  });
  renderer.domElement.addEventListener('pointerup', (event) => {
    if (event.pointerType !== 'mouse') pick(event);
  });
  renderer.domElement.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse') return;
    setActive(-1);
    view.hide();
  });

  // Keyboard: the hidden grid keeps focus; its focused day lights up here.
  table.addEventListener('focusin', (event) => {
    const index = event.target instanceof HTMLTableCellElement ? barIndex.get(event.target) : undefined;
    if (index !== undefined) setActive(index);
  });
  table.addEventListener('focusout', () => setActive(-1));

  // Repaint when the theme changes (toggle or OS setting).
  const repaint = () => {
    paint();
    render();
  };
  new MutationObserver(repaint).observe(document.documentElement, { attributeFilter: ['data-mode'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);

  return {
    anchor(cell) {
      const bar = bars[barIndex.get(cell) ?? -1];
      if (!bar) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      const point = bar.top.clone().project(camera);
      const x = rect.left + ((point.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - point.y) / 2) * rect.height;
      return new DOMRect(x - 4, y - 4, 8, 8);
    },
    clearHighlight() {
      setActive(-1);
    },
  };
}
