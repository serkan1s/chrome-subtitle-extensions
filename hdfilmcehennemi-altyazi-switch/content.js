(() => {
  "use strict";

  const STORAGE_KEY = "hdf-cc-switch-language";
  const TOAST_ID = "hdf-cc-switch-toast";
  const TOGGLE_REQUEST = "hdf-cc-switch:toggle-request";
  const TOGGLE_NOW = "hdf-cc-switch:toggle-now";
  const MAIN_MESSAGE_CHANNEL = "hdf-cc-switch:main-world";
  const MAIN_API_REQUEST = "toggle-request";
  const MAIN_API_RESULT = "toggle-result";
  const PLAYER_SELECTOR = ".jwplayer, .jw-wrapper, .jwplayer-container";
  const CC_BUTTON_SELECTOR = [
    ".jw-icon-cc",
    ".jw-icon[aria-label='Captions']",
    ".jw-icon[aria-label='Subtitles']",
    ".jw-icon[aria-label='Altyazı']",
    "[data-jw-icon='captions']"
  ].join(",");
  const LANGUAGE_ITEM_SELECTOR = ".jw-settings-content-item[aria-label]";
  const AUDIO_BUTTON_SELECTOR = [
    ".jw-settings-audioTracks",
    ".jw-submenu-audioTracks",
    "[aria-label='Audio Tracks']",
    "[aria-label='Seslendirme']"
  ].join(",");
  const AUDIO_ITEM_SELECTOR =
    ".jw-settings-submenu-audioTracks .jw-settings-content-item";
  const SETTINGS_MENU_SELECTOR = ".jw-settings-menu";

  const handledRequests = new Set();

  function normalize(value) {
    return String(value ?? "")
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("ı", "i")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isCommandZ(event) {
    return (
      event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.shiftKey &&
      !event.repeat &&
      event.code === "KeyZ"
    );
  }

  function isVisible(element) {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      rect.width > 0 &&
      rect.height > 0
    );
  }

  function elementArea(element) {
    const rect = element.getBoundingClientRect();
    return rect.width * rect.height;
  }

  function languageFromText(value) {
    const text = normalize(value);

    if (
      text === "turkce" ||
      text === "turkish" ||
      text.startsWith("turkce ") ||
      text.startsWith("turkish ")
    ) {
      return "tr";
    }

    if (
      text === "english" ||
      text === "ingilizce" ||
      text.startsWith("english ") ||
      text.startsWith("ingilizce ")
    ) {
      return "en";
    }

    return null;
  }

  function itemLanguage(item) {
    const label =
      item.getAttribute("aria-label") ??
      item.querySelector(".jw-settings-content-item-text")?.textContent ??
      item.textContent;

    return languageFromText(label);
  }

  function isActiveItem(item) {
    return Boolean(
      item?.classList.contains("jw-settings-item-active") ||
        item?.getAttribute("aria-checked") === "true" ||
        item?.getAttribute("aria-selected") === "true"
    );
  }

  function isEnglishAudioItem(item) {
    const label = normalize(
      item?.getAttribute("aria-label") ?? item?.textContent
    );

    return (
      label === "english" ||
      label === "ingilizce" ||
      label === "original" ||
      label === "original audio" ||
      label === "orijinal" ||
      label === "orijinal ses"
    );
  }

  function findPlayerContext() {
    const contexts = [];

    for (const button of document.querySelectorAll(CC_BUTTON_SELECTOR)) {
      const player = button.closest(PLAYER_SELECTOR) ?? document;
      const playerElement =
        player instanceof Element ? player : document.documentElement;

      contexts.push({
        button,
        player,
        visible: isVisible(playerElement) && isVisible(button),
        area: elementArea(playerElement)
      });
    }

    contexts.sort(
      (left, right) =>
        Number(right.visible) - Number(left.visible) || right.area - left.area
    );

    return contexts[0] ?? null;
  }

  function findLanguageItems(context) {
    const scope =
      context?.player instanceof Element ? context.player : document;
    const captionsScope =
      scope.querySelector(".jw-settings-submenu-captions") ?? scope;
    const items = { tr: null, en: null };

    for (const item of captionsScope.querySelectorAll(LANGUAGE_ITEM_SELECTOR)) {
      const language = itemLanguage(item);
      if (language && !items[language]) {
        items[language] = item;
      }
    }

    return items;
  }

  function selectedLanguage(items) {
    for (const language of ["tr", "en"]) {
      const item = items[language];
      if (isActiveItem(item)) {
        return language;
      }
    }

    return null;
  }

  function savedLanguage() {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved === "tr" || saved === "en" ? saved : null;
    } catch {
      return null;
    }
  }

  function saveLanguage(language) {
    try {
      sessionStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Oturum depolaması kapalıysa geçiş yine çalışır.
    }
  }

  function showToast(message, isError = false) {
    document.getElementById(TOAST_ID)?.remove();

    const toast = document.createElement("div");
    toast.id = TOAST_ID;
    toast.textContent = message;
    Object.assign(toast.style, {
      position: "fixed",
      zIndex: "2147483647",
      left: "50%",
      bottom: "88px",
      transform: "translateX(-50%)",
      padding: "11px 17px",
      borderRadius: "9px",
      background: isError ? "#991b1b" : "#071b31",
      border: `1px solid ${isError ? "#ef4444" : "#f4cf00"}`,
      boxShadow: "0 8px 28px rgba(0, 0, 0, .45)",
      color: "#fff",
      font: "600 15px/1.3 -apple-system, BlinkMacSystemFont, sans-serif",
      pointerEvents: "none"
    });

    document.documentElement.append(toast);
    window.setTimeout(() => toast.remove(), 1500);
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  async function waitForLanguageItems(context) {
    const delays = [0, 40, 80, 160, 320];

    for (const milliseconds of delays) {
      if (milliseconds > 0) {
        await delay(milliseconds);
      }

      const items = findLanguageItems(context);
      if (items.tr && items.en) {
        return items;
      }
    }

    return findLanguageItems(context);
  }

  async function ensureEnglishAudio(context) {
    const scope =
      context.player instanceof Element ? context.player : document;
    const audioItems = [...scope.querySelectorAll(AUDIO_ITEM_SELECTOR)];
    const englishItem = audioItems.find(isEnglishAudioItem);

    if (!englishItem) {
      return false;
    }

    if (isActiveItem(englishItem)) {
      return true;
    }

    const audioButton = scope.querySelector(AUDIO_BUTTON_SELECTOR);
    audioButton?.click();
    await delay(40);
    englishItem.click();
    await delay(40);
    return true;
  }

  function restorePlayerKeyboardFocus(context) {
    const scope =
      context.player instanceof Element ? context.player : document;
    const settingsMenu = scope.querySelector(SETTINGS_MENU_SELECTOR);

    if (settingsMenu?.getAttribute("aria-expanded") === "true") {
      context.button.click();
    }

    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      document.activeElement.blur();
    }

    const player =
      context.player instanceof HTMLElement
        ? context.player.closest(".jwplayer") ?? context.player
        : document.querySelector(".jwplayer");

    if (player instanceof HTMLElement) {
      player.focus({ preventScroll: true });
    }
  }

  function textTrackLanguage(track) {
    const languageCode = normalize(track?.language).split("-")[0];
    if (languageCode === "tr" || languageCode === "en") {
      return languageCode;
    }

    return languageFromText(`${track?.label} ${track?.language}`);
  }

  function switchNativeTextTrack() {
    for (const video of document.querySelectorAll("video")) {
      const tracks = [...video.textTracks];
      const languageTracks = {
        tr: tracks.find((track) => textTrackLanguage(track) === "tr"),
        en: tracks.find((track) => textTrackLanguage(track) === "en")
      };

      if (!languageTracks.tr || !languageTracks.en) {
        continue;
      }

      const showingTrack = tracks.find((track) => track.mode === "showing");
      const current =
        textTrackLanguage(showingTrack) ?? savedLanguage() ?? "tr";
      const target = current === "en" ? "tr" : "en";

      for (const track of tracks) {
        track.mode = track === languageTracks[target] ? "showing" : "disabled";
      }

      saveLanguage(target);
      showToast(target === "tr" ? "CC: Türkçe" : "CC: English");
      return true;
    }

    return false;
  }

  async function toggleJwCaptions() {
    const context = findPlayerContext();

    if (!context) {
      return switchNativeTextTrack();
    }

    const englishAudioReady = await ensureEnglishAudio(context);

    // Diziyou sürümündeki davranış korunur: önce gerçek CC düğmesine bas.
    context.button.click();

    const items = await waitForLanguageItems(context);
    if (!items.tr || !items.en) {
      const nativeSwitched = switchNativeTextTrack();
      restorePlayerKeyboardFocus(context);

      if (!nativeSwitched && englishAudioReady) {
        showToast("Ses: English • CC bulunamadı", true);
        return true;
      }

      return nativeSwitched;
    }

    const current = selectedLanguage(items) ?? savedLanguage() ?? "tr";
    const target = current === "en" ? "tr" : "en";

    saveLanguage(target);
    items[target].click();
    restorePlayerKeyboardFocus(context);
    showToast(
      `${englishAudioReady ? "Ses: English • " : ""}${
        target === "tr" ? "CC: Türkçe" : "CC: English"
      }`
    );
    return true;
  }

  function toggleWithPlayerApi(requestId) {
    return new Promise((resolve) => {
      let settled = false;

      const finish = (result) => {
        if (settled) {
          return;
        }

        settled = true;
        window.clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
        resolve(result);
      };

      const onMessage = (event) => {
        const data = event.data;
        if (
          event.source === window &&
          data?.channel === MAIN_MESSAGE_CHANNEL &&
          data?.type === MAIN_API_RESULT &&
          data?.requestId === requestId
        ) {
          finish(data.result ?? null);
        }
      };

      const timeout = window.setTimeout(() => finish(null), 900);
      window.addEventListener("message", onMessage);
      window.postMessage(
        {
          channel: MAIN_MESSAGE_CHANNEL,
          type: MAIN_API_REQUEST,
          requestId
        },
        "*"
      );
    });
  }

  async function handleToggleRequest(requestId) {
    if (handledRequests.has(requestId)) {
      return;
    }

    handledRequests.add(requestId);
    window.setTimeout(() => handledRequests.delete(requestId), 5000);

    const hasPlayer =
      document.querySelector(CC_BUTTON_SELECTOR) ||
      document.querySelector("video");
    if (!hasPlayer) {
      return;
    }

    const apiResult = await toggleWithPlayerApi(requestId);
    if (apiResult?.handled) {
      const captionText =
        apiResult.caption === "tr"
          ? "CC: Türkçe"
          : apiResult.caption === "en"
            ? "CC: English"
            : "CC bulunamadı";
      showToast(
        `${apiResult.audioReady ? "Ses: English • " : ""}${captionText}`,
        apiResult.caption == null
      );
      return;
    }

    const switched = await toggleJwCaptions();
    if (!switched) {
      showToast("CC içinde Türkçe ve English bulunamadı", true);
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === TOGGLE_NOW && message.requestId) {
      void handleToggleRequest(message.requestId);
    }
  });

  window.addEventListener(
    "keydown",
    (event) => {
      if (!isCommandZ(event)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      const requestId = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`;

      try {
        chrome.runtime.sendMessage(
          {
            type: TOGGLE_REQUEST,
            requestId
          },
          () => {
            if (chrome.runtime.lastError) {
              void handleToggleRequest(requestId);
            }
          }
        );
      } catch {
        void handleToggleRequest(requestId);
      }
    },
    true
  );

  document.addEventListener(
    "click",
    (event) => {
      const item =
        event.target instanceof Element
          ? event.target.closest(".jw-settings-content-item")
          : null;
      const language = item ? itemLanguage(item) : null;

      if (language) {
        saveLanguage(language);
      }
    },
    true
  );
})();
