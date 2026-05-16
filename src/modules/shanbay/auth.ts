import type { ShanbayCookie } from "./types";
import { config } from "../../../package.json";
import { clearPref, getPref, setPref } from "../../utils/prefs";

const SHANBAY_HOSTS = ["shanbay.com", ".shanbay.com", "web.shanbay.com"];
const LOGIN_URL = "https://web.shanbay.com/web/account/login/";
const LOGIN_WINDOW_URL = `chrome://${config.addonRef}/content/login.xhtml`;

let loginWindow: any;
let loginOriginAttributes: Record<string, unknown> | undefined;

export async function hasShanbayLogin() {
  return Boolean(await getAuthToken());
}

export async function getAuthToken() {
  const cookies = getShanbayCookies();
  return (
    cookies.find((cookie) => cookie.name === "auth_token")?.value ||
    String(getPref("authToken") || "")
  );
}

export function getShanbayCookieHeader() {
  const cookieHeader = getShanbayCookies()
    .filter((cookie) => cookie.name && cookie.value)
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
  if (cookieHeader) return cookieHeader;

  const authToken = String(getPref("authToken") || "").trim();
  return authToken ? `auth_token=${authToken}` : "";
}

export function saveManualAuthToken(authToken: string) {
  setPref("authToken", authToken.trim());
}

export async function openShanbayLoginWindow() {
  if (
    loginWindow &&
    !Components.utils.isDeadWrapper(loginWindow) &&
    !loginWindow.closed
  ) {
    loginWindow.focus();
    return;
  }

  const mainWindow = Zotero.getMainWindow();
  const win = mainWindow.openDialog(
    LOGIN_WINDOW_URL,
    "shanbay-zotero-login",
    "chrome,centerscreen,resizable,width=960,height=720",
  );
  if (!win) return;

  loginWindow = win;
  scheduleLoginBrowserSetup(win);

  win.addEventListener("unload", () => {
    loginWindow = undefined;
    loginOriginAttributes = undefined;
  });
}

export async function clearShanbayLogin() {
  const services = getServices();
  const cookies = getShanbayCookies();
  clearPref("authToken");
  for (const cookie of cookies) {
    try {
      services.cookies.remove(
        cookie.host,
        cookie.name,
        cookie.path || "/",
        cookie.originAttributes || {},
      );
    } catch (e) {
      ztoolkit.log("Failed to remove Shanbay cookie", cookie.name, e);
    }
  }
}

function scheduleLoginBrowserSetup(win: Window) {
  const setup = () => ensureLoginBrowserLoaded(win);
  win.setTimeout(setup, 250);
  win.setTimeout(setup, 1000);
  if (win.document.readyState === "loading") {
    win.addEventListener("DOMContentLoaded", setup, { once: true });
  } else {
    setup();
  }
}

function ensureLoginBrowserLoaded(win: Window) {
  try {
    const browser = win.document.getElementById(
      "shanbay-zotero-login-browser",
    ) as any;
    if (!browser) return;
    loginOriginAttributes = getBrowserOriginAttributes(browser);

    const currentURI = String(browser.currentURI?.spec || "");
    if (currentURI && currentURI !== "about:blank") return;

    try {
      const services = getServices();
      browser.loadURI(LOGIN_URL, {
        triggeringPrincipal:
          services.scriptSecurityManager.getSystemPrincipal(),
      });
    } catch (e) {
      ztoolkit.log("Fallback Shanbay login navigation failed", e);
      browser.setAttribute("src", LOGIN_URL);
    }
  } catch (e) {
    ztoolkit.log("Failed to initialize Shanbay login browser", e);
  }
}

function getShanbayCookies(): ShanbayCookie[] {
  const services = getServices();
  const originAttributesList = getOriginAttributesList();
  const cookies = [
    ...SHANBAY_HOSTS.flatMap((host) =>
      originAttributesList.flatMap((originAttributes) => {
        try {
          return toCookieArray(
            services.cookies.getCookiesFromHost(host, originAttributes),
          );
        } catch (e) {
          ztoolkit.log(
            "Failed to read Shanbay cookies for host",
            host,
            originAttributes,
            e,
          );
          return [];
        }
      }),
    ),
    ...SHANBAY_HOSTS.flatMap((host) => {
      try {
        return toCookieArray(
          services.cookies.getCookiesWithOriginAttributes(
            JSON.stringify(loginOriginAttributes || {}),
            host,
          ),
        );
      } catch (e) {
        return [];
      }
    }),
    ...getAllCookies(services),
  ];

  const seen = new Set<string>();
  return cookies
    .filter((cookie) => isShanbayCookie(cookie))
    .filter((cookie) => cookie.name && cookie.value)
    .filter((cookie) => {
      const key = [
        cookie.host || "",
        cookie.path || "",
        cookie.name || "",
        cookie.value || "",
      ].join("\n");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((cookie) => ({
      host: String(cookie.host || ""),
      name: String(cookie.name || ""),
      originAttributes: cookie.originAttributes || {},
      path: String(cookie.path || "/"),
      value: String(cookie.value || ""),
    }));
}

function getOriginAttributesList() {
  const list = [{} as Record<string, unknown>];
  if (loginOriginAttributes && Object.keys(loginOriginAttributes).length) {
    list.push(loginOriginAttributes);
  }
  return list;
}

function getBrowserOriginAttributes(browser: any) {
  return (
    browser.contentPrincipal?.originAttributes ||
    browser.browsingContext?.currentWindowGlobal?.documentPrincipal
      ?.originAttributes ||
    browser.contentDocument?.nodePrincipal?.originAttributes ||
    undefined
  );
}

function getAllCookies(services: any) {
  const cookieSource = services.cookies.cookies || services.cookies.enumerator;
  try {
    return toCookieArray(cookieSource);
  } catch (e) {
    ztoolkit.log("Failed to enumerate all cookies", e);
    return [];
  }
}

function isShanbayCookie(cookie: any) {
  const host = String(cookie?.host || "")
    .replace(/^\./, "")
    .toLowerCase();
  return host === "shanbay.com" || host.endsWith(".shanbay.com");
}

function toCookieArray(rawCookies: any): any[] {
  if (!rawCookies) return [];
  if (Array.isArray(rawCookies)) return rawCookies;
  if (typeof rawCookies[Symbol.iterator] === "function") {
    return Array.from(rawCookies);
  }

  const cookies: any[] = [];
  while (rawCookies.hasMoreElements?.()) {
    cookies.push(rawCookies.getNext());
  }
  return cookies;
}

function getServices() {
  const global = globalThis as any;
  if (global.Services) return global.Services;

  if (global.ChromeUtils?.importESModule) {
    return global.ChromeUtils.importESModule(
      "resource://gre/modules/Services.sys.mjs",
    ).Services;
  }

  if (global.ChromeUtils?.import) {
    return global.ChromeUtils.import("resource://gre/modules/Services.jsm")
      .Services;
  }

  return global.Components.utils.import("resource://gre/modules/Services.jsm")
    .Services;
}
