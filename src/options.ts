import "./options.css";
import { loadSettings, saveSettings, type Settings } from "./settings";

const allow = document.querySelector<HTMLInputElement>("#allowAgeGate")!;
const birthdate = document.querySelector<HTMLInputElement>("#birthdate")!;
const status = document.querySelector<HTMLElement>("#status")!;

const pad = (value: number) => String(value).padStart(2, "0");

function toInputValue(settings: Settings): string {
  if (!settings.birthYear || !settings.birthMonth || !settings.birthDay) return "";
  return `${settings.birthYear}-${pad(settings.birthMonth)}-${pad(settings.birthDay)}`;
}

function fromInputValue(value: string): Pick<Settings, "birthYear" | "birthMonth" | "birthDay"> {
  if (!value) return { birthYear: null, birthMonth: null, birthDay: null };
  const [year, month, day] = value.split("-").map(Number);
  return {
    birthYear: Number.isInteger(year) ? year : null,
    birthMonth: Number.isInteger(month) ? month : null,
    birthDay: Number.isInteger(day) ? day : null,
  };
}

function read(): Settings {
  return { allowAgeGate: allow.checked, ...fromInputValue(birthdate.value) };
}

function show(message: string, isError = false) {
  status.textContent = message;
  status.dataset.state = isError ? "error" : "ok";
}

async function persist() {
  const next = read();
  const complete = next.birthYear !== null && next.birthMonth !== null && next.birthDay !== null;
  if (next.allowAgeGate && !complete) {
    show("Add a birthdate before turning this on.", true);
    return;
  }
  try {
    await saveSettings(next);
    show(next.allowAgeGate
      ? "Saved. Age gates will be passed with your birthdate."
      : "Saved. TikTok age gates will be left alone.");
  } catch {
    show("Could not save. Try again.", true);
  }
}

allow.addEventListener("change", persist);
birthdate.addEventListener("change", persist);

async function init() {
  const settings = await loadSettings();
  allow.checked = settings.allowAgeGate;
  birthdate.value = toInputValue(settings);
  birthdate.max = new Date().toISOString().slice(0, 10);
}

void init();
