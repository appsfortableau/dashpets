import { PetsSettings } from "@/settings";

export function getStoredTableauSettings(): PetsSettings {
  const currentSettings = tableau.extensions.settings.getAll();

  const parsedSettings = parseTableauSettingsObject(currentSettings)
  const petSettings = ensureFullPetSettings(parsedSettings)

  return petSettings
}

function parseTableauSettingsObject(settings: Record<string, string>): Partial<PetsSettings> {
  const serializedSettings = settings?.["settings"] ?? "{}";

  let parsedSettings: PetsSettings;
  try {
    parsedSettings = JSON.parse(serializedSettings);
  } catch {
    return {};
  }

  if (typeof parsedSettings !== "object") {
    return {};
  }

  return parsedSettings;
}

function ensureFullPetSettings(potentialSettings: Partial<PetsSettings> | undefined): PetsSettings {
  const defaultSettings = new PetsSettings();
  if (typeof potentialSettings !== "object") {
    return defaultSettings;
  }

  Object.entries(defaultSettings).forEach(([key, value]) => {
    const group: Record<string, unknown> = {
      ...value,
      ...potentialSettings[key as keyof PetsSettings]
    }
    // Older configs stored numbers as strings; coerce back to the default's type.
    Object.entries(value).forEach(([setting, defaultValue]) => {
      if (typeof defaultValue === "number" && typeof group[setting] !== "number") {
        const n = Number(group[setting])
        group[setting] = Number.isFinite(n) ? n : defaultValue
      }
    })
    // @ts-expect-error | group is a full copy of the defaults with overrides
    potentialSettings[key as keyof PetsSettings] = group
  })

  return potentialSettings as PetsSettings;
}

export function storeSettingsInTableau(settings: RecursivePartial<PetsSettings>): Promise<Record<string, string>> {
  const defaultSettings = new PetsSettings();
  const settingsToStore = onlyKeepChangedSettings(settings, defaultSettings)

  tableau.extensions.settings.set('settings', JSON.stringify(settingsToStore));

  return tableau.extensions.settings.saveAsync()
}

function onlyKeepChangedSettings<T>(settings: any, defaultSettings: T): (T | Partial<T> | null) {
  if (typeof settings !== typeof defaultSettings) {
    return null
  }

  if (typeof defaultSettings === "object" && defaultSettings !== null) {
    const changedKeys: Record<string, unknown> = {}

    Object.entries(defaultSettings).forEach(([key, defaultValue]) => {
      const newSetting = settings[key]
      const settingsToKeep = onlyKeepChangedSettings(newSetting, defaultValue);
      if (settingsToKeep !== null) {
        changedKeys[key] = newSetting
      }
    })

    return changedKeys as Partial<T>
  }

  if (settings !== defaultSettings) {
    return settings
  }

  return null;
}
