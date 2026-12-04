import './styles/config.css';
import '@/utils/primitives';
import '@/utils/tableau.extensions.1.latest.min.js';
import '@/utils/tableau/mock';
import { getStoredTableauSettings, storeSettingsInTableau } from '@/utils/tableau/settings.js';
import { PetsSettings, Theme } from './settings';
import { fallbackNoInTableau } from './utils/shared';
import { debounce } from './utils/debounce';
import { FAMILY_PREFIX, families, petTypes, resolvePetType, sceneAnimals } from './petTypes';

type Payload = { speciesField: string, speciesMembers: string[] } | null

document.addEventListener('DOMContentLoaded', () => {
    tableau.extensions.initializeDialogAsync().then((rawPayload) => {
        let payload: Payload = null;
        try { payload = JSON.parse(rawPayload ?? 'null'); } catch { /* no payload */ }

        const original = getStoredTableauSettings();
        setAllSettings(original);
        setupTabs();
        setupScenePicker();
        const aquariumRoam = setupAquariumRoam();
        const mapping = setupSpeciesMapping(payload, original.petAssignment.assignments);

        const collect = () => {
            // Start from what is stored now so values the main window wrote (egg start values) survive.
            const settings = getStoredTableauSettings();
            readAllSettings(settings);
            settings.displaySettings.enableYAxis = aquariumRoam.ownValue();
            settings.petAssignment.assignments = mapping.read(original.petAssignment.assignments);
            return settings;
        };

        // Changes apply live behind the dialog; Cancel puts the original back.
        const applyLive = debounce(() => storeSettingsInTableau(collect()), 300);
        document.querySelector('.settings')!.addEventListener('input', applyLive);
        document.querySelector('.settings')!.addEventListener('change', applyLive);

        document.getElementById('saveButton')!.addEventListener('click', () => {
            storeSettingsInTableau(collect()).then(() => tableau.extensions.ui.closeDialog('Settings Saved'));
        });
        document.getElementById('cancelButton')!.addEventListener('click', () => {
            const restored = getStoredTableauSettings();
            const { dataPointStore } = restored;
            storeSettingsInTableau({ ...original, dataPointStore }).then(() => tableau.extensions.ui.closeDialog('Cancelled'));
        });
    }).catch(fallbackNoInTableau);
});

function setupTabs() {
    const tabs = document.querySelectorAll<HTMLButtonElement>('[data-tab]');
    tabs.forEach(tab => tab.addEventListener('click', () => {
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === tab)));
        document.querySelectorAll<HTMLElement>('[data-panel]').forEach(panel => {
            panel.hidden = panel.dataset.panel !== tab.dataset.tab;
        });
    }));
}

// Scene cards: the theme select stays the source of truth (hidden), the cards just set it.
function setupScenePicker() {
    const theme = document.getElementById('theme') as HTMLSelectElement;
    const picker = document.getElementById('scenePicker')!;
    const cards = [...theme.options].map(option => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `scene scene-${option.value}`;
        card.setAttribute('role', 'radio');
        const animals = sceneAnimals(option.value as Theme).map(family => {
            const type = petTypes[families[family].variants[0]];
            return `<img alt="" src="assets/${type.asset}/${type.sprites.walk[0]}" />`;
        }).join('');
        card.innerHTML = `<span class="scene-animals">${animals}</span><b>${option.text}</b>`;
        card.addEventListener('click', () => {
            theme.value = option.value;
            theme.dispatchEvent(new Event('change', { bubbles: true }));
        });
        picker.append(card);
        return { card, value: option.value };
    });
    const sync = () => cards.forEach(({ card, value }) => card.setAttribute('aria-checked', String(value === theme.value)));
    theme.addEventListener('change', sync);
    sync();
}

