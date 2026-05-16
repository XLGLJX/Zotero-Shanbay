import { config } from "../../../package.json";

type NotifyType = "default" | "success" | "fail";

const ICON = `chrome://${config.addonRef}/content/icons/favicon.png`;

export function showShanbayMessage(text: string, type: NotifyType = "default") {
  new ztoolkit.ProgressWindow(config.addonName, {
    closeOnClick: true,
    closeTime: 3500,
    closeOtherProgressWindows: false,
  })
    .createLine({
      icon: ICON,
      text: `${getPrefix(type)} ${text}`,
      type,
      progress: 100,
    })
    .show();
}

export function showError(error: unknown, fallback: string) {
  ztoolkit.log("Shanbay error", error);
  showShanbayMessage(fallback, "fail");
}

function getPrefix(type: NotifyType) {
  switch (type) {
    case "success":
      return "✅";
    case "fail":
      return "⚠️";
    default:
      return "💡";
  }
}
