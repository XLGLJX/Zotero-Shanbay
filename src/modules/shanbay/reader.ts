import type { ShanbayWordData } from "./types";

import { config } from "../../../package.json";
import { addWordToBook, lookupWord } from "./client";
import { ShanbayAuthError, ShanbayNotFoundError } from "./types";
import { showError, showShanbayMessage } from "./notify";

const ICON = `chrome://${config.addonRef}/content/icons/favicon.png`;

const readerHandler = (event: any) => {
  const { doc, params, append } = event;
  const selectedText = String(params?.annotation?.text || "");
  const word = normalizeSelectedWord(selectedText);
  if (!word) return;

  const container = doc.createElement("div");
  styleContainer(container);

  const definition = doc.createElement("div");
  styleDefinition(definition);

  const button = doc.createElement("button");
  styleButton(button);
  setButtonContent(doc, button, "添加到扇贝");

  let wordData: ShanbayWordData | undefined;
  definition.textContent = "查询释义中...";
  void lookupWord(word)
    .then((data) => {
      wordData = data;
      renderDefinition(doc, definition, data);
    })
    .catch((e) => {
      definition.textContent = getLookupMessage(e);
    });

  button.addEventListener("click", async () => {
    button.disabled = true;
    setButtonContent(doc, button, "添加中...");
    try {
      const data = wordData || (await lookupWord(word));
      if (data.exists === true) {
        showShanbayMessage(`"${data.content}" 已在扇贝生词本中`, "success");
      } else {
        await addWordToBook(data.content, data.id);
        showShanbayMessage(`已添加 "${data.content}" 到扇贝`, "success");
      }
      setButtonContent(doc, button, "已添加");
    } catch (e) {
      button.disabled = false;
      setButtonContent(doc, button, "添加到扇贝");
      if (e instanceof ShanbayAuthError) {
        showShanbayMessage("请先在插件设置中登录扇贝", "fail");
      } else if (e instanceof ShanbayNotFoundError) {
        showShanbayMessage("扇贝未查询到该单词", "fail");
      } else {
        showError(e, "添加到扇贝失败");
      }
    }
  });

  container.append(definition);
  container.append(button);
  append(container);
};

export function registerReaderIntegration() {
  const reader = (Zotero as any).Reader;
  if (!reader?.registerEventListener) {
    showShanbayMessage("当前 Zotero 版本不支持 Reader 选词弹窗集成", "fail");
    return;
  }
  reader.registerEventListener(
    "renderTextSelectionPopup",
    readerHandler,
    config.addonID,
  );
}

export function normalizeSelectedWord(text: string) {
  const normalized = text
    .trim()
    .replace(/^[^a-z']+|[^a-z']+$/gi, "")
    .toLowerCase();
  if (!/^[a-z]+(?:'[a-z]+)?$/i.test(normalized)) {
    return "";
  }
  return normalized;
}

function getDefinitions(data: ShanbayWordData) {
  const definitions = data.definitions?.cn?.length
    ? data.definitions.cn
    : data.definitions?.en || [];
  return definitions.slice(0, 4);
}

function renderDefinition(
  doc: Document,
  container: HTMLElement,
  data: ShanbayWordData,
) {
  container.replaceChildren();
  const ipa = data.audios?.[0]?.us?.ipa || data.audios?.[0]?.uk?.ipa || "";
  const title = doc.createElement("div");
  styleDefinitionTitle(title);
  title.textContent = [data.content, ipa ? `/${ipa}/` : ""]
    .filter(Boolean)
    .join(" ");
  container.append(title);

  for (const item of getDefinitions(data)) {
    const line = doc.createElement("div");
    styleDefinitionLine(line);

    const pos = doc.createElement("span");
    styleDefinitionPos(pos);
    pos.textContent = item.pos ? `${item.pos}.` : "";

    const text = doc.createElement("span");
    text.textContent = item.def;

    line.append(pos, text);
    container.append(line);
  }
}

function getLookupMessage(error: unknown) {
  if (error instanceof ShanbayAuthError) return "登录后可查看扇贝释义";
  if (error instanceof ShanbayNotFoundError) return "扇贝未查询到该单词";
  return "释义加载失败";
}

function setButtonContent(
  doc: Document,
  button: HTMLButtonElement,
  text: string,
) {
  button.replaceChildren();
  const image = doc.createElement("img");
  image.src = ICON;
  image.alt = "";
  image.style.width = "16px";
  image.style.height = "16px";
  image.style.borderRadius = "4px";

  const label = doc.createElement("span");
  label.textContent = text;
  button.append(image, label);
}

function styleContainer(container: HTMLElement) {
  container.style.display = "flex";
  container.style.flexDirection = "column";
  container.style.alignItems = "stretch";
  container.style.gap = "8px";
  container.style.width = "100%";
  container.style.maxWidth = "520px";
  container.style.minWidth = "260px";
}

function styleDefinition(definition: HTMLElement) {
  definition.style.display = "flex";
  definition.style.flexDirection = "column";
  definition.style.gap = "3px";
  definition.style.maxWidth = "100%";
  definition.style.overflow = "visible";
  definition.style.whiteSpace = "normal";
  definition.style.wordBreak = "break-word";
  definition.style.overflowWrap = "anywhere";
  definition.style.color = "#2d3748";
  definition.style.fontSize = "12px";
  definition.style.lineHeight = "1.45";
  definition.style.padding = "2px 0";
}

function styleDefinitionTitle(title: HTMLElement) {
  title.style.fontWeight = "600";
  title.style.color = "#1f2937";
}

function styleDefinitionLine(line: HTMLElement) {
  line.style.display = "flex";
  line.style.alignItems = "baseline";
  line.style.gap = "6px";
  line.style.whiteSpace = "normal";
  line.style.wordBreak = "break-word";
  line.style.overflowWrap = "anywhere";
}

function styleDefinitionPos(pos: HTMLElement) {
  pos.style.flex = "0 0 auto";
  pos.style.minWidth = "24px";
  pos.style.color = "#4b5563";
  pos.style.fontWeight = "600";
}

function styleButton(button: HTMLButtonElement) {
  button.type = "button";
  button.style.display = "inline-flex";
  button.style.alignSelf = "flex-start";
  button.style.alignItems = "center";
  button.style.gap = "6px";
  button.style.minHeight = "28px";
  button.style.padding = "5px 10px";
  button.style.border = "1px solid #15977f";
  button.style.borderRadius = "6px";
  button.style.background = "#28bea0";
  button.style.color = "#fff";
  button.style.fontSize = "12px";
  button.style.fontWeight = "600";
  button.style.cursor = "pointer";
  button.style.whiteSpace = "nowrap";
  button.style.boxShadow = "0 1px 3px rgba(0, 0, 0, 0.18)";
}
