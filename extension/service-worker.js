const OFFSCREEN_URL = "offscreen.html";
let creatingOffscreen;

chrome.action.onClicked.addListener((tab) => {
  openOnPage(tab).catch(() => {
    if (tab.id) chrome.action.setBadgeText({ tabId: tab.id, text: "!" });
  });
});

async function openOnPage(tab) {
  if (!tab.id || !/^https?:/.test(tab.url || "")) throw new Error("Protected page.");
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  await chrome.tabs.sendMessage(tab.id, { target: "content", type: "OPEN" });
  await chrome.action.setBadgeText({ tabId: tab.id, text: "" });
}

async function ensureOffscreen() {
  const url = chrome.runtime.getURL(OFFSCREEN_URL);
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [url],
  });
  if (contexts.length) return;
  if (!creatingOffscreen) {
    creatingOffscreen = chrome.offscreen.createDocument({
      url: OFFSCREEN_URL,
      reasons: ["USER_MEDIA", "WEB_RTC", "AUDIO_PLAYBACK"],
      justification: "Run the user-requested Saarthi voice conversation while the website stays usable.",
    }).finally(() => { creatingOffscreen = null; });
  }
  await creatingOffscreen;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.target !== "worker") return;

  (async () => {
    const tabId = message.tabId ?? sender.tab?.id;
    if (message.type === "VOICE_START") {
      if (!tabId) throw new Error("No active tab.");
      await ensureOffscreen();
      const result = await chrome.runtime.sendMessage({ ...message, tabId, target: "offscreen" });
      if (result?.needsPermission) {
        await chrome.tabs.sendMessage(tabId, {
          target: "content",
          type: "VOICE_STATE",
          status: "connecting",
          message: "Allow microphone once in the small Chrome window…",
        });
        await chrome.windows.create({
          url: chrome.runtime.getURL(`permission.html?tab=${tabId}`),
          type: "popup",
          width: 380,
          height: 390,
        });
        return { ok: true };
      }
      if (!result?.ok) throw new Error(result?.error || "Saarthi could not start.");
      return { ok: true };
    }
    if (message.type === "MIC_GRANTED") {
      await chrome.offscreen.closeDocument().catch(() => {});
      if (tabId) await chrome.tabs.sendMessage(tabId, { target: "content", type: "MIC_GRANTED" });
      return { ok: true };
    }
    if (message.type === "VOICE_STOP") {
      await ensureOffscreen();
      await chrome.runtime.sendMessage({ ...message, tabId, target: "offscreen" });
      return { ok: true };
    }
    if (message.type === "VOICE_STATE") {
      if (tabId) await chrome.tabs.sendMessage(tabId, { ...message, target: "content" }).catch(() => {});
      return { ok: true };
    }
    if (message.type === "TOOL_CALL") {
      if (!tabId) return { ok: false, error: "The page is no longer available." };
      return await chrome.tabs.sendMessage(tabId, { ...message, target: "content" });
    }
    return { ok: false, error: "Unknown extension message." };
  })().then(sendResponse).catch((error) => {
    sendResponse({ ok: false, error: error?.message || "Saarthi could not complete that request." });
  });
  return true;
});
