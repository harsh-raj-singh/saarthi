const button = document.querySelector("#allow");
const status = document.querySelector("#status");
const tabId = Number(new URLSearchParams(location.search).get("tab"));

button.addEventListener("click", requestMicrophone);
requestMicrophone();

async function requestMicrophone() {
  button.disabled = true;
  status.textContent = "Waiting for Chrome’s microphone permission…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    await chrome.runtime.sendMessage({ target: "worker", type: "MIC_GRANTED", tabId });
    status.textContent = "Voice is ready. Returning to your page…";
    setTimeout(window.close, 350);
  } catch {
    status.textContent = "Microphone access is still blocked. Allow it in Chrome, then try again.";
    button.disabled = false;
    button.textContent = "Try again";
  }
}
