(() => {
  "use strict";

  const STORAGE_KEY = "diziyou-cc-switch-language";
  const TOAST_ID = "diziyou-cc-switch-toast";
  const CC_BUTTON_SELECTOR = [
    ".vjs-subs-caps-button",
    ".vjs-subtitles-button",
    ".vjs-captions-button"
  ].join(",");
  const MENU_ITEM_SELECTOR = [
    ".vjs-menu-item[role='menuitemradio']",
    ".vjs-menu-item"
  ].join(",");

  function normalize(value) {
    return String(value ?? "")
      .toLocaleLowerCase("tr-TR")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replaceAll("ı", "i")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isDiziyouHost(hostname) {
    return hostname === "diziyou.one" || hostname.endsWith(".diziyou.one");
  }

  if (!isDiziyouHost(location.hostname)) {
    return;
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
    const view = element.ownerDocument.defaultView;
    const style = view?.getComputedStyle(element);
    const rect = element.getBoundingClientRect();

    return (
      style?.display !== "none" &&
      style?.visibility !== "hidden" &&
      rect.width > 0 &&
      rect.height > 0
    );
  }

  function collectSameOriginDocuments(rootDocument = document) {
    const documents = [rootDocument];

    for (const frame of rootDocument.querySelectorAll("iframe")) {
      try {
        const childDocument = frame.contentDocument;
        if (childDocument && childDocument !== rootDocument) {
          documents.push(...collectSameOriginDocuments(childDocument));
        }
      } catch {
        // Farklı kaynaklı iframe'lere tarayıcı güvenliği gereği erişilemez.
      }
    }

    return [...new Set(documents)];
  }

  function elementArea(element) {
    const rect = element.getBoundingClientRect();
    return rect.width * rect.height;
  }

  function findPlayerContext() {
    const contexts = [];

    for (const currentDocument of collectSameOriginDocuments()) {
      for (const button of currentDocument.querySelectorAll(
        CC_BUTTON_SELECTOR
      )) {
        const player = button.closest(".video-js") ?? currentDocument;
        const playerElement =
          player instanceof Element ? player : currentDocument.documentElement;

        contexts.push({
          document: currentDocument,
          player,
          button,
          visible: isVisible(playerElement) && isVisible(button),
          area: elementArea(playerElement)
        });
      }
    }

    contexts.sort(
      (left, right) =>
        Number(right.visible) - Number(left.visible) || right.area - left.area
    );

    return contexts[0] ?? null;
  }

  function languageFromText(value) {
    const text = normalize(value);

    if (
      text === "turkce" ||
      text === "turkish" ||
      text.startsWith("turkce ")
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

  function menuItemLanguage(item) {
    const label =
      item.querySelector(".vjs-menu-item-text")?.textContent ??
      item.getAttribute("aria-label") ??
      item.textContent;

    return languageFromText(label);
  }

  function findLanguageItems(context) {
    const scope =
      context.player instanceof Element ? context.player : context.document;
    const items = { tr: null, en: null };

    for (const item of scope.querySelectorAll(MENU_ITEM_SELECTOR)) {
      const language = menuItemLanguage(item);
      if (language && !items[language]) {
        items[language] = item;
      }
    }

    return items;
  }

  function selectedLanguage(items) {
    for (const language of ["tr", "en"]) {
      const item = items[language];
      if (
        item?.getAttribute("aria-checked") === "true" ||
        item?.classList.contains("vjs-selected")
      ) {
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
      background: isError ? "#991b1b" : "#111827",
      border: `1px solid ${isError ? "#ef4444" : "#f4cf00"}`,
      boxShadow: "0 8px 28px rgba(0, 0, 0, .4)",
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

  function textTrackLanguage(track) {
    const languageCode = normalize(track.language).split("-")[0];
    if (languageCode === "tr" || languageCode === "en") {
      return languageCode;
    }

    return languageFromText(`${track.label} ${track.language}`);
  }

  function switchNativeTextTrack() {
    const videos = collectSameOriginDocuments().flatMap((currentDocument) =>
      [...currentDocument.querySelectorAll("video")]
    );

    for (const video of videos) {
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

  async function toggleVideoJsCaptions() {
    const context = findPlayerContext();

    if (!context) {
      return switchNativeTextTrack();
    }

    // Kullanıcının istediği akış: önce gerçek Video.js CC düğmesine bas.
    context.button.click();

    const items = await waitForLanguageItems(context);
    if (!items.tr || !items.en) {
      return switchNativeTextTrack();
    }

    const current = selectedLanguage(items) ?? savedLanguage() ?? "tr";
    const target = current === "en" ? "tr" : "en";

    saveLanguage(target);
    items[target].click();
    showToast(target === "tr" ? "CC: Türkçe" : "CC: English");
    return true;
  }

  window.addEventListener(
    "keydown",
    (event) => {
      if (!isCommandZ(event)) {
        return;
      }

      event.preventDefault();
      event.stopImmediatePropagation();

      void toggleVideoJsCaptions().then((switched) => {
        if (!switched) {
          showToast("CC içinde Türkçe ve English bulunamadı", true);
        }
      });
    },
    true
  );

  document.addEventListener(
    "click",
    (event) => {
      const item =
        event.target instanceof Element
          ? event.target.closest(".vjs-menu-item")
          : null;
      const language = item ? menuItemLanguage(item) : null;

      if (language) {
        saveLanguage(language);
      }
    },
    true
  );
})();
