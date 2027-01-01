import { cookieScopes, scopeAttributes } from "./cookie-scopes.ts";

export type ConsentChoice = "granted" | "denied";

const COOKIE_NAME = "st_consent";
const MAX_AGE_SECONDS = 180 * 24 * 60 * 60;
const CHANGE_EVENT = "st:consent-change";
const OPEN_EVENT = "st:consent-open";
export const CONSENT_CHANNEL = "st_consent_signal";

let fallbackChoice: ConsentChoice | null = null;

const readCookies = (name: string): string[] => {
  try {
    return document.cookie
      .split(";")
      .map((part) => {
        const eq = part.indexOf("=");
        return { key: part.slice(0, eq).trim(), value: part.slice(eq + 1).trim() };
      })
      .filter(({ key }) => key === name)
      .map(({ value }) => value);
  } catch {
    return [];
  }
};

const storedChoice = (): ConsentChoice | null => {
  const values = readCookies(COOKIE_NAME);
  if (values.includes("denied")) return "denied";
  if (values.includes("granted")) return "granted";
  return null;
};

export const getConsent = (): ConsentChoice | null => {
  if (typeof document === "undefined") return null;
  const stored = storedChoice();
  if (stored === "denied" || fallbackChoice === "denied") return "denied";
  return stored ?? fallbackChoice;
};

const announceToOtherTabs = (choice: ConsentChoice) => {
  try {
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel(CONSENT_CHANNEL);
      channel.postMessage(choice);
      channel.close();
    } else {
      localStorage.setItem(CONSENT_CHANNEL, `${choice}:${Date.now()}`);
    }
  } catch {
    return;
  }
};

export const setConsent = (choice: ConsentChoice) => {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    for (const scope of cookieScopes()) {
      document.cookie = `${COOKIE_NAME}=; Max-Age=0; ${scopeAttributes(scope)}`;
    }
    document.cookie = `${COOKIE_NAME}=${choice}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
    fallbackChoice = storedChoice() === choice ? null : choice;
  } catch {
    fallbackChoice = choice;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  announceToOtherTabs(choice);
};

export const subscribeConsent = (onChange: () => void) => {
  const onVisible = () => {
    if (document.visibilityState === "visible") onChange();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === CONSENT_CHANNEL) onChange();
  };
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel(CONSENT_CHANNEL);
      channel.onmessage = onChange;
    }
  } catch {
    channel = null;
  }
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("focus", onChange);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    channel?.close();
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("focus", onChange);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisible);
  };
};

export const openConsentPreferences = () => {
  window.dispatchEvent(new Event(OPEN_EVENT));
};

export const subscribeConsentPreferences = (onOpen: () => void) => {
  window.addEventListener(OPEN_EVENT, onOpen);
  return () => window.removeEventListener(OPEN_EVENT, onOpen);
};