// The aquarium always roams the whole tank (crabs still keep to the sand), so the toggle shows on and locked there.
// The user's own choice is kept and comes back when they pick another background.
function setupAquariumRoam() {
    const theme = document.getElementById('theme') as HTMLSelectElement;
    const roam = document.getElementById('enableYAxis') as HTMLInputElement;
    const hint = roam.closest('label')!.querySelector('small')!;
    const defaultHint = hint.textContent;
    let own = roam.checked;
    const sync = () => {
        const aquarium = theme.value === 'aquarium';
        if (!roam.disabled) own = roam.checked;
        roam.checked = aquarium || own;
        roam.disabled = aquarium;
        hint.textContent = aquarium ? 'Always on in the aquarium: fish swim everywhere, crabs stay on the sand.' : defaultHint;
    };
    theme.addEventListener('change', sync);
    sync();
    return { sync, ownValue: () => (roam.disabled ? own : roam.checked) };
}

function setupSpeciesMapping(payload: Payload, assignments: Record<string, string>) {
    const container = document.getElementById('speciesMapping')!;
    const members = payload?.speciesMembers ?? [];

    if (!payload?.speciesField || members.length === 0) {
        container.innerHTML = '<div class="empty">Drag a field (for example Category) onto <b>Species</b> on the Marks card. Each of its values then gets its own animal, and you can pick which one here.</div>';
        return { read: (current: Record<string, string>) => current };
    }

    const options = [
        `<option value="">Automatic</option>`,
        ...Object.entries(families).map(([key, f]) => `<option value="${FAMILY_PREFIX}${key}">${f.label}</option>`),
        `<optgroup label="Exact colour">`,
        ...Object.entries(petTypes).filter(([, t]) => families[t.family].variants.length > 1).map(([key, t]) => `<option value="${key}">${t.label}</option>`),
        `</optgroup>`,
    ].join('');

    container.innerHTML = `<p class="hint">Pick an animal for each value of <b>${escapeHtml(payload.speciesField)}</b>. Automatic picks one for you.</p>`;
    const rows = members.map(member => {
        const row = document.createElement('label');
        row.className = 'species-row';
        row.innerHTML = `<img alt="" /><div><span>${escapeHtml(member)}</span><select aria-label="Animal for ${escapeHtml(member)}">${options}</select></div>`;
        const select = row.querySelector('select')!;
        select.value = assignments[member] ?? '';
        container.append(row);
        return { member, select, img: row.querySelector('img')! };
    });

    // Animated previews: cycle through the walk frames of whatever is picked.
    let frame = 0;
    setInterval(() => {
        frame++;
        rows.forEach(({ member, select, img }) => {
            const theme = (document.getElementById('theme') as HTMLSelectElement).value as Theme;
            const type = petTypes[resolvePetType(member, member, select.value || undefined, theme)];
            const frames = type.sprites.walk;
            img.src = `assets/${type.asset}/${frames[frame % frames.length]}`;
        });
    }, 220);

    return {
        read(current: Record<string, string>) {
            const next = { ...current };
            rows.forEach(({ member, select }) => {
                if (select.value) next[member] = select.value;
                else delete next[member];
            });
            return next;
        },
    };
}

function escapeHtml(s: string) {
    return s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

// Every primitive setting maps to the element with the same id.
function forAllSettingsElements(func: (el: HTMLInputElement, group: string, key: string, defaultValue: unknown) => void) {
    Object.entries(new PetsSettings).forEach(([group, groupValue]) => {
        Object.entries(groupValue).forEach(([key, defaultValue]) => {
            if (typeof defaultValue === 'object') return; // maps like assignments are handled separately
            const element = document.getElementById(key) as HTMLInputElement | null;
            if (!element) {
                console.error("Could not find the input element for: " + key + ". Please make sure the id of the input element is the same as the key of the setting.");
                return;
            }
            func(element, group, key, defaultValue);
        });
    });
}

function readAllSettings(settings: PetsSettings) {
    forAllSettingsElements((element, group, key, defaultValue) => {
        const value = typeof defaultValue === 'boolean' ? element.checked
            : typeof defaultValue === 'number' ? (Number.isFinite(Number(element.value)) && element.value !== '' ? Number(element.value) : defaultValue)
                : element.value;
        // @ts-expect-error | dynamic group/key
        settings[group][key] = value;
    });
}

function setAllSettings(settings: PetsSettings) {
    forAllSettingsElements((element, group, key, defaultValue) => {
        // @ts-expect-error | dynamic group/key
        const value = settings[group][key];
        if (typeof defaultValue === 'boolean') element.checked = value;
        else element.value = String(value);
    });
}
