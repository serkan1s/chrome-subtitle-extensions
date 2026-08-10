(() => {
  "use strict";

  const INSTALL_FLAG = "__hdfCcSwitchMainInstalled";
  const MESSAGE_CHANNEL = "hdf-cc-switch:main-world";
  const API_REQUEST = "toggle-request";
  const API_RESULT = "toggle-result";
  const PLAYER_SELECTOR = ".jwplayer[id]";

  if (window[INSTALL_FLAG]) {
    return;
  }
  window[INSTALL_FLAG] = true;

  function normalize(value) {
    return String(value ?? "")
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("ı", "i")
      .replace(/\s+/g, " ")
      .trim();
  }

  function trackText(track) {
    if (track == null) {
      return "";
    }

    if (typeof track === "string") {
      return normalize(track);
    }

    return normalize(
      [
        track.name,
        track.label,
        track.language,
        track.lang,
        track.id
      ]
        .filter(Boolean)
        .join(" ")
    );
  }

  function isEnglishAudio(track) {
    const text = trackText(track);
    return (
      text.includes("original audio") ||
      text.includes("orijinal ses") ||
      text === "original" ||
      text === "orijinal" ||
      text.includes("english") ||
      text.includes("ingilizce") ||
      /\ben\b/.test(text)
    );
  }

  function captionLanguage(track) {
    const text = trackText(track);

    if (
      text.includes("turkish") ||
      text.includes("turkce") ||
      /\btr\b/.test(text)
    ) {
      return "tr";
    }

    if (
      text.includes("english") ||
      text.includes("ingilizce") ||
      /\ben\b/.test(text)
    ) {
      return "en";
    }

    return null;
  }

  function currentTrackIndex(current, tracks) {
    if (Number.isInteger(current)) {
      return current;
    }

    if (current && typeof current === "object") {
      const directIndex = tracks.indexOf(current);
      if (directIndex >= 0) {
        return directIndex;
      }

      const currentText = trackText(current);
      return tracks.findIndex((track) => trackText(track) === currentText);
    }

    return -1;
  }

  function findPlayer() {
    if (typeof window.jwplayer !== "function") {
      return null;
    }

    const roots = [...document.querySelectorAll(PLAYER_SELECTOR)];
    for (const root of roots) {
      try {
        const api = window.jwplayer(root.id);
        if (api && typeof api.getState === "function") {
          return { api, root };
        }
      } catch {
        // Başlatılmamış JW Player örneğini atla.
      }
    }

    return null;
  }

  function closeSettingsAndFocus(root) {
    const settingsMenu = root.querySelector(".jw-settings-menu");

    if (settingsMenu?.getAttribute("aria-expanded") === "true") {
      const closeButton = settingsMenu.querySelector(
        "[aria-label='Close'], .jw-settings-close, .jw-icon-close"
      );
      closeButton?.click();
    }

    if (
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
    ) {
      document.activeElement.blur();
    }

    root.focus({ preventScroll: true });
  }

  function delay(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
  }

  async function togglePlayer() {
    let player = findPlayer();
    if (!player) {
      return { handled: false };
    }

    let { api, root } = player;
    let audioReady = false;
    let audioChanged = false;

    if (
      typeof api.getAudioTracks === "function" &&
      typeof api.setCurrentAudioTrack === "function"
    ) {
      const audioTracks = api.getAudioTracks() ?? [];
      const englishAudioIndex = audioTracks.findIndex(isEnglishAudio);

      if (englishAudioIndex >= 0) {
        audioReady = true;
        const currentAudio =
          typeof api.getCurrentAudioTrack === "function"
            ? currentTrackIndex(api.getCurrentAudioTrack(), audioTracks)
            : -1;

        if (currentAudio !== englishAudioIndex) {
          api.setCurrentAudioTrack(englishAudioIndex);
          audioChanged = true;
          await delay(160);

          player = findPlayer() ?? player;
          ({ api, root } = player);
        }
      }
    }

    let caption = null;
    if (
      typeof api.getCaptionsList === "function" &&
      typeof api.setCurrentCaptions === "function"
    ) {
      const captions = api.getCaptionsList() ?? [];
      const turkishIndex = captions.findIndex(
        (track) => captionLanguage(track) === "tr"
      );
      const englishIndex = captions.findIndex(
        (track) => captionLanguage(track) === "en"
      );

      if (turkishIndex >= 0 && englishIndex >= 0) {
        const currentCaptions =
          typeof api.getCurrentCaptions === "function"
            ? currentTrackIndex(api.getCurrentCaptions(), captions)
            : -1;
        const targetIndex =
          currentCaptions === englishIndex ? turkishIndex : englishIndex;

        api.setCurrentCaptions(targetIndex);
        caption = targetIndex === turkishIndex ? "tr" : "en";
      }
    }

    await delay(0);
    closeSettingsAndFocus(root);

    return {
      handled: audioReady || caption !== null,
      audioChanged,
      audioReady,
      caption
    };
  }

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (
      event.source !== window ||
      data?.channel !== MESSAGE_CHANNEL ||
      data?.type !== API_REQUEST ||
      !data.requestId
    ) {
      return;
    }

    void togglePlayer()
      .then((result) => {
        window.postMessage(
          {
            channel: MESSAGE_CHANNEL,
            type: API_RESULT,
            requestId: data.requestId,
            result
          },
          "*"
        );
      })
      .catch((error) => {
        window.postMessage(
          {
            channel: MESSAGE_CHANNEL,
            type: API_RESULT,
            requestId: data.requestId,
            result: {
              handled: false,
              error: String(error)
            }
          },
          "*"
        );
      });
  });
})();
