// The contribution year as 3D bars (Three.js). Loaded on demand from calendar-views.ts, so
// three.js is its own chunk. The canvas is decorative: the 2D grid stays the keyboard and
// screen-reader path, and focusing a day there lights up its bar here.
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  EdgesGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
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
const START = { polar: 0.95, azimuth: -0.08 }; // radians: looking down and a little from the left
// First view: the bars rise from the floor, week by week from the left, as time ran.
const RISE_MS = 700; // one bar
const RISE_SPREAD_MS = 600; // from the first week's start to the last week's
const easeOut = (t: number) => 1 - (1 - t) ** 4; // close to --ease-enter

interface Bar {
  cell: HTMLTableCellElement;
  level: number;
  height: number;
  delay: number; // ms into the rise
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
  // Neutral white light (not a surface colour). Lambert divides by pi, so ambient + sun on a
  // top face (cos 0.89) sums to pi: tops show the token colour itself, and the lit front face
  // (cos 0.38) comes out about 80% of it, one step darker for depth.
  scene.add(new AmbientLight(0xffffff, 2.05));
  const sun = new DirectionalLight(0xffffff, 1.24);
  sun.position.set(-4, 14, 6);
  scene.add(sun);

  const geometry = new BoxGeometry(BAR_WIDTH, 1, BAR_WIDTH).translate(0, 0.5, 0); // base at y = 0
  const material = new MeshLambertMaterial();
  const mesh = new InstancedMesh(geometry, material, days.length);
  scene.add(mesh);

  const bars: Bar[] = [];
  const barIndex = new Map<HTMLTableCellElement, number>();
  const place = new Object3D();
  const placeBar = (i: number, bar: Bar, height: number) => {
    place.position.set(bar.top.x, 0, bar.top.z);
    place.scale.set(1, height, 1);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
  };
  days.forEach(({ day, col, row }, i) => {
    const cell = table.querySelector<HTMLTableCellElement>(`td[data-row="${row}"][data-col="${col}"]`);
    if (!cell) return;
    // Square root keeps one busy day from flattening the rest of the year.
    const height = day.count === 0 ? MIN_HEIGHT : 0.3 + Math.sqrt(day.count / max) * MAX_HEIGHT;
    const delay = (col / Math.max(1, weeks.length - 1)) * RISE_SPREAD_MS;
    const bar = { cell, level: day.level, height, delay, top: new Vector3(col - centreCol, height, row - 3) };
    placeBar(i, bar, height);
    bars[i] = bar;
    barIndex.set(cell, i);
  });
  // Bounds from the full heights, so picking and culling hold while the bars are still low.
  mesh.computeBoundingSphere();

  // The active day (hover, tap or keyboard focus) gets a marker drawn over every other bar, so
  // it stays visible behind bars in front of it: a field-ink box with a field-coloured outline,
  // which stands out from both the amber bars and the navy floor.
  const marker = new Mesh(geometry, new MeshBasicMaterial({ depthTest: false }));
  const outline = new LineSegments(new EdgesGeometry(geometry), new LineBasicMaterial({ depthTest: false }));
  marker.add(outline);
  marker.renderOrder = 1;
  outline.renderOrder = 2;
  marker.visible = false;
  scene.add(marker);

  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const levels = [0, 1, 2, 3, 4].map(() => new Color());
  let active = -1;
  // Colours come from the CSS tokens, so the chart follows the theme.
  const paint = () => {
    if (!probe) return;
    levels.forEach((color, level) => tokenColor(probe, host, `--level-${level}`, color));
    tokenColor(probe, host, '--color-field-ink', marker.material.color);
    tokenColor(probe, host, '--color-field', outline.material.color);
    bars.forEach((bar, i) => mesh.setColorAt(i, levels[bar.level] ?? levels[0]!));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };
  paint();

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  // A long lens: the chart is about six times wider than tall, so a wide one would bend the
  // near end of a turned year out of the frame.
  const camera = new PerspectiveCamera(14, 1, 0.1, 1000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.enableZoom = false; // the wheel keeps scrolling the page
  controls.enablePan = false;
  // A small range on purpose: the chart is about six times wider than tall, so a bigger turn
  // or a top-down tilt sets the year diagonally and the fit below would have to shrink it.
  controls.minPolarAngle = 0.7;
  controls.maxPolarAngle = 1.15;
  controls.minAzimuthAngle = -0.15;
  controls.maxAzimuthAngle = 0.15;
  // On touch screens a drag must scroll the page, so the chart only answers taps there.
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse) {
    controls.enabled = false;
    renderer.domElement.style.touchAction = 'pan-x pan-y';
  }

  // Nothing to draw while the 3D view is hidden (grid mode).
  const render = () => {
    if (host.clientWidth) renderer.render(scene, camera);
  };
  controls.addEventListener('change', render);
  // A turn moves the bars, so a tooltip pointing at the old spot goes.
  controls.addEventListener('start', () => view.hide());

