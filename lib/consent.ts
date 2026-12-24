export type ConsentChoice = "granted" | "denied";

const COOKIE_NAME = "st_consent";
const MAX_AGE_SECONDS = 180 * 24 * 60 * 60;
const CHANGE_EVENT = "st:consent-change";
const OPEN_EVENT = "st:consent-open";
export const CONSENT_CHANNEL = "st_consent_signal";

let fallbackChoice: ConsentChoice | null = null;

const readCookie = (name: string): string | null => {
  try {
    for (const part of document.cookie.split(";")) {
      const eq = part.indexOf("=");
      if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
    }
  } catch {
    return null;
  }
  return null;
};

export const getConsent = (): ConsentChoice | null => {
  if (typeof document === "undefined") return null;
  const value = readCookie(COOKIE_NAME);
  return value === "granted" || value === "denied" ? value : fallbackChoice;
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
    document.cookie = `${COOKIE_NAME}=${choice}; Max-Age=${MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure}`;
    fallbackChoice = readCookie(COOKIE_NAME) === choice ? null : choice;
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
