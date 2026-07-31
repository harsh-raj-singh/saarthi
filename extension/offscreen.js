const API_BASE = "https://saarthi-kappa-flame.vercel.app";
const LIVE_URL = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained";
let session;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "offscreen") return;
  if (message.type === "VOICE_START") {
    start(message).then(() => sendResponse({ ok: true })).catch((error) => {
      const needsPermission = error?.name === "NotAllowedError";
      if (!needsPermission) report(message.tabId, "error", friendlyError(error));
      sendResponse({ ok: false, needsPermission, error: friendlyError(error) });
    });
    return true;
  }
  if (message.type === "VOICE_STOP") {
    const tabId = message.tabId ?? session?.tabId;
    stop();
    report(tabId, "idle", "Conversation ended.");
    sendResponse({ ok: true });
  }
});

async function start({ tabId, context }) {
  stop();
  report(tabId, "connecting", "Preparing Gemini Live…");

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const response = await fetch(`${API_BASE}/api/realtime/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ context }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.token) {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(data.error || "Gemini Live session could not start.");
  }

  const socket = new WebSocket(`${LIVE_URL}?access_token=${encodeURIComponent(data.token)}`);
  session = {
    tabId,
    socket,
    stream,
    inputContext: null,
    inputSource: null,
    processor: null,
    outputContext: null,
    outputSources: new Set(),
    nextPlayback: 0,
    timer: null,
    ready: false,
  };

  socket.onopen = () => socket.send(JSON.stringify({ setup: { model: `models/${data.model}` } }));
  socket.onmessage = (event) => handleGemini(tabId, event);
  socket.onerror = () => fail(socket, tabId, "The Gemini Live connection failed.");
  socket.onclose = (event) => {
    if (session?.socket === socket) fail(socket, tabId, event.reason || "The Gemini Live connection ended.");
  };
}

async function handleGemini(tabId, event) {
  let message;
  try { message = JSON.parse(await frameText(event.data)); } catch { return; }
  if (message.error) return fail(session?.socket, tabId, message.error.message || "Gemini Live reported an error.");

  if (message.setupComplete) {
    if (!session) return;
    session.ready = true;
    await startInput(session);
    report(tabId, "listening", "Listening. Ask about this page.");
  }

  const content = message.serverContent;
  if (content?.inputTranscription?.text) report(tabId, "thinking", "Understanding your request…");
  if (content?.interrupted) {
    clearPlayback();
    report(tabId, "listening", "Listening");
  }
  for (const part of content?.modelTurn?.parts || []) {
    const audio = part.inlineData || part.inline_data;
    if (audio?.data && /audio\/(pcm|raw)/i.test(audio.mimeType || audio.mime_type || "audio/pcm")) {
      report(tabId, "speaking", content.outputTranscription?.text || "Responding…");
      await playAudio(audio.data);
    }
  }
  if (content?.turnComplete && session) {
    clearTimeout(session.timer);
    const delay = Math.max(0, (session.nextPlayback - (session.outputContext?.currentTime || 0)) * 1000);
    session.timer = setTimeout(() => report(tabId, "listening", "Listening. Ask another question."), delay + 120);
  }

  if (message.toolCall?.functionCalls?.length) {
    report(tabId, "acting", "Checking the page…");
    const functionResponses = [];
    for (const call of message.toolCall.functionCalls) {
      const result = await chrome.runtime.sendMessage({
        target: "worker",
        type: "TOOL_CALL",
        tabId,
        call: { name: call.name, arguments: JSON.stringify(call.args || {}) },
      });
      functionResponses.push({ id: call.id, name: call.name, response: { result } });
    }
    send({ toolResponse: { functionResponses } });
  }
}

async function frameText(data) {
  if (typeof data === "string") return data;
  if (data instanceof Blob) return data.text();
  return new TextDecoder().decode(data);
}

async function startInput(current) {
  const context = new AudioContext();
  await context.resume();
  const source = context.createMediaStreamSource(current.stream);
  const processor = context.createScriptProcessor(4096, 1, 1);
  processor.onaudioprocess = (event) => {
    if (session !== current || !current.ready || current.socket.readyState !== WebSocket.OPEN) return;
    const pcm = toPcm16(event.inputBuffer.getChannelData(0), context.sampleRate, 16_000);
    send({ realtimeInput: { audio: { data: base64(pcm), mimeType: "audio/pcm;rate=16000" } } });
  };
  source.connect(processor);
  processor.connect(context.destination);
  Object.assign(current, { inputContext: context, inputSource: source, processor });
}

async function playAudio(encoded) {
  if (!session) return;
  if (!session.outputContext) {
    session.outputContext = new AudioContext({ sampleRate: 24_000 });
    await session.outputContext.resume();
  }
  const bytes = fromBase64(encoded);
  const samples = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const buffer = session.outputContext.createBuffer(1, samples.length, 24_000);
  const channel = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) channel[index] = samples[index] / 32_768;
  const source = session.outputContext.createBufferSource();
  source.buffer = buffer;
  source.connect(session.outputContext.destination);
  source.onended = () => session?.outputSources.delete(source);
  session.outputSources.add(source);
  const startAt = Math.max(session.outputContext.currentTime + 0.02, session.nextPlayback);
  source.start(startAt);
  session.nextPlayback = startAt + buffer.duration;
}

function toPcm16(input, inputRate, outputRate) {
  const ratio = inputRate / outputRate;
  const output = new Int16Array(Math.max(1, Math.floor(input.length / ratio)));
  for (let index = 0; index < output.length; index++) {
    const start = Math.floor(index * ratio);
    const end = Math.max(start + 1, Math.floor((index + 1) * ratio));
    let sum = 0;
    for (let cursor = start; cursor < end && cursor < input.length; cursor++) sum += input[cursor];
    const sample = Math.max(-1, Math.min(1, sum / (end - start)));
    output[index] = sample < 0 ? sample * 32_768 : sample * 32_767;
  }
  return new Uint8Array(output.buffer);
}

function base64(bytes) {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function fromBase64(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function send(message) {
  if (session?.socket.readyState === WebSocket.OPEN) session.socket.send(JSON.stringify(message));
}

function report(tabId, status, message) {
  if (tabId) chrome.runtime.sendMessage({ target: "worker", type: "VOICE_STATE", tabId, status, message }).catch(() => {});
}

function clearPlayback() {
  if (!session) return;
  session.outputSources.forEach((source) => { try { source.stop(); } catch {} });
  session.outputSources.clear();
  session.nextPlayback = session.outputContext?.currentTime || 0;
}

function fail(socket, tabId, message) {
  if (!session || session.socket !== socket) return;
  stop();
  report(tabId, "error", message);
}

function stop() {
  const current = session;
  session = null;
  if (!current) return;
  clearTimeout(current.timer);
  current.stream?.getTracks().forEach((track) => track.stop());
  if (current.processor) current.processor.onaudioprocess = null;
  try { current.processor?.disconnect(); } catch {}
  try { current.inputSource?.disconnect(); } catch {}
  current.inputContext?.close().catch(() => {});
  current.outputSources.forEach((source) => { try { source.stop(); } catch {} });
  current.outputContext?.close().catch(() => {});
  try { current.socket.close(); } catch {}
}

function friendlyError(error) {
  if (error?.name === "NotAllowedError") return "Microphone access is needed to talk with Saarthi.";
  if (error?.name === "NotFoundError") return "No microphone was found.";
  return error?.message || "Saarthi could not start a Gemini Live conversation.";
}
