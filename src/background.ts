// Background Service Worker
// Sole responsibility: open the notepad tab when the extension icon is clicked.
// If a notepad tab is already open, focus it instead of opening a new one.

chrome.action.onClicked.addListener(async () => {
  const url = chrome.runtime.getURL('src/pages/notepad/notepad.html');
  const existing = await chrome.tabs.query({ url });
  if (existing.length > 0 && existing[0].id) {
    chrome.tabs.update(existing[0].id, { active: true });
    chrome.windows.update(existing[0].windowId!, { focused: true });
  } else {
    chrome.tabs.create({ url });
  }
});
