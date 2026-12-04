import './styles/app.css';
import '@/utils/primitives';
import '@/utils/tableau.extensions.1.latest.min.js';
import '@/utils/tableau/mock';
import { DataPoint, DataPointValue, Pet, PetState, Vec2 } from '@/types/pet';
import { getEncodings, getSummaryDataTable, openConfig, setConfigPayload } from '@/utils/tableau/data';
import { debounce } from '@/utils/debounce';
import { getStoredTableauSettings, storeSettingsInTableau } from '@/utils/tableau/settings';
import { lerp, unlerp } from '@/utils/lerp';
import { Egg, petTypes, resolvePetType } from '@/petTypes';
import { clamp, isNumber } from '@/utils/primitives';
import { fallbackNoInTableau } from './utils/shared';
import { world, freeRoam, groundY, hitTest, dist, rand } from './game/state';
import { count, syncCommunity } from './community';
import { updatePets, updateBall, updateTreats, onBallThrown, dropTreat, doTrick, petPetted, setState, goIdle, emote, isEgg } from './game/pets';
import { drawFrame, spawnWeather } from './game/draw';
import { spawn, updateParticles, play } from './game/effects';

tableau.extensions.initializeAsync({ configure: openConfig }).then(() => {
  const worksheet = tableau.extensions.worksheetContent?.worksheet!;
  if (!worksheet) {
    return; // no worksheet
  }
  const isAuthoring = tableau.extensions.environment.mode === 'authoring';

  const clearSelectionButton = document.getElementById("clearSelection")! as HTMLButtonElement;
  const canvas = document.getElementById('gameCanvas')! as HTMLCanvasElement;
  const startScreen = document.getElementById('startScreen') as HTMLElement;
  world.canvas = canvas;
  if (import.meta.env.DEV) (window as any).__world = world; // lets promo/ scripts aim at pets
  world.ctx = canvas.getContext('2d')!;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    world.ctx.imageSmoothingEnabled = false;
  }
  resize();

  const imageCache: Record<string, HTMLImageElement> = {};
  function loadImage(asset: string, src: string): HTMLImageElement {
    const path = `assets/${asset}/${src}`;
    if (!imageCache[path]) {
      imageCache[path] = new Image();
      imageCache[path].src = path;
    }
    return imageCache[path];
  }

  // ---------------------------------------------------------------- Tableau → pets

  let speciesField = '';
  let speciesMembers: string[] = [];
  setConfigPayload(() => JSON.stringify({ speciesField, speciesMembers }));

  const updateDataAndRender = debounce(_updateDataAndRender, 100);
  worksheet.addEventListener(tableau.TableauEventType.SummaryDataChanged, updateDataAndRender);
  tableau.extensions.settings.addEventListener(tableau.TableauEventType.SettingsChanged, updateDataAndRender);
  window.addEventListener("resize", () => {
    resize();
    updateDataAndRender();
  });

  async function _updateDataAndRender() {
    const settings = getStoredTableauSettings();
    world.settings = settings;

    const fields = await getEncodings(worksheet);
    const sizeMeasure = fields["size"]?.[0] ?? "";
    const targetMeasure = fields["target"]?.[0] ?? "";
    const dimensionFields = fields["dimension"] ?? [];
    speciesField = fields["species"]?.[0] ?? "";
    world.sizeMeasure = sizeMeasure;
    world.targetMeasure = targetMeasure;

    const data = await getSummaryDataTable(worksheet);
    const hasData = !!data && data.totalRowCount > 0;
    startScreen.style.display = hasData ? 'none' : 'flex';
    canvas.style.display = hasData ? 'block' : 'none';

    const columns = data?.columns.map(col => col.fieldName) ?? [];
    const points: DataPoint[] = data?.data.map(row =>
      Object.fromEntries(row.map((cell, i) => [columns[i], { value: cell.value, formattedValue: cell.formattedValue } as DataPointValue]))
    ) ?? [];

    const labelOf = (p: DataPoint) => dimensionFields.map(f => p[f]?.formattedValue).filter(Boolean).join(' · ');
    const nameOf = (p: DataPoint) => [...dimensionFields, speciesField].filter(Boolean).map(f => p[f]?.formattedValue).join('🚰');
    const numberOf = (p: DataPoint, key: string): number | null => {
      const v = key ? p[key]?.value : null;
      return isNumber(v) ? v : null;
    };
    speciesMembers = [...new Set(points.map(p => speciesField ? p[speciesField]?.formattedValue ?? '' : ''))].filter(Boolean).sort();

    // In authoring the current values become the starting point for the egg progress.
    // Merge, never replace: a filter hides pets, and dropping their start values would
    // save on every filter change, and that save refreshes the sheet again (reload loop).
    if (isAuthoring) {
      const startValues: Record<string, number> = { ...settings.dataPointStore.measureStartValue };
      points.forEach(p => {
        const v = numberOf(p, sizeMeasure);
        if (v) startValues[nameOf(p)] = v;
      });
      if (JSON.stringify(startValues) !== JSON.stringify(settings.dataPointStore.measureStartValue)) {
        settings.dataPointStore.measureStartValue = startValues;
        storeDebounceIgnore(settings);
      }
    }

    const sizes = points.map(p => numberOf(p, sizeMeasure)).filter(isNumber);
    // Mood follows rank, so only the true bottom few get a rain cloud no matter how values are spread.
    const sortedSizes = [...sizes].sort((x, y) => x - y);
    const moodOf = (v: number | null) => v === null || sortedSizes.length < 2 ? 0 : sortedSizes.indexOf(v) / (sortedSizes.length - 1) * 2 - 1;
    const minSize = Math.min(...sizes), maxSize = Math.max(...sizes);
    const targets = points.map(p => numberOf(p, targetMeasure)).filter(isNumber);
    world.attainment = sizeMeasure && targetMeasure && targets.length
      ? sizes.reduce((a, b) => a + b, 0) / Math.max(1e-9, targets.reduce((a, b) => a + b, 0))
      : null;

    const existing = new Map(world.pets.map(p => [p.key, p]));
    const firstLoad = world.pets.length === 0;
    const seen = new Set<string>();

    const nextPets = points.map((point, row): Pet => {
      let key = nameOf(point);
      while (seen.has(key)) key += '+';
      seen.add(key);

      const value = numberOf(point, sizeMeasure);
      const target = numberOf(point, targetMeasure);
      const start = settings.dataPointStore.measureStartValue[key] ?? 0;
      const eggCompletion = targetMeasure ? clamp(unlerp(start, target ?? 0, value ?? 0) || 0, 0, 1) : 1;
      const sizeScalar = settings.dynamicSizeSettings.enableRandomSize
        ? Math.abs(key.hashCode() % 1000) / 1000
        : sizeMeasure && value !== null && maxSize > minSize ? unlerp(minSize, maxSize, value) : 0.5;
      const group = speciesField ? point[speciesField]?.formattedValue ?? '' : '';
      const typeKey = eggCompletion < 1 ? 'egg' : resolvePetType(key, group, settings.petAssignment.assignments[group], settings.sceneSettings.theme);

      const pet = existing.get(key) ?? newPet(key, typeKey);
      const wasEgg = pet.eggCompletion < 1;
      Object.assign(pet, {
        label: labelOf(point) || key,
        tupleId: row + 1,
        dataPoint: point,
        group,
        eggCompletion,
        sizeScalar,
        mood: sizeMeasure ? moodOf(value) : 0,
      });
      if (pet.intent === 'leave') goIdle(pet, 'walk'); // came back after a filter change
      if (pet.typeKey !== typeKey) setType(pet, typeKey);
      pet.dimensions = petDimensions(pet, settings.displaySettings.petSizePixels, settings.dynamicSizeSettings);

      if (!existing.has(key)) place(pet, firstLoad);
      else if (wasEgg && eggCompletion >= 1) hatch(pet);
      else if (!wasEgg && eggCompletion < 1) spawn('dust', pet.position.x, pet.position.y, 8);
      return pet;
    });

    // Pets filtered out walk off screen (eggs just vanish in a puff).
    const leaving = world.pets.filter(p => !seen.has(p.key));
    for (const pet of leaving) {
      pet.selected = false;
      pet.tupleId = -1;
      if (isEgg(pet)) {
        spawn('dust', pet.position.x, pet.position.y, 8);
        continue;
      }
      if (pet.intent !== 'leave') {
        pet.intent = 'leave';
        pet.carryingBall = false;
        const exitRight = pet.position.x > canvas.width / 2;
        pet.goal = { x: exitRight ? canvas.width + pet.dimensions.x * 2 : -pet.dimensions.x * 2, y: pet.position.y };
      }
      nextPets.push(pet);
    }
    world.pets = nextPets;
    syncCommunity();
  }

  // Only write the egg start values, on top of whatever is stored by then:
  // the settings dialog may have saved changes during the debounce.
  const storeDebounceIgnore = debounce((settings: { dataPointStore: { measureStartValue: Record<string, number> } }) => {
    const latest = getStoredTableauSettings();
    latest.dataPointStore.measureStartValue = settings.dataPointStore.measureStartValue;
    storeSettingsInTableau(latest);
  }, 1000);

  function newPet(key: string, typeKey: string): Pet {
    const pet = {
      key, label: key, tupleId: 0, dataPoint: {}, group: '',
      typeKey: '', type: Egg, images: null!, currentImage: null!,
      position: { x: 0, y: 0 }, velocity: { x: 0, y: 0 }, dimensions: { x: 0, y: 0 },
      facing: Math.random() < 0.5 ? 1 : -1, wanderAngle: rand(0, Math.PI * 2),
      state: 'walk', stateTime: 0, stateDuration: rand(1, 4), intent: 'idle', goal: null,
      animationFrame: 0, animationTimer: 0, bobPhase: rand(0, 10),
      hover: false, selected: false, eggCompletion: 1, sizeScalar: 0.5, mood: 0,
      dragged: false, airborne: false, fallVelocity: { x: 0, y: 0 }, tilt: 0, squash: 0, trick: null,
      carryingBall: false, lastGreet: world.time + rand(0, 15), stroke: { lastX: 0, dir: 0, changes: 0, t: 0 },
      tooltip: '', tooltipTimer: 0, tooltipCooldown: rand(3, 15), emote: null,
    } satisfies Pet as Pet;
    setType(pet, typeKey);
    return pet;
  }

  function setType(pet: Pet, typeKey: string) {
    const type = typeKey === 'egg' ? Egg : petTypes[typeKey];
    const images = Object.fromEntries(
      Object.entries(type.sprites).map(([state, list]) => [state, list.map(src => loadImage(type.asset, src))])
    ) as Record<PetState, HTMLImageElement[]>;
    if (pet.typeKey) spawn('dust', pet.position.x, pet.position.y - 10, 10); // poof when the mapping changes
    Object.assign(pet, { typeKey, type, images, currentImage: images.walk[0], animationFrame: 0 });
  }

  function petDimensions(pet: Pet, base: number, size: { minSizePercent: number, maxSizePercent: number }): Vec2 {
    const scale = lerp(size.minSizePercent, size.maxSizePercent, pet.sizeScalar) / 100;
    return { x: base * pet.type.aspectRatio.x * scale, y: base * pet.type.aspectRatio.y * scale };
  }

  function place(pet: Pet, firstLoad: boolean) {
    const y = freeRoam() ? rand(pet.dimensions.y + 10, canvas.height) : groundY();
    if (firstLoad || isEgg(pet)) {
      pet.position = { x: rand(pet.dimensions.x / 2, canvas.width - pet.dimensions.x / 2), y };
      if (!firstLoad) spawn('dust', pet.position.x, pet.position.y, 8);
      return;
    }
    // New pets walk in from the nearest edge.
    const fromLeft = Math.random() < 0.5;
    pet.position = { x: fromLeft ? -pet.dimensions.x : canvas.width + pet.dimensions.x, y };
    pet.intent = 'enter';
    pet.goal = { x: rand(canvas.width * 0.15, canvas.width * 0.85), y };
    setState(pet, 'walk', 30);
  }

  function hatch(pet: Pet) {
    spawn('confetti', pet.position.x, pet.position.y - pet.dimensions.y, 30);
    play('hatch');
    count('hatch');
    emote(pet, '🐣');
    pet.squash = 1;
    goIdle(pet, 'sit', 2.5);
  }

  // ---------------------------------------------------------------- selection ↔ Tableau

  function syncSelection() {
    const marks: Record<string, Set<unknown>> = {};
    world.pets.filter(p => p.selected).forEach(({ dataPoint }) => {
      Object.entries(dataPoint).forEach(([field, v]) => {
        if (isNumber(v.value) || field === world.sizeMeasure || field === world.targetMeasure) return;
        (marks[field] ??= new Set()).add(v.value);
      });
    });
    if (Object.keys(marks).length > 0) {
      worksheet.selectMarksByValueAsync(
        Object.entries(marks).map(([fieldName, v]) => ({ fieldName, value: [...v] })) as any,
        tableau.SelectionUpdateType.Replace,
      );
    } else {
      worksheet.clearSelectedMarksAsync();
    }
  }

  function toggleSelect(pet: Pet) {
    pet.selected = !pet.selected;
    if (pet.selected) {
      pet.velocity = { x: 0, y: 0 };
      emote(pet, '⭐');
    }
    play('select');
    syncSelection();
  }

  function clearSelection() {
    if (!world.pets.some(p => p.selected)) return;
    world.pets.forEach(p => (p.selected = false));
    worksheet.clearSelectedMarksAsync();
  }
  clearSelectionButton.addEventListener("click", clearSelection);

  let hoveredTuple = -1;
  function setHover(pet: Pet | null, at: Vec2) {
    world.pets.forEach(p => (p.hover = p === pet));
    canvas.style.cursor = pet ? 'grab' : world.settings.behaviorSettings.laserMode ? 'none' : 'default';
    const tuple = pet?.tupleId ?? -1;
    if (tuple === hoveredTuple) return;
    hoveredTuple = tuple;
    worksheet.hoverTupleAsync(tuple > 0 ? tuple : 99999999999, { tooltipAnchorPoint: { x: at.x, y: at.y + 100 } }).catch(() => { });
  }

  // ---------------------------------------------------------------- pointer input

  type Press = { start: Vec2, time: number, pet: Pet | null, dragging: boolean, holdingBall: boolean, history: { p: Vec2, t: number }[] };
  let press: Press | null = null;
  let pendingClick: ReturnType<typeof setTimeout> | undefined;

  const posOf = (e: MouseEvent): Vec2 => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function releaseVelocity(history: Press['history']): Vec2 {
    const now = performance.now();
    const recent = history.filter(h => now - h.t < 100);
    if (recent.length < 2) return { x: 0, y: 0 };
    const a = recent[0], b = recent[recent.length - 1];
    const t = Math.max(0.016, (b.t - a.t) / 1000);
    const clampV = (v: number) => clamp(v, -2500, 2500);
    return { x: clampV((b.p.x - a.p.x) / t), y: clampV((b.p.y - a.p.y) / t) };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.focus();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events (promo recorder) have no real pointer */ }
    world.focusKey = null; // the focus ring is for keyboard use only
    const p = posOf(e);
    press = { start: p, time: performance.now(), pet: hitTest(p), dragging: false, holdingBall: false, history: [{ p, t: performance.now() }] };
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = posOf(e);
    world.pointer = p;

    if (!press) {
      const pet = hitTest(p);
      setHover(pet, p);
      if (pet) detectStroke(pet, p);
      return;
    }

    press.history.push({ p, t: performance.now() });
    if (press.history.length > 20) press.history.shift();
    const moved = dist(p, press.start) > 6;

    if (press.pet && (moved || press.dragging)) {
      const pet = press.pet;
      if (!press.dragging) {
        press.dragging = true;
        pet.dragged = true;
        pet.carryingBall = false;
        pet.intent = 'idle';
        canvas.style.cursor = 'grabbing';
        if (!isEgg(pet)) emote(pet, '😲');
      }
      const prevX = pet.position.x;
      // Held by the scruff: the cursor is near the top of the pet.
      pet.position = { x: p.x, y: p.y + pet.dimensions.y * 0.85 };
      pet.tilt += (clamp((pet.position.x - prevX) * 0.04, -0.7, 0.7) - pet.tilt) * 0.3;
      return;
    }

    if (!press.pet && world.settings.ballSettings.enableBall && (moved || performance.now() - press.time > 200)) {
      if (!world.ball || !world.ball.frozen || world.pets.some(pet => pet.carryingBall)) {
        world.pets.forEach(pet => (pet.carryingBall = false));
        world.ball = { position: p, velocity: { x: 0, y: 0 }, frozen: true };
      }
      world.ball.position = p;
      world.ball.frozen = true;
      press.holdingBall = true;
    }
  });

  canvas.addEventListener('pointerup', () => {
    if (!press) return;
    const { pet, dragging, history, holdingBall } = press;
    press = null;

    if (pet && dragging) {
      pet.dragged = false;
      pet.airborne = true;
      pet.fallVelocity = releaseVelocity(history);
      pet.fallVelocity.y = Math.min(pet.fallVelocity.y, 0) * 0.3;
      pet.fallVelocity.x *= 0.3;
      canvas.style.cursor = 'grab';
      return;
    }
    if (pet) {
      // Wait a moment so a double-click can become a trick instead of two selection toggles.
      clearTimeout(pendingClick);
      pendingClick = setTimeout(() => toggleSelect(pet), 230);
      return;
    }
    if (holdingBall && world.ball) {
      world.ball.velocity = releaseVelocity(history);
      world.ball.frozen = false;
      onBallThrown();
      return;
    }
    clearSelection();
  });

  canvas.addEventListener('dblclick', (e) => {
    const p = posOf(e);
    const pet = hitTest(p);
    clearTimeout(pendingClick);
    if (pet) doTrick(pet);
    else dropTreat(p);
  });

  canvas.addEventListener('pointerleave', () => {
    world.pointer = null;
    setHover(null, { x: 0, y: 0 });
  });

  // Petting: rub the cursor back and forth over a pet.
  function detectStroke(pet: Pet, p: Vec2) {
    const s = pet.stroke;
    const dx = p.x - s.lastX;
    s.lastX = p.x;
    if (Math.abs(dx) < 2) return;
    const dir = Math.sign(dx);
    if (world.time - s.t > 1.5) {
      s.changes = 0;
      s.t = world.time;
    }
    if (s.dir !== 0 && dir !== s.dir) s.changes++;
    s.dir = dir;
    if (s.changes >= 4) {
      s.changes = 0;
      s.t = world.time;
      petPetted(pet);
    }
  }

  // ---------------------------------------------------------------- keyboard

  canvas.addEventListener('blur', () => (world.focusKey = null));

  canvas.addEventListener('keydown', (e) => {
    const pets = world.pets.filter(p => p.intent !== 'leave').sort((a, b) => a.position.x - b.position.x);
    if (pets.length === 0) return;
    const index = pets.findIndex(p => p.key === world.focusKey);
    const focused = pets[index];
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        world.focusKey = pets[(index + 1) % pets.length].key;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        world.focusKey = pets[(index - 1 + pets.length) % pets.length].key;
        break;
      case 'Enter':
      case ' ':
        if (focused) toggleSelect(focused);
        break;
      case 't':
        if (focused) doTrick(focused);
        break;
      case 'p':
        if (focused) petPetted(focused);
        break;
      case 'Escape':
        clearSelection();
        world.focusKey = null;
        break;
      default:
        return;
    }
    e.preventDefault();
    const current = world.pets.find(p => p.key === world.focusKey);
    canvas.setAttribute('aria-label', `${pets.length} pets. ${current ? `${current.label}${current.selected ? ', selected' : ''}` : 'Use the arrow keys to pick a pet.'}`);
  });

  // ---------------------------------------------------------------- loop

  let last = performance.now();
  function loop(now: number) {
    // Clamp so a background tab coming back doesn't teleport everything.
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    world.time += dt;

    updatePets(dt);
    updateBall(dt);
    updateTreats(dt);
    spawnWeather(dt);
    updateParticles(dt);
    world.pets = world.pets.filter(p =>
      p.intent !== 'leave' || (p.position.x > -p.dimensions.x && p.position.x < canvas.width + p.dimensions.x)
    );
    drawFrame();
    clearSelectionButton.style.display = world.pets.some(p => p.selected) ? 'block' : 'none';
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  updateDataAndRender();
})
  .catch(fallbackNoInTableau);
