/* Promptonym service worker.
 * Only job: let the content script use chrome.storage.session (in-memory, wiped when the browser closes)
 * so the placeholder vault never touches the disk unless the user opts in. No network, no telemetry. */
function allowSessionStorage() {
  if (chrome.storage && chrome.storage.session && chrome.storage.session.setAccessLevel) {
    chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS" }).catch(() => {});
  }
}
chrome.runtime.onInstalled.addListener(allowSessionStorage);
chrome.runtime.onStartup.addListener(allowSessionStorage);
allowSessionStorage();
