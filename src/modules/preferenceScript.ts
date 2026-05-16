import { config } from "../../package.json";
import {
  clearShanbayLogin,
  getAuthToken,
  hasShanbayLogin,
  openShanbayLoginWindow,
  saveManualAuthToken,
} from "./shanbay/auth";
import { showError, showShanbayMessage } from "./shanbay/notify";

export async function registerPrefsScripts(_window: Window) {
  addon.data.prefs = {
    window: _window,
  };
  bindPrefEvents();
  await updateLoginStatus();
}

async function updateLoginStatus() {
  const doc = addon.data.prefs?.window.document;
  const status = doc?.querySelector(
    `#zotero-prefpane-${config.addonRef}-login-status`,
  );
  if (!status) return;

  const loggedIn = await hasShanbayLogin();
  status.textContent = loggedIn ? "已登录扇贝" : "未登录扇贝";
  status.setAttribute("data-status", loggedIn ? "logged-in" : "logged-out");
}

function bindPrefEvents() {
  const doc = addon.data.prefs?.window.document;
  if (!doc) return;

  doc
    .querySelector(`#zotero-prefpane-${config.addonRef}-login`)
    ?.addEventListener("command", async () => {
      try {
        await openShanbayLoginWindow();
      } catch (e) {
        showError(e, "打开扇贝登录窗口失败");
      }
    });

  doc
    .querySelector(`#zotero-prefpane-${config.addonRef}-check-login`)
    ?.addEventListener("command", async () => {
      await updateLoginStatus();
      const authToken = await getAuthToken();
      const loggedIn = Boolean(authToken);
      showShanbayMessage(
        loggedIn ? "已获取 auth_token，扇贝已登录" : "扇贝未登录",
        loggedIn ? "success" : "fail",
      );
    });

  doc
    .querySelector(`#zotero-prefpane-${config.addonRef}-logout`)
    ?.addEventListener("command", async () => {
      try {
        await clearShanbayLogin();
        await updateLoginStatus();
        showShanbayMessage("已退出扇贝登录", "success");
      } catch (e) {
        showError(e, "退出扇贝登录失败");
      }
    });

  doc
    .querySelector(`#zotero-prefpane-${config.addonRef}-save-token`)
    ?.addEventListener("command", async () => {
      const input = doc.querySelector(
        `#zotero-prefpane-${config.addonRef}-auth-token`,
      ) as HTMLInputElement | null;
      const authToken = input?.value.trim() || "";
      if (!authToken) {
        showShanbayMessage("请先填写 auth_token", "fail");
        return;
      }

      saveManualAuthToken(authToken);
      await updateLoginStatus();
      showShanbayMessage("已保存扇贝 auth_token", "success");
    });
}
