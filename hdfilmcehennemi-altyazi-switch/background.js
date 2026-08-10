(() => {
  "use strict";

  const TOGGLE_REQUEST = "hdf-cc-switch:toggle-request";
  const TOGGLE_NOW = "hdf-cc-switch:toggle-now";

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== TOGGLE_REQUEST || sender.tab?.id == null) {
      return false;
    }

    chrome.tabs.sendMessage(
      sender.tab.id,
      {
        type: TOGGLE_NOW,
        requestId: message.requestId
      },
      () => {
        // İçerik betiği olmayan bir çerçeve varsa oluşan uyarıyı tüket.
        void chrome.runtime.lastError;
      }
    );

    sendResponse({ relayed: true });
    return false;
  });
})();
