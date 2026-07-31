(function () {
  if (window.__saarthi) return;

  var script =
    document.currentScript ||
    Array.from(document.scripts).reverse().find(function (node) {
      return node.src && node.src.includes("/widget.js");
    });
  var globals = window.SaarthiConfig || {};
  var scriptUrl = new URL(script && script.src ? script.src : location.href);

  function option(name, fallback) {
    var value = script && script.dataset ? script.dataset[name] : null;
    return value || globals[name] || fallback;
  }

  var config = {
    apiBase: option("apiBase", scriptUrl.origin).replace(/\/$/, ""),
    siteId: option("siteId", location.hostname || "website"),
    accent: option("accent", "#ffcc66"),
    greeting: option("greeting", "Ask me about this page."),
    position: option("position", "right") === "left" ? "left" : "right",
  };
  var state = { status: "idle", message: config.greeting, pending: null };
  var call = null;
  var resolveApproval = null;
  var elements = new Map();
  var ids = new WeakMap();
  var sequence = 0;
  var cursor = { x: innerWidth / 2, y: innerHeight / 2 };

  var host = document.createElement("div");
  host.id = "saarthi-widget";
  host.dataset.saarthiPrivate = "true";
  var shadow = host.attachShadow({ mode: "open" });
  document.documentElement.appendChild(host);
  window.__saarthi = { destroy: destroy };

  var style = document.createElement("style");
  if (script && script.nonce) style.nonce = script.nonce;
  style.textContent = [
    ":host{all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8fafc}",
    "*{box-sizing:border-box}button,input{font:inherit}",
    ".dock{position:fixed;right:18px;bottom:18px;display:grid;justify-items:end;gap:10px;--accent:#ffcc66}",
    ".dock.left{right:auto;left:20px;justify-items:start}",
    ".orb{position:relative;display:grid;width:54px;height:54px;place-items:center;border:1px solid rgba(255,255,255,.2);border-radius:50%;background:radial-gradient(circle at 35% 28%,#25364e,#0b1422 67%);color:#fff;box-shadow:0 15px 42px rgba(5,10,20,.32),inset 0 1px rgba(255,255,255,.1);cursor:pointer;pointer-events:auto;transition:transform .18s ease,box-shadow .18s ease}.orb:hover{transform:translateY(-2px) scale(1.03)}",
    ".halo,.sweep{position:absolute;inset:-4px;border-radius:inherit;pointer-events:none}.halo{border:1.5px solid var(--accent);opacity:0}.sweep{display:none;background:conic-gradient(from 0deg,transparent 0 55%,var(--accent));-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 2px),#000 0);mask:radial-gradient(farthest-side,transparent calc(100% - 2px),#000 0)}",
    ".wave{display:flex;height:18px;align-items:center;gap:2.5px}.wave i{width:2.5px;height:6px;border-radius:9px;background:currentColor;opacity:.9}.wave i:nth-child(2),.wave i:nth-child(4){height:11px}.wave i:nth-child(3){height:16px}",
    ".listening .orb,.speaking .orb,.thinking .orb,.connecting .orb,.acting .orb{color:var(--accent)}.listening .halo{animation:pulse 1.45s ease-out infinite}.thinking .sweep,.connecting .sweep,.acting .sweep{display:block;animation:spin 1s linear infinite}.speaking .wave i{animation:voice .72s ease-in-out infinite alternate}.speaking .wave i:nth-child(2){animation-delay:-.25s}.speaking .wave i:nth-child(3){animation-delay:-.5s}.speaking .wave i:nth-child(4){animation-delay:-.35s}.error .orb{color:#ff765e;border-color:rgba(255,118,94,.5)}",
    ".confirm{display:flex;max-width:min(300px,calc(100vw - 24px));align-items:center;gap:10px;border:1px solid rgba(255,255,255,.12);border-radius:16px;background:rgba(9,18,32,.96);padding:9px 10px 9px 12px;box-shadow:0 16px 48px rgba(0,0,0,.3);backdrop-filter:blur(18px);pointer-events:auto}.confirm span{color:#e9eef5;font-size:11px;font-weight:700;line-height:1.35}.choice{display:grid;width:30px;height:30px;flex:0 0 auto;place-items:center;border:0;border-radius:50%;background:var(--accent);color:#101827;cursor:pointer;font-size:15px;font-weight:950}.choice.no{border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#d5dce6}",
    ".spot{position:fixed;border:2px solid var(--accent);border-radius:10px;box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 18%,transparent);pointer-events:none;transition:all .2s ease}",
    ".sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap}",
    "@keyframes pulse{from{opacity:.8;transform:scale(.9)}to{opacity:0;transform:scale(1.55)}}@keyframes spin{to{transform:rotate(360deg)}}@keyframes voice{to{height:17px;opacity:.55}}",
    "@media(max-width:420px){.dock{right:13px;bottom:13px}.dock.left{left:13px}}",
    "@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;transition-duration:.001ms!important}}",
  ].join("");
  var root = document.createElement("div");
  shadow.append(style, root);

  function wave() {
    return '<span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
  }

  function active() {
    return ["connecting", "listening", "thinking", "speaking", "acting"].includes(state.status);
  }

  function render() {
    var pending = state.pending;
    root.innerHTML =
      '<div class="dock ' + config.position + " " + state.status + '" style="--accent:' + escape(config.accent) + '">' +
      (pending ? '<div class="confirm" role="dialog" aria-label="Confirm Saarthi action"><span>' + escape(state.message) + '</span><button class="choice" data-action="approve" aria-label="Allow">✓</button><button class="choice no" data-action="reject" aria-label="Cancel">×</button></div>' : "") +
      '<button class="orb" data-action="voice" aria-label="' + (active() ? "End Saarthi conversation" : "Talk to this page with Saarthi") + '" title="' + (active() ? "End conversation" : "Talk to this page") + '"><span class="halo"></span><span class="sweep"></span>' + wave() + '</button>' +
      '<span class="sr" aria-live="polite">' + escape(state.message) + '</span></div>';
  }

  function set(next) {
    Object.assign(state, next);
    render();
  }

  function escape(value) {
    return String(value || "").replace(/[&<>"]/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[char];
    });
  }

  async function start() {
    if (call) return stop("Conversation ended.");
    if (!window.WebSocket || !window.AudioContext || !navigator.mediaDevices?.getUserMedia) {
      return set({ status: "error", message: "Voice is not supported in this browser." });
    }

    set({ status: "connecting", message: "Connecting" });
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      var response = await fetch(config.apiBase + "/api/realtime/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ context: snapshot() }),
      });
      var data = await response.json().catch(function () { return {}; });
      if (!response.ok || !data.token) {
        stream.getTracks().forEach(function (track) { track.stop(); });
        throw new Error(data.error || "Gemini Live session could not start.");
      }
      var url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=" + encodeURIComponent(data.token);
      var socket = new WebSocket(url);
      call = {
        socket: socket, stream: stream, ready: false, timer: null,
        inputContext: null, inputSource: null, processor: null,
        outputContext: null, outputSources: new Set(), nextPlayback: 0,
      };
      socket.onopen = function () {
        socket.send(JSON.stringify({ setup: { model: "models/" + data.model } }));
      };
      socket.onmessage = onGeminiEvent;
      socket.onerror = function () {
        if (call?.socket === socket) stop("The Gemini Live connection failed.", "error");
      };
      socket.onclose = function (event) {
        if (call?.socket === socket) stop(event.reason || "The Gemini Live connection ended.", "error");
      };
    } catch (error) {
      stop(error?.message || "Saarthi could not start.", "error");
    }
  }

  async function onGeminiEvent(event) {
    var message;
    try { message = JSON.parse(await frameText(event.data)); } catch { return; }
    if (message.error) return stop(message.error.message || "Gemini Live reported an error.", "error");
    if (message.setupComplete && call) {
      call.ready = true;
      await startInput(call);
      set({ status: "listening", message: "Listening. Ask what this page does or where something is." });
    }
    var content = message.serverContent;
    if (content?.inputTranscription?.text) set({ status: "thinking", message: "Understanding your request…" });
    if (content?.interrupted) {
      clearPlayback(call);
      set({ status: "listening", message: "Listening" });
    }
    for (var part of content?.modelTurn?.parts || []) {
      var audio = part.inlineData || part.inline_data;
      if (audio?.data && /audio\/(pcm|raw)/i.test(audio.mimeType || audio.mime_type || "audio/pcm")) {
        set({ status: "speaking", message: content.outputTranscription?.text || "Responding…" });
        await playAudio(audio.data);
      }
    }
    if (content?.turnComplete && call) {
      clearTimeout(call.timer);
      var delay = Math.max(0, (call.nextPlayback - (call.outputContext?.currentTime || 0)) * 1000);
      call.timer = setTimeout(function () {
        if (call) set({ status: "listening", message: "Listening. Ask another question." });
      }, delay + 120);
    }
    if (message.toolCall?.functionCalls?.length) {
      set({ status: "acting", message: "Checking the page…" });
      var responses = [];
      for (var item of message.toolCall.functionCalls) {
        responses.push({ id: item.id, name: item.name, response: { result: await runTool(item) } });
      }
      send({ toolResponse: { functionResponses: responses } });
    }
  }

  async function frameText(data) {
    if (typeof data === "string") return data;
    if (data instanceof Blob) return data.text();
    return new TextDecoder().decode(data);
  }

  async function runTool(item) {
    if (item.name === "read_current_page") return snapshot();
    var args = item.args || {};
    set({ status: "acting", message: "Checking that control…" });
    return interact(args);
  }

  async function interact(args) {
    var element = elements.get(args.elementId);
    if (!element || !element.isConnected) return { ok: false, error: "That control is no longer visible." };
    if (!visible(element)) return { ok: false, error: "That control is currently off-screen or hidden." };
    var action = args.action;
    if (action === "highlight" || action === "focus") {
      pointTo(element);
      if (action === "focus" && typeof element.focus === "function") element.focus({ preventScroll: true });
      return { ok: true, action: action, label: label(element) };
    }
    if (!["click", "fill"].includes(action)) return { ok: false, error: "Unsupported page action." };
    if (action === "fill" && !["INPUT", "TEXTAREA"].includes(element.tagName)) {
      return { ok: false, error: "That control cannot accept text." };
    }
    if (action === "fill" && ["password", "file", "hidden"].includes(element.type)) {
      return { ok: false, error: "Saarthi will not fill sensitive or file fields." };
    }
    if (action === "fill" && /^(cc-|one-time-code|current-password|new-password)/i.test(element.autocomplete || "")) {
      return { ok: false, error: "Saarthi will not fill payment, password, or one-time-code fields." };
    }

    pointTo(element);
    var allowed = await approve(action, element, args.value);
    if (!allowed) return { ok: false, error: "The user cancelled the page change." };
    if (action === "click") element.click();
    else setValue(element, String(args.value || "").slice(0, 500));
    return { ok: true, action: action, label: label(element) };
  }

  function approve(action, element, value) {
    return new Promise(function (resolve) {
      resolveApproval = resolve;
      var detail = action === "fill" ? 'Enter “‘' + String(value || "").slice(0, 60) + '” in ' : "Click ";
      set({ pending: { action: action }, status: "acting", message: detail + (label(element) || "this control") + "?" });
    });
  }

  function settleApproval(allowed) {
    var resolve = resolveApproval;
    resolveApproval = null;
    set({ pending: null, status: "acting", message: allowed ? "Applying that change…" : "Cancelled." });
    if (resolve) resolve(allowed);
  }

  function setValue(element, value) {
    var descriptor = Object.getOwnPropertyDescriptor(
      element.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      "value",
    );
    if (descriptor?.set) descriptor.set.call(element, value);
    else element.value = value;
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    element.focus();
  }

  function send(event) {
    if (call?.socket.readyState === WebSocket.OPEN) call.socket.send(JSON.stringify(event));
  }

  async function startInput(current) {
    var context = new AudioContext();
    await context.resume();
    var source = context.createMediaStreamSource(current.stream);
    var processor = context.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = function (event) {
      if (call !== current || !current.ready || current.socket.readyState !== WebSocket.OPEN) return;
      var pcm = toPcm16(event.inputBuffer.getChannelData(0), context.sampleRate, 16000);
      send({ realtimeInput: { audio: { data: base64(pcm), mimeType: "audio/pcm;rate=16000" } } });
    };
    source.connect(processor);
    processor.connect(context.destination);
    Object.assign(current, { inputContext: context, inputSource: source, processor: processor });
  }

  async function playAudio(encoded) {
    var current = call;
    if (!current) return;
    if (!current.outputContext) {
      current.outputContext = new AudioContext({ sampleRate: 24000 });
      await current.outputContext.resume();
    }
    var bytes = fromBase64(encoded);
    var samples = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
    var buffer = current.outputContext.createBuffer(1, samples.length, 24000);
    var channel = buffer.getChannelData(0);
    for (var index = 0; index < samples.length; index++) channel[index] = samples[index] / 32768;
    var source = current.outputContext.createBufferSource();
    source.buffer = buffer;
    source.connect(current.outputContext.destination);
    source.onended = function () { current.outputSources.delete(source); };
    current.outputSources.add(source);
    var startAt = Math.max(current.outputContext.currentTime + 0.02, current.nextPlayback);
    source.start(startAt);
    current.nextPlayback = startAt + buffer.duration;
  }

  function toPcm16(input, inputRate, outputRate) {
    var ratio = inputRate / outputRate;
    var output = new Int16Array(Math.max(1, Math.floor(input.length / ratio)));
    for (var index = 0; index < output.length; index++) {
      var startAt = Math.floor(index * ratio);
      var endAt = Math.max(startAt + 1, Math.floor((index + 1) * ratio));
      var sum = 0;
      for (var cursorAt = startAt; cursorAt < endAt && cursorAt < input.length; cursorAt++) sum += input[cursorAt];
      var sample = Math.max(-1, Math.min(1, sum / (endAt - startAt)));
      output[index] = sample < 0 ? sample * 32768 : sample * 32767;
    }
    return new Uint8Array(output.buffer);
  }

  function base64(bytes) {
    var binary = "";
    for (var index = 0; index < bytes.length; index += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
    }
    return btoa(binary);
  }

  function fromBase64(value) {
    var binary = atob(value);
    var bytes = new Uint8Array(binary.length);
    for (var index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function clearPlayback(current) {
    if (!current) return;
    current.outputSources.forEach(function (source) { try { source.stop(); } catch {} });
    current.outputSources.clear();
    current.nextPlayback = current.outputContext?.currentTime || 0;
  }

  function stop(message, status) {
    if (resolveApproval) {
      var resolve = resolveApproval;
      resolveApproval = null;
      resolve(false);
    }
    closeCall();
    set({ pending: null, status: status || "idle", message: message || config.greeting });
  }

  function closeCall() {
    var current = call;
    call = null;
    if (!current) return;
    clearTimeout(current.timer);
    current.stream?.getTracks().forEach(function (track) { track.stop(); });
    if (current.processor) current.processor.onaudioprocess = null;
    try { current.processor?.disconnect(); } catch {}
    try { current.inputSource?.disconnect(); } catch {}
    current.inputContext?.close().catch(function () {});
    clearPlayback(current);
    current.outputContext?.close().catch(function () {});
    try { current.socket.close(); } catch {}
  }

  function snapshot() {
    elements.clear();
    var target = document.elementFromPoint(cursor.x, cursor.y);
    var interactive = target?.closest?.(controlSelector());
    var controls = Array.from(document.querySelectorAll(controlSelector()))
      .filter(function (node) { return !privateNode(node) && visible(node); })
      .slice(0, 40)
      .map(describe);
    return {
      site: {
        id: config.siteId,
        url: cleanUrl(location.href),
        title: document.title.slice(0, 180),
        description: document.querySelector('meta[name="description"]')?.content?.slice(0, 300) || "",
        language: document.documentElement.lang || navigator.language,
        viewport: innerWidth + "×" + innerHeight,
      },
      pointer: interactive ? describe(interactive) : describe(target),
      headings: Array.from(document.querySelectorAll("h1,h2,h3"))
        .filter(visible).slice(0, 12).map(function (node) { return text(node).slice(0, 180); }),
      visibleText: visiblePageText(),
      controls: controls,
    };
  }

  function describe(element) {
    if (!element?.tagName || privateNode(element)) return {};
    var elementId = ids.get(element);
    if (!elementId) {
      elementId = "e" + (++sequence);
      ids.set(element, elementId);
    }
    elements.set(elementId, element);
    var rect = element.getBoundingClientRect();
    return {
      elementId: elementId,
      kind: (element.getAttribute("role") || element.tagName).toLowerCase(),
      type: element.getAttribute("type") || "",
      label: label(element).slice(0, 240),
      placeholder: (element.getAttribute("placeholder") || "").slice(0, 160),
      disabled: Boolean(element.disabled || element.getAttribute("aria-disabled") === "true"),
      location: position(rect),
    };
  }

  function label(element) {
    var aria = element.getAttribute?.("aria-label");
    var labelled = element.getAttribute?.("aria-labelledby");
    var byId = labelled
      ? labelled.split(/\s+/).map(function (value) { return text(document.getElementById(value)); }).join(" ")
      : "";
    var fieldLabel = element.id
      ? text(document.querySelector('label[for="' + cssEscape(element.id) + '"]'))
      : text(element.closest?.("label"));
    return (aria || byId || fieldLabel || text(element) || element.getAttribute?.("title") ||
      element.getAttribute?.("placeholder") || element.getAttribute?.("name") || element.tagName || "")
      .replace(/\s+/g, " ").trim();
  }

  function text(node) {
    return (node?.innerText || node?.textContent || "").replace(/\s+/g, " ").trim();
  }

  function visiblePageText() {
    var rootNode = document.querySelector("main,[role='main']") || document.body;
    var walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
    var parts = [];
    var length = 0;
    while (walker.nextNode() && length < 6000) {
      var parent = walker.currentNode.parentElement;
      if (!parent || privateNode(parent) || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(parent.tagName)) continue;
      var value = walker.currentNode.textContent?.replace(/\s+/g, " ").trim();
      if (!value || !visible(parent)) continue;
      parts.push(value);
      length += value.length + 1;
    }
    return parts.join(" ").slice(0, 6000);
  }

  function position(rect) {
    var vertical = rect.top < innerHeight / 3 ? "top" : rect.bottom > innerHeight * 2 / 3 ? "bottom" : "middle";
    var horizontal = rect.left < innerWidth / 3 ? "left" : rect.right > innerWidth * 2 / 3 ? "right" : "center";
    return vertical + " " + horizontal;
  }

  function controlSelector() {
    return "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[tabindex]:not([tabindex='-1'])";
  }

  function visible(node) {
    if (!node?.getBoundingClientRect) return false;
    var style = getComputedStyle(node);
    var rect = node.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 &&
      rect.width > 2 && rect.height > 2 && rect.bottom >= 0 && rect.right >= 0 &&
      rect.top <= innerHeight && rect.left <= innerWidth;
  }

  function privateNode(node) {
    return Boolean(node?.closest?.("[data-saarthi-private],[data-saarthi-ignore]"));
  }

  function cleanUrl(value) {
    try {
      var url = new URL(value, location.href);
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch { return location.origin; }
  }

  function cssEscape(value) {
    return window.CSS?.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function pointTo(element) {
    element.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    requestAnimationFrame(function () {
      var old = shadow.querySelector(".spot");
      if (old) old.remove();
      var rect = element.getBoundingClientRect();
      var spot = document.createElement("div");
      spot.className = "spot";
      spot.style.cssText = "left:" + Math.max(4, rect.left - 5) + "px;top:" + Math.max(4, rect.top - 5) +
        "px;width:" + (rect.width + 10) + "px;height:" + (rect.height + 10) + "px";
      root.appendChild(spot);
      setTimeout(function () { spot.remove(); }, 5000);
    });
  }

  function trackPointer(event) {
    if (event.composedPath?.().includes(host)) return;
    cursor = { x: event.clientX, y: event.clientY };
  }

  function destroy() {
    closeCall();
    removeEventListener("pointermove", trackPointer);
    host.remove();
    delete window.__saarthi;
  }

  shadow.addEventListener("click", function (event) {
    var action = event.target?.closest?.("[data-action]")?.dataset.action;
    if (action === "voice") start();
    else if (action === "approve") settleApproval(true);
    else if (action === "reject") settleApproval(false);
  });
  shadow.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && call) stop("Conversation ended.");
  });
  addEventListener("pointermove", trackPointer, { passive: true });
  addEventListener("pagehide", closeCall);
  render();
})();