  // Frame the whole year from every angle the controls allow: find the closest distance at
  // which all 8 corners of the year's box stay on screen at the tilt and turn limits.
  const halfX = weeks.length / 2;
  const corners = [-halfX, halfX].flatMap((x) =>
    [0, MAX_HEIGHT + 0.3].flatMap((y) => [-3.5, 3.5].map((z) => new Vector3(x, y, z))),
  );
  const views = [controls.minPolarAngle, START.polar, controls.maxPolarAngle].flatMap((polar) =>
    [controls.minAzimuthAngle, 0, controls.maxAzimuthAngle].map((azimuth) => ({ polar, azimuth })),
  );
  const probeCamera = new PerspectiveCamera();
  const fitsAt = (distance: number) =>
    views.every(({ polar, azimuth }) => {
      probeCamera.position.setFromSpherical(new Spherical(distance, polar, azimuth)).add(controls.target);
      probeCamera.lookAt(controls.target);
      probeCamera.updateMatrixWorld();
      return corners.every((corner) => {
        const p = corner.clone().project(probeCamera);
        return Math.abs(p.x) <= 0.97 && Math.abs(p.y) <= 0.95 && p.z < 1;
      });
    });
  const fitDistance = () => {
    probeCamera.fov = camera.fov;
    probeCamera.aspect = camera.aspect;
    probeCamera.updateProjectionMatrix();
    let near = 5;
    let far = 1000;
    for (let step = 0; step < 24; step++) {
      const mid = (near + far) / 2;
      if (fitsAt(mid)) far = mid;
      else near = mid;
    }
    return far;
  };
  let framed = false;
  const fit = () => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    const distance = fitDistance();
    const spherical = framed ? new Spherical().setFromVector3(camera.position.clone().sub(controls.target)) : null;
    const angles = spherical ? { polar: spherical.phi, azimuth: spherical.theta } : START;
    camera.position.setFromSpherical(new Spherical(distance, angles.polar, angles.azimuth)).add(controls.target);
    camera.updateProjectionMatrix();
    controls.update();
    framed = true;
    render();
  };
  new ResizeObserver(fit).observe(host);

  // Set while the first-view rise is waiting or running; any pointed or focused day ends it,
  // so the marker and tooltip never stand on a bar that is still growing.
  let endRise: (() => void) | null = null;
  const setActive = (index: number) => {
    if (index >= 0) endRise?.();
    if (index === active) return;
    active = index;
    const bar = bars[index];
    marker.visible = Boolean(bar);
    if (bar) {
      marker.position.set(bar.top.x, 0, bar.top.z);
      marker.scale.set(1, bar.height, 1);
    }
    render();
  };
  // The day focused in the grid, if any: the highlight falls back to it.
  const focusedIndex = () => {
    const focused = document.activeElement;
    return focused instanceof HTMLTableCellElement ? (barIndex.get(focused) ?? -1) : -1;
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
    const index = focusedIndex();
    setActive(index);
    const bar = bars[index];
    if (bar) view.show(bar.cell);
    else view.hide();
  });
  // Escape closes the tooltip (calendar.ts); the lit bar goes with it.
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setActive(-1);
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

  // The rise runs once, when half the chart has stayed on screen for a moment, and not before
  // the hero's entrance has settled (on a tall screen both are in the first view). A chart only
  // scrolled past (the "Talk with Me" jump to the contact links) waits for the way back. Under
  // reduced motion the bars just stand at their height.
  if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    const HERO_SETTLED_MS = 1000; // after navigation start
    const DWELL_MS = 250; // longer than a smooth scroll keeps the chart half on screen
    let done = false;
    let timer = 0;
    bars.forEach((bar, i) => placeBar(i, bar, MIN_HEIGHT));
    const step = (start: number) => (now: number) => {
      if (done) return;
      const elapsed = now - start;
      bars.forEach((bar, i) => {
        const t = Math.min(1, Math.max(0, (elapsed - bar.delay) / RISE_MS));
        placeBar(i, bar, MIN_HEIGHT + (bar.height - MIN_HEIGHT) * easeOut(t));
      });
      mesh.instanceMatrix.needsUpdate = true;
      render();
      if (elapsed < RISE_SPREAD_MS + RISE_MS) requestAnimationFrame(step(start));
      else endRise = null;
    };
    const onScreen = new IntersectionObserver(
      (entries) => {
        clearTimeout(timer);
        const latest = entries.at(-1);
        if (!latest || latest.intersectionRatio < 0.5) return; // left (or not yet half) on screen
        timer = window.setTimeout(
          () => {
            onScreen.disconnect();
            requestAnimationFrame((now) => step(now)(now));
          },
          Math.max(DWELL_MS, HERO_SETTLED_MS - performance.now()),
        );
      },
      { threshold: 0.5 },
    );
    onScreen.observe(host);
    endRise = () => {
      endRise = null;
      done = true;
      onScreen.disconnect();
      clearTimeout(timer);
      bars.forEach((bar, i) => placeBar(i, bar, bar.height));
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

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
