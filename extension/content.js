(function () {
  if (globalThis.__saarthiExtension) return;

  const state = { status: "idle", message: "Ready", pending: null };
  let consented = false;
  const elements = new Map();
  const ids = new WeakMap();
  let sequence = 0;
  let resolveApproval;
  let cursor = { x: innerWidth / 2, y: innerHeight / 2 };

  const host = document.createElement("div");
  host.id = "saarthi-extension-root";
  host.dataset.saarthiPrivate = "true";
  const shadow = host.attachShadow({ mode: "open" });
  document.documentElement.appendChild(host);
  globalThis.__saarthiExtension = { open: render, destroy };

  const style = document.createElement("style");
  style.textContent = [
    ":host{all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8fafc}",
    "*{box-sizing:border-box}button,input{font:inherit}",
    ".dock{position:fixed;right:18px;bottom:18px;display:grid;justify-items:end;gap:10px;--gold:#ffd36b;--orange:#ff765e}",
    ".orb{position:relative;display:grid;width:52px;height:52px;place-items:center;border:1px solid rgba(255,255,255,.2);border-radius:50%;background:radial-gradient(circle at 35% 28%,#25364e,#0b1422 67%);color:#fff;box-shadow:0 14px 38px rgba(5,10,20,.3),inset 0 1px rgba(255,255,255,.1);cursor:pointer;pointer-events:auto;transition:transform .18s ease,box-shadow .18s ease}.orb:hover{transform:translateY(-2px) scale(1.03);box-shadow:0 18px 44px rgba(5,10,20,.36),inset 0 1px rgba(255,255,255,.12)}",
    ".halo,.sweep{position:absolute;inset:-4px;border-radius:inherit;pointer-events:none}.halo{border:1.5px solid var(--gold);opacity:0}.sweep{display:none;background:conic-gradient(from 0deg,transparent 0 55%,var(--gold));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 2px),#000 0);mask:radial-gradient(farthest-side,transparent calc(100% - 2px),#000 0)}",
    ".wave{display:flex;height:18px;align-items:center;gap:2.5px}.wave i{width:2.5px;height:6px;border-radius:9px;background:currentColor;opacity:.9}.wave i:nth-child(2),.wave i:nth-child(4){height:11px}.wave i:nth-child(3){height:16px}",
    ".listening .orb,.speaking .orb,.thinking .orb,.connecting .orb{color:var(--gold)}.listening .halo{animation:pulse 1.45s ease-out infinite}.thinking .sweep,.connecting .sweep{display:block;animation:spin 1s linear infinite}.speaking .wave i{animation:voice .72s ease-in-out infinite alternate}.speaking .wave i:nth-child(2){animation-delay:-.25s}.speaking .wave i:nth-child(3){animation-delay:-.5s}.speaking .wave i:nth-child(4){animation-delay:-.35s}.error .orb{color:var(--orange);border-color:rgba(255,118,94,.5)}",
    ".confirm{display:flex;max-width:min(280px,calc(100vw - 24px));align-items:center;gap:10px;border:1px solid rgba(255,255,255,.12);border-radius:16px;background:rgba(9,18,32,.96);padding:9px 10px 9px 12px;box-shadow:0 16px 48px rgba(0,0,0,.3);backdrop-filter:blur(18px);pointer-events:auto}.confirm span{color:#e9eef5;font-size:11px;font-weight:700;line-height:1.35}.choice{display:grid;width:30px;height:30px;flex:0 0 auto;place-items:center;border:0;border-radius:50%;background:var(--gold);color:#101827;cursor:pointer;font-size:15px;font-weight:950}.choice.no{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#d5dce6}",
    ".spot{position:fixed;border:2px solid var(--gold);border-radius:10px;box-shadow:0 0 0 5px rgba(255,211,107,.18),0 14px 36px rgba(11,22,37,.2);pointer-events:none;transition:all .18s ease}",
    ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}",
    "@keyframes pulse{from{opacity:.8;transform:scale(.9)}to{opacity:0;transform:scale(1.55)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes voice{to{height:17px;opacity:.55}}",
    "@media(max-width:420px){.dock{right:13px;bottom:13px}}",
    "@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;transition-duration:.001ms!important}}",
  ].join("");
  const root = document.createElement("div");
  shadow.append(style, root);

  function render() {
    root.innerHTML = `<div class="dock ${state.status}">
      ${state.pending ? `<div class="confirm" role="dialog" aria-label="Confirm Saarthi action"><span>${escape(state.message)}</span><button class="choice" data-action="approve" aria-label="Allow">✓</button><button class="choice no" data-action="reject" aria-label="Cancel">×</button></div>` : ""}
      <button class="orb" data-action="voice" aria-label="${active() ? "End Saarthi conversation" : "Talk to this page with Saarthi"}" title="${active() ? "End conversation" : "Talk to this page"}"><span class="halo"></span><span class="sweep"></span>${wave()}</button>
      <span class="sr" aria-live="polite">${escape(state.message)}</span>
    </div>`;
  }

  function wave() {
    return '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  }

  function set(next) { Object.assign(state, next); render(); }
  function active() { return ["connecting", "listening", "thinking", "speaking", "acting"].includes(state.status); }
  function escape(value) { return String(value || "").replace(/[&<>\"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '\"': "&quot;" })[char]); }

  async function startVoice() {
    if (active()) return stopVoice();
    if (!consented) {
      set({
        pending: { kind: "consent" },
        message: "Share mic and visible page context?",
      });
      return;
    }
    set({ status: "connecting", message: "Connecting" });
    const response = await chrome.runtime.sendMessage({ target: "worker", type: "VOICE_START", context: snapshot() });
    if (!response?.ok) set({ status: "error", message: response?.error || "Saarthi could not start." });
  }

  async function stopVoice() {
    settleApproval(false);
    await chrome.runtime.sendMessage({ target: "worker", type: "VOICE_STOP" }).catch(() => {});
    set({ status: "idle", pending: null, message: "Conversation ended. Ask again whenever you need me." });
  }

  async function handleTool(call) {
    if (call?.name === "read_current_page") return snapshot();
    if (call?.name !== "interact_with_page") return { ok: false, error: "Unknown page tool." };
    let args;
    try { args = JSON.parse(call.arguments || "{}"); } catch { args = {}; }
    return interact(args);
  }

  async function interact(args) {
    const element = elements.get(args.elementId);
    if (!element?.isConnected) return { ok: false, error: "That control is no longer on the page." };
    if (!visible(element)) return { ok: false, error: "That control is currently hidden or off-screen." };
    if (element.matches(":disabled,[aria-disabled='true']")) return { ok: false, error: "That control is disabled." };

    const action = args.action;
    if (["highlight", "focus"].includes(action)) {
      pointTo(element);
      if (action === "focus") element.focus?.({ preventScroll: true });
      return { ok: true, action, label: label(element) };
    }
    if (!["click", "fill"].includes(action)) return { ok: false, error: "Unsupported page action." };
    if (action === "click" && dangerous(label(element))) {
      return { ok: false, error: "For safety, Saarthi can point to this sensitive action but will not perform it." };
    }
    if (action === "fill" && !isTextControl(element)) return { ok: false, error: "That control cannot accept text." };
    if (action === "fill" && sensitive(element)) return { ok: false, error: "Saarthi will not fill passwords, payment data, one-time codes, or file fields." };

    pointTo(element);
    const value = String(args.value || "").slice(0, 300);
    const approved = await approve(action, element, value);
    if (!approved) return { ok: false, error: "The user cancelled the page change." };
    if (action === "click") setTimeout(() => element.click(), 80);
    else setValue(element, value);
    return { ok: true, action, label: label(element) };
  }

  function approve(action, element, value) {
    return new Promise((resolve) => {
      resolveApproval = resolve;
      const prompt = action === "fill" ? `Enter “${value.slice(0, 80)}” in ${label(element) || "this field"}?` : `Click “${label(element) || "this control"}”?`;
      set({ pending: { action }, status: "acting", message: prompt });
      requestAnimationFrame(() => shadow.querySelector("[data-action=approve]")?.focus());
    });
  }

  function settleApproval(allowed) {
    if (!resolveApproval) return;
    const resolve = resolveApproval;
    resolveApproval = null;
    set({ pending: null, status: "acting", message: allowed ? "Applying that change…" : "Cancelled." });
    resolve(allowed);
  }

  function setValue(element, value) {
    if (element.isContentEditable) {
      element.focus();
      element.textContent = value;
      element.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: value }));
      return;
    }
    const prototype = element.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) setter.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.focus();
  }

  function snapshot() {
    elements.clear();
    const target = document.elementFromPoint(cursor.x, cursor.y)?.closest?.(controlSelector());
    return {
      site: {
        host: location.hostname,
        url: cleanUrl(location.href),
        title: document.title.slice(0, 180),
        description: document.querySelector('meta[name="description"]')?.content?.slice(0, 300) || "",
        language: document.documentElement.lang || navigator.language,
        viewport: `${innerWidth}×${innerHeight}`,
      },
      pointer: target ? describe(target) : {},
      headings: [...document.querySelectorAll("h1,h2,h3")].filter(visible).slice(0, 12).map((node) => text(node).slice(0, 180)),
      visibleText: visiblePageText(),
      controls: [...document.querySelectorAll(controlSelector())].filter((node) => !privateNode(node) && visible(node)).slice(0, 50).map(describe),
    };
  }

  function describe(element) {
    if (!element?.tagName || privateNode(element)) return {};
    let elementId = ids.get(element);
    if (!elementId) { elementId = `e${++sequence}`; ids.set(element, elementId); }
    elements.set(elementId, element);
    const rect = element.getBoundingClientRect();
    return {
      elementId,
      kind: (element.getAttribute("role") || element.tagName).toLowerCase(),
      type: element.getAttribute("type") || (element.isContentEditable ? "contenteditable" : ""),
      label: label(element).slice(0, 240),
      placeholder: (element.getAttribute("placeholder") || "").slice(0, 160),
      disabled: Boolean(element.disabled || element.getAttribute("aria-disabled") === "true"),
      location: position(rect),
    };
  }

  function label(element) {
    const labelled = element.getAttribute?.("aria-labelledby");
    const byId = labelled ? labelled.split(/\s+/).map((id) => text(document.getElementById(id))).join(" ") : "";
    const fieldLabel = element.id ? text(document.querySelector(`label[for="${cssEscape(element.id)}"]`)) : text(element.closest?.("label"));
    return (element.getAttribute?.("aria-label") || byId || fieldLabel || text(element) || element.getAttribute?.("title") || element.getAttribute?.("placeholder") || element.getAttribute?.("name") || element.tagName || "").replace(/\s+/g, " ").trim();
  }

  function visiblePageText() {
    const walker = document.createTreeWalker(document.querySelector("main,[role='main']") || document.body, NodeFilter.SHOW_TEXT);
    const parts = [];
    let length = 0;
    while (walker.nextNode() && length < 6500) {
      const parent = walker.currentNode.parentElement;
      if (!parent || privateNode(parent) || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) continue;
      const value = walker.currentNode.textContent?.replace(/\s+/g, " ").trim();
      if (!value || !visible(parent)) continue;
      parts.push(value); length += value.length + 1;
    }
    return parts.join(" ").slice(0, 6500);
  }

  function pointTo(element) {
    element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    setTimeout(() => {
      shadow.querySelector(".spot")?.remove();
      const rect = element.getBoundingClientRect();
      const spot = document.createElement("div");
      spot.className = "spot";
      spot.style.cssText = `left:${Math.max(4, rect.left - 5)}px;top:${Math.max(4, rect.top - 5)}px;width:${rect.width + 10}px;height:${rect.height + 10}px`;
      root.appendChild(spot);
      setTimeout(() => spot.remove(), 5200);
    }, 240);
  }

  function visible(node) {
    if (!node?.getBoundingClientRect) return false;
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && rect.width > 2 && rect.height > 2 && rect.bottom >= 0 && rect.right >= 0 && rect.top <= innerHeight && rect.left <= innerWidth;
  }
  function isTextControl(node) { return ["INPUT", "TEXTAREA"].includes(node.tagName) || node.isContentEditable; }
  function sensitive(node) { return ["password", "file", "hidden"].includes(node.type) || /^(cc-|one-time-code|current-password|new-password)/i.test(node.autocomplete || ""); }
  function dangerous(value) { return /\b(send|delete|remove|trash|spam|archive|logout|sign out|pay|buy|purchase|checkout|place order|submit)\b/i.test(value); }
  function privateNode(node) { return Boolean(node?.closest?.("[data-saarthi-private],[data-saarthi-ignore]")); }
  function text(node) { return (node?.innerText || node?.textContent || "").replace(/\s+/g, " ").trim(); }
  function position(rect) { return `${rect.top < innerHeight / 3 ? "top" : rect.bottom > innerHeight * 2 / 3 ? "bottom" : "middle"} ${rect.left < innerWidth / 3 ? "left" : rect.right > innerWidth * 2 / 3 ? "right" : "center"}`; }
  function controlSelector() { return "a[href],button,input:not([type=hidden]),select,textarea,summary,[contenteditable=true],[role=button],[role=link],[tabindex]:not([tabindex='-1'])"; }
  function cleanUrl(value) { try { const url = new URL(value); url.search = ""; url.hash = ""; return url.toString(); } catch { return location.origin; } }
  function cssEscape(value) { return CSS?.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&"); }

  function destroy() {
    stopVoice();
    removeEventListener("pointermove", trackPointer);
    host.remove();
    delete globalThis.__saarthiExtension;
  }
  function trackPointer(event) { if (!event.composedPath?.().includes(host)) cursor = { x: event.clientX, y: event.clientY }; }

  shadow.addEventListener("click", (event) => {
    const action = event.target?.closest?.("[data-action]")?.dataset.action;
    if (action === "voice") startVoice();
    else if (action === "approve" && state.pending?.kind === "consent") {
      consented = true;
      set({ pending: null });
      startVoice();
    }
    else if (action === "approve") settleApproval(true);
    else if (action === "reject" && state.pending?.kind === "consent") {
      set({ pending: null, message: "No page content was shared. Start whenever you’re ready." });
    }
    else if (action === "reject") settleApproval(false);
  });
  shadow.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { if (state.pending) settleApproval(false); else if (active()) stopVoice(); }
  });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.target !== "content") return;
    if (message.type === "OPEN") { render(); sendResponse({ ok: true }); }
    else if (message.type === "MIC_GRANTED") {
      set({ status: "idle" });
      startVoice();
      sendResponse({ ok: true });
    }
    else if (message.type === "VOICE_STATE") { set({ status: message.status, message: message.message }); sendResponse({ ok: true }); }
    else if (message.type === "TOOL_CALL") { handleTool(message.call).then(sendResponse).catch((error) => sendResponse({ ok: false, error: error?.message || "Page action failed." })); return true; }
  });
  addEventListener("pointermove", trackPointer, { passive: true });
  addEventListener("pagehide", () => chrome.runtime.sendMessage({ target: "worker", type: "VOICE_STOP" }).catch(() => {}));
  render();
})();
