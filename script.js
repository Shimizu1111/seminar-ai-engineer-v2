const slides = Array.from(document.querySelectorAll(".slide"));
const deck = document.querySelector(".deck");
const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("slide-presenter") : null;
const url = new URL(window.location.href);
const isPresenterPreview = url.searchParams.get("presenter-preview") === "1";
let currentIndex = 0;
let presenterWindow = null;

function formatPage(index) {
  return String(index + 1).padStart(2, "0");
}

function fitDeck() {
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  document.documentElement.style.setProperty("--deck-scale", String(scale));
}

function syncPresenter() {
  const payload = {
    index: currentIndex,
    title: document.title,
    page: formatPage(currentIndex),
  };

  if (channel) {
    channel.postMessage(payload);
  }

  try {
    localStorage.setItem("slide-presenter-state", JSON.stringify(payload));
  } catch (error) {
    void error;
  }
}

function updateSlides(nextIndex, shouldSync = true) {
  currentIndex = Math.max(0, Math.min(nextIndex, slides.length - 1));
  slides.forEach((slide, index) => {
    slide.classList.toggle("is-active", index === currentIndex);
  });
  if (shouldSync && !isPresenterPreview) {
    syncPresenter();
  }
}

function nextSlide() {
  updateSlides(currentIndex + 1);
}

function prevSlide() {
  updateSlides(currentIndex - 1);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
    return;
  }
  document.exitFullscreen?.();
}

function openPresenterView() {
  if (presenterWindow && !presenterWindow.closed) {
    presenterWindow.focus();
    syncPresenter();
    return;
  }

  presenterWindow = window.open("", "presenter-view", "width=1440,height=900");
  if (!presenterWindow) {
    return;
  }

  presenterWindow.document.write(`
    <!DOCTYPE html>
    <html lang="ja">
      <head>
        <meta charset="UTF-8" />
        <title>Presenter View</title>
        <style>
          :root { color-scheme: dark; }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            font-family: "Noto Sans JP", sans-serif;
            background: #111;
            color: #f5f0e6;
          }
          .wrap {
            display: grid;
            grid-template-columns: 1.5fr 1fr;
            gap: 24px;
            padding: 24px;
            height: 100vh;
          }
          iframe {
            width: 100%;
            height: 100%;
            border: 0;
            background: #222;
            border-radius: 16px;
          }
          .meta {
            display: grid;
            grid-template-rows: auto auto 1fr;
            gap: 20px;
          }
          .card {
            padding: 24px;
            border-radius: 16px;
            background: #1f1f1f;
          }
          .label {
            margin: 0 0 8px;
            font-size: 14px;
            color: #b9aea2;
            text-transform: uppercase;
            letter-spacing: 0.12em;
          }
          .page {
            margin: 0;
            font-size: 88px;
            font-weight: 900;
            line-height: 1;
          }
          .help {
            margin: 0;
            font-size: 20px;
            line-height: 1.8;
            color: #d8cec2;
          }
        </style>
      </head>
      <body>
        <div class="wrap">
          <iframe src="${window.location.href}?presenter-preview=1" id="preview"></iframe>
          <div class="meta">
            <section class="card">
              <p class="label">Current Page</p>
              <p class="page" id="page">01</p>
            </section>
            <section class="card">
              <p class="label">Deck</p>
              <p class="help" id="deck-title">${document.title}</p>
            </section>
            <section class="card">
              <p class="label">Controls</p>
              <p class="help">← → Space で移動<br />クリック 左半分で戻る / 右半分で進む<br />F でフルスクリーン / P でこの画面を開く</p>
            </section>
          </div>
        </div>
        <script>
          const page = document.getElementById("page");
          const deckTitle = document.getElementById("deck-title");
          const preview = document.getElementById("preview");
          const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("slide-presenter") : null;

          function applyState(state) {
            if (!state) return;
            page.textContent = state.page;
            deckTitle.textContent = state.title;
            if (preview.contentWindow && typeof state.index === "number") {
              preview.contentWindow.postMessage({ type: "presenter-sync", index: state.index }, "*");
            }
          }

          if (channel) {
            channel.onmessage = (event) => applyState(event.data);
          }

          window.addEventListener("storage", (event) => {
            if (event.key === "slide-presenter-state" && event.newValue) {
              applyState(JSON.parse(event.newValue));
            }
          });

          try {
            applyState(JSON.parse(localStorage.getItem("slide-presenter-state")));
          } catch (error) {
            void error;
          }
        </script>
      </body>
    </html>
  `);
  presenterWindow.document.close();
  syncPresenter();
}

window.addEventListener("message", (event) => {
  if (event.data?.type === "presenter-sync") {
    updateSlides(event.data.index, false);
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "ArrowRight" || event.key === " ") {
    event.preventDefault();
    nextSlide();
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    prevSlide();
    return;
  }

  if (event.key.toLowerCase() === "f") {
    event.preventDefault();
    toggleFullscreen();
    return;
  }

  if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    openPresenterView();
  }
});

window.addEventListener("click", (event) => {
  const interactive = event.target.closest("a, button, input, textarea, select");
  if (interactive) {
    return;
  }

  if (event.clientX < window.innerWidth / 2) {
    prevSlide();
    return;
  }

  nextSlide();
});

window.addEventListener("resize", fitDeck);

fitDeck();
updateSlides(0, !isPresenterPreview);
