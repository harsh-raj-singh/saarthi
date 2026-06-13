(function () {
  if (window.__saarthiWidgetLoaded) return;
  window.__saarthiWidgetLoaded = true;

  var currentScript =
    document.currentScript ||
    Array.prototype.slice.call(document.scripts).reverse().find(function (script) {
      return script.src && script.src.indexOf("/widget.js") !== -1;
    });

  var scriptUrl = currentScript && currentScript.src ? new URL(currentScript.src) : new URL(window.location.href);
  var globalConfig = window.SaarthiConfig || {};
  var apiBase = configValue("apiBase", scriptUrl.origin).replace(/\/$/, "");
  var siteId = configValue("siteId", "demo");
  var config = {
    color: configValue("color", "#22c55e"),
    greeting: configValue("greeting", "Need help with this page?"),
    position: configValue("position", "bottom-right") === "bottom-left" ? "bottom-left" : "bottom-right",
    preferredLanguage: normalizeLanguage(configValue("lang", configValue("preferredLanguage", "auto"))),
  };

  var sessionKey = "saarthi:session:" + siteId;
  var sessionId = readStorage(sessionKey) || uuid();
  writeStorage(sessionKey, sessionId);

  var state = {
    open: false,
    status: "idle",
    message: config.greeting,
    cursor: {
      x: Math.round(window.innerWidth / 2),
      y: Math.round(window.innerHeight / 2),
    },
  };

  var activeCall = null;

  var host = document.createElement("div");
  host.id = "saarthi-widget-root";
  host.setAttribute("data-saarthi-private", "true");
  var shadow = host.attachShadow({ mode: "open" });
  document.documentElement.appendChild(host);

  var style = document.createElement("style");
  style.textContent = [
    ":host{all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#f8fafc}",
    "*{box-sizing:border-box}",
    "button{font:inherit}",
    ".wrap{position:fixed;right:22px;bottom:22px;display:grid;justify-items:end;gap:12px;pointer-events:none;--accent:#22c55e}",
    ".wrap.left{right:auto;left:22px;justify-items:start}",
    ".panel{width:min(320px,calc(100vw - 32px));overflow:hidden;border:1px solid rgba(255,255,255,.12);border-radius:18px;background:rgba(17,24,39,.94);box-shadow:0 24px 70px rgba(0,0,0,.3);backdrop-filter:blur(18px);pointer-events:auto}",
    ".panel.hidden{display:none}",
    ".header{display:flex;align-items:center;gap:10px;padding:12px;border-bottom:1px solid rgba(255,255,255,.1)}",
    ".avatar{display:grid;place-items:center;width:30px;height:30px;border-radius:10px;background:var(--accent);color:#07130d;font-size:13px;font-weight:900}",
    ".identity{min-width:0;flex:1}.name{font-size:14px;font-weight:900}.status{display:flex;align-items:center;gap:6px;margin-top:3px;color:#a7b0c0;font-size:11px;font-weight:700}",
    ".dot{width:7px;height:7px;border-radius:999px;background:#64748b}.active .dot{background:var(--accent);box-shadow:0 0 0 5px rgba(34,197,94,.16)}.error .dot{background:#fb923c;box-shadow:0 0 0 5px rgba(251,146,60,.14)}",
    ".close{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:10px;background:rgba(255,255,255,.06);color:#cbd5e1;cursor:pointer}",
    ".body{display:grid;gap:12px;padding:12px}",
    ".context{overflow:hidden;border:1px solid rgba(255,255,255,.1);border-radius:12px;background:rgba(255,255,255,.05);padding:10px;color:#cbd5e1;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;line-height:1.4;text-overflow:ellipsis;white-space:nowrap}",
    ".message{min-height:58px;border-radius:14px;background:rgba(255,255,255,.06);padding:12px;color:#f8fafc;font-size:13px;font-weight:650;line-height:1.45}",
    ".action{display:flex;align-items:center;justify-content:center;gap:9px;min-height:44px;width:100%;border:1px solid transparent;border-radius:12px;background:var(--accent);color:#07130d;cursor:pointer;font-size:13px;font-weight:900}",
    ".action.secondary{border-color:rgba(255,255,255,.14);background:transparent;color:#e2e8f0}",
    ".hint{color:#94a3b8;font-size:10.5px;font-weight:700;line-height:1.45;text-align:center}",
    ".fab{position:relative;display:grid;place-items:center;width:54px;height:54px;border:0;border-radius:999px;background:#111827;color:white;box-shadow:0 14px 40px rgba(15,23,42,.28);cursor:pointer;pointer-events:auto;transition:transform .16s ease}",
    ".fab:hover{transform:scale(1.04)}.fab svg{width:23px;height:23px}.fab.active svg{color:var(--accent)}",
    ".ring{position:absolute;inset:-3px;border:1.5px solid var(--accent);border-radius:inherit;opacity:0}.fab.active .ring{animation:saarthi-ring 1.2s ease-out infinite}",
    "@keyframes saarthi-ring{0%{opacity:.75;transform:scale(.92)}100%{opacity:0;transform:scale(1.55)}}",
    "@media(max-width:420px){.wrap{right:16px;bottom:16px}.wrap.left{left:16px}.panel{width:calc(100vw - 32px)}}",
    "@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.001ms!important;transition-duration:.001ms!important}}",
  ].join("");

  var root = document.createElement("div");
  shadow.appendChild(style);
  shadow.appendChild(root);

  function configValue(name, fallback) {
    var dataKey = name.replace(/[A-Z]/g, function (match) {
      return "-" + match.toLowerCase();
    });
    var datasetKey = dataKey.replace(/-([a-z])/g, function (_, letter) {
      return letter.toUpperCase();
    });
    return (
      (currentScript && currentScript.dataset && currentScript.dataset[datasetKey]) ||
      globalConfig[name] ||
      fallback
    );
  }

  function normalizeLanguage(value) {
    value = String(value || "auto").toLowerCase();
    if (value === "hi" || value === "hindi") return "hi";
    if (value === "hinglish" || value === "hi-en") return "hinglish";
    if (value === "en" || value === "english") return "en";
    return "auto";
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "saarthi_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function readStorage(key) {
    try {
      return window.localStorage ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      if (window.localStorage) localStorage.setItem(key, value);
    } catch {
      // Storage can be blocked in some embeds; the widget still works for this tab.
    }
  }

  function micSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3M8 21h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  function statusText() {
    if (state.status === "connecting") return "connecting";
    if (state.status === "listening") return "listening";
    if (state.status === "thinking") return "thinking";
    if (state.status === "speaking") return "answering";
    if (state.status === "error") return "needs attention";
    return "ready";
  }

  function isActive() {
    return state.status === "connecting" || state.status === "listening" || state.status === "thinking" || state.status === "speaking";
  }

  function render() {
    var active = isActive();
    var position = config.position === "bottom-left" ? "left" : "";
    root.innerHTML =
      '<div class="wrap ' +
      position +
      '" style="--accent:' +
      escapeHtml(config.color) +
      '">' +
      '<section class="panel ' +
      (state.open ? "" : "hidden") +
      '" aria-live="polite">' +
      '<div class="header"><div class="avatar">S</div><div class="identity"><div class="name">Saarthi</div><div class="status ' +
      (state.status === "error" ? "error" : active ? "active" : "") +
      '"><span class="dot"></span><span>' +
      escapeHtml(statusText()) +
      '</span></div></div><button class="close" type="button" data-action="close" aria-label="Close Saarthi">x</button></div>' +
      '<div class="body"><div class="context">' +
      escapeHtml(contextPreview()) +
      '</div><div class="message">' +
      escapeHtml(state.message) +
      '</div><button class="action ' +
      (active ? "secondary" : "") +
      '" type="button" data-action="voice">' +
      micSvg() +
      "<span>" +
      (active ? "End voice turn" : "Ask with voice") +
      "</span></button>" +
      '<div class="hint">One short Realtime voice turn. Page context is sent only after you press the mic.</div></div></section>' +
      '<button class="fab ' +
      (active ? "active" : "") +
      '" type="button" data-action="voice" aria-label="' +
      (active ? "End Saarthi voice turn" : "Ask Saarthi") +
      '"><span class="ring"></span>' +
      micSvg() +
      "</button></div>";
  }

  function setState(next) {
    Object.assign(state, next);
    render();
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function startCall() {
    if (activeCall) return;

    if (!window.RTCPeerConnection || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setState({
        open: true,
        status: "error",
        message: "This browser does not support WebRTC voice.",
      });
      return;
    }

    var context;
    try {
      context = pageContext();
    } catch {
      setState({
        open: true,
        status: "error",
        message: "I could not read this page context. Move your cursor and try again.",
      });
      return;
    }

    setState({
      open: true,
      status: "connecting",
      message: "Opening a short voice turn...",
    });

    var pc = new RTCPeerConnection();
    var audio = document.createElement("audio");
    var dataChannel = pc.createDataChannel("oai-events");
    var call = {
      pc: pc,
      dataChannel: dataChannel,
      stream: null,
      audio: audio,
      doneTimer: null,
    };
    activeCall = call;

    audio.autoplay = true;
    audio.setAttribute("playsinline", "true");

    pc.ontrack = function (event) {
      audio.srcObject = event.streams[0];
      audio.play().catch(function () {
        setState({
          status: "error",
          message: "The browser blocked audio playback. Press the mic again to retry.",
        });
      });
    };

    pc.onconnectionstatechange = function () {
      if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
        stopCall("The voice connection ended. Press the mic to try again.", "error");
      }
    };

    dataChannel.addEventListener("open", function () {
      setState({
        status: "listening",
        message: "Listening. Ask what this is or what to do next.",
      });
    });
    dataChannel.addEventListener("message", handleRealtimeEvent);

    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (activeCall !== call) {
        stopStream(stream);
        return;
      }

      call.stream = stream;
      stream.getTracks().forEach(function (track) {
        pc.addTrack(track, stream);
      });

      var offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      var response = await fetch(apiBase + "/api/realtime/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Saarthi-Session": sessionId,
        },
        body: JSON.stringify({
          sdp: offer.sdp,
          siteId: siteId,
          sessionId: sessionId,
          context: context,
        }),
      });

      if (!response.ok) {
        throw new Error(await readError(response));
      }

      await pc.setRemoteDescription({
        type: "answer",
        sdp: await response.text(),
      });
    } catch (error) {
      stopCall(
        error && error.message ? error.message : "Saarthi could not start a voice turn.",
        "error",
      );
    }
  }

  async function readError(response) {
    try {
      var data = await response.clone().json();
      if (data && data.error) return data.error;
    } catch {
      // Fall through to text.
    }
    return (await response.text()) || "Voice turn failed.";
  }

  function handleRealtimeEvent(event) {
    var data;
    try {
      data = JSON.parse(event.data);
    } catch {
      return;
    }

    if (data.type === "input_audio_buffer.speech_started") {
      setState({ status: "listening", message: "I hear you. Keep going." });
    }

    if (data.type === "input_audio_buffer.speech_stopped") {
      setState({ status: "thinking", message: "Thinking through this page..." });
    }

    if (data.type === "response.created") {
      stopInput();
      setState({ status: "speaking", message: "Answering out loud." });
    }

    if (data.type === "response.done") {
      setState({ status: "idle", message: "Done. Press the mic to ask again." });
      if (activeCall) {
        var call = activeCall;
        call.doneTimer = window.setTimeout(function () {
          if (activeCall === call) closeCall();
        }, 1500);
      }
    }

    if (data.type === "error" || data.error) {
      stopCall(
        data.error && data.error.message ? data.error.message : data.message || "The voice session reported an error.",
        "error",
      );
    }
  }

  function stopCall(message, status) {
    closeCall();
    setState({
      status: status || "idle",
      message: message || config.greeting,
    });
  }

  function closeCall() {
    if (!activeCall) return;
    if (activeCall.doneTimer) window.clearTimeout(activeCall.doneTimer);
    stopInput();
    try {
      activeCall.dataChannel.close();
    } catch {
      // Already closed.
    }
    try {
      activeCall.pc.close();
    } catch {
      // Already closed.
    }
    if (activeCall.audio) {
      activeCall.audio.pause();
      activeCall.audio.srcObject = null;
    }
    activeCall = null;
  }

  function stopInput() {
    if (activeCall && activeCall.stream) {
      stopStream(activeCall.stream);
      activeCall.stream = null;
    }
  }

  function stopStream(stream) {
    stream.getTracks().forEach(function (track) {
      track.stop();
    });
  }

  function updateCursor(event) {
    var path = event.composedPath ? event.composedPath() : [];
    if (path.indexOf(host) !== -1) return;
    state.cursor = {
      x: Math.max(0, Math.min(window.innerWidth, Math.round(event.clientX))),
      y: Math.max(0, Math.min(window.innerHeight, Math.round(event.clientY))),
    };
    if (state.open && !isActive()) render();
  }

  function pageContext() {
    var target = document.elementFromPoint(state.cursor.x, state.cursor.y);
    return {
      siteId: siteId,
      sessionId: sessionId,
      preferredLanguage: config.preferredLanguage,
      capturedAt: new Date().toISOString(),
      page: {
        url: safeUrl(window.location.href),
        title: document.title,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        scroll: { x: window.scrollX, y: window.scrollY },
        cursor: state.cursor,
      },
      element: describeElement(target),
      visibleControls: visibleControls(),
    };
  }

  function contextPreview() {
    var title = (document.title || new URL(window.location.href).hostname || "Current page")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 42);
    var element = describeElement(document.elementFromPoint(state.cursor.x, state.cursor.y));
    return title + " - " + elementLabel(element);
  }

  function elementLabel(element) {
    if (!element || element.private) return "cursor on page";
    var tag = element.tagName || "";
    if (tag === "html" || tag === "body" || tag === "main" || tag === "section") {
      return "cursor on page";
    }
    var text = element.ariaLabel || element.text || element.placeholder || element.title || tag;
    text = String(text || "page element").replace(/\s+/g, " ").trim();
    return 'cursor near "' + (text.length > 34 ? text.slice(0, 31) + "..." : text) + '"';
  }

  function describeElement(el) {
    if (!el || !el.tagName) return {};
    if (el.closest && el.closest("[data-saarthi-private]")) {
      return { private: true, tagName: el.tagName.toLowerCase() };
    }

    var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var labelText = "";
    var id = el.getAttribute && el.getAttribute("id");
    if (id) {
      var label = document.querySelector('label[for="' + cssEscape(id) + '"]');
      labelText = label ? label.innerText : "";
    }

    var labelledBy = el.getAttribute && el.getAttribute("aria-labelledby");
    if (labelledBy) {
      labelText = labelledBy
        .split(/\s+/)
        .map(function (item) {
          var node = document.getElementById(item);
          return node ? node.innerText : "";
        })
        .join(" ");
    }

    var text = (labelText || el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();

    return {
      tagName: el.tagName.toLowerCase(),
      type: el.getAttribute && (el.getAttribute("type") || null),
      role: el.getAttribute && (el.getAttribute("role") || null),
      text: text ? text.slice(0, 260) : null,
      ariaLabel: el.getAttribute && (el.getAttribute("aria-label") || null),
      title: el.getAttribute && (el.getAttribute("title") || null),
      placeholder: el.getAttribute && (el.getAttribute("placeholder") || null),
      href: el.getAttribute && safeUrl(el.getAttribute("href")),
      rect: rect
        ? {
            x: Math.round(rect.x),
            y: Math.round(rect.y),
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          }
        : null,
    };
  }

  function visibleControls() {
    var selector = [
      "a[href]",
      "button",
      "input",
      "select",
      "textarea",
      "summary",
      "[role='button']",
      "[role='link']",
      "[tabindex]:not([tabindex='-1'])",
    ].join(",");
    var nodes = Array.prototype.slice.call(document.querySelectorAll(selector));
    var controls = [];

    for (var i = 0; i < nodes.length && controls.length < 12; i += 1) {
      var node = nodes[i];
      if (!node || node === host || (node.closest && node.closest("[data-saarthi-private]"))) continue;
      var rect = node.getBoundingClientRect ? node.getBoundingClientRect() : null;
      if (!rect || rect.width < 2 || rect.height < 2) continue;
      if (rect.bottom < 0 || rect.right < 0 || rect.top > window.innerHeight || rect.left > window.innerWidth) continue;

      var summary = describeElement(node);
      if (summary.text || summary.ariaLabel || summary.placeholder || summary.title) {
        controls.push(summary);
      }
    }

    return controls;
  }

  function safeUrl(value) {
    if (!value) return null;
    try {
      var url = new URL(value, window.location.href);
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch {
      return String(value).split("?")[0].split("#")[0].slice(0, 220);
    }
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  shadow.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target.closest("[data-action]") : null;
    var action = target && target.getAttribute("data-action");
    if (action === "close") {
      setState({ open: false });
      return;
    }
    if (action === "voice") {
      if (activeCall) {
        stopCall("Voice turn ended. Press the mic to ask again.");
      } else {
        startCall();
      }
    }
  });

  window.addEventListener("pointermove", updateCursor, { passive: true });
  window.addEventListener("beforeunload", function () {
    window.__saarthiWidgetLoaded = false;
    closeCall();
  });

  render();
})();
