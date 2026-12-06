export type Settings = {
  allowAgeGate: boolean;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
};

export type Birthdate = { year: number; month: number; day: number };

export const DEFAULT_SETTINGS: Settings = {
  allowAgeGate: false,
  birthYear: null,
  birthMonth: null,
  birthDay: null,
};

export function birthdateOf(settings: Settings): Birthdate | null {
  const { birthYear: year, birthMonth: month, birthDay: day } = settings;
  if (year === null || month === null || day === null) return null;
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  return { year, month, day };
}

export async function loadSettings(): Promise<Settings> {
  try {
    const stored = (await browser.storage.local.get("settings")).settings;
    if (stored && typeof stored === "object") {
      return { ...DEFAULT_SETTINGS, ...(stored as Partial<Settings>) };
    }
  } catch {
    // Storage is unavailable in restricted contexts; fall back to the defaults.
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await browser.storage.local.set({ settings });
}
