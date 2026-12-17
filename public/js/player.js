import * as api from "./api.js";

export function createPlayer(container) {
  const video = container.querySelector("video");
  const overlay = container.querySelector("#player-overlay");
  const seekBar = container.querySelector(".seek");
  const timeDisplay = container.querySelector(".time");
  const playBtn = container.querySelector('[data-act="play"]');
  const skipBtn = container.querySelector("#skip-btn");
  const spinner = container.querySelector(".player-spinner");
  const toast = container.querySelector(".player-toast");
  const subDelayDisplay = container.querySelector(".sub-delay-display");

  let hls = null;
  let skipSegments = [];
  let subtitleDelayMs = 0;
  let currentMetaId = null;
  let currentVideoId = null;
  let progressTimer = null;
  let destroyed = false;

  function fmt(s) {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  function showToast(msg, duration = 800) {
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), duration);
  }

  function updateTime() {
    if (destroyed) return;
    const cur = video.currentTime;
    const dur = video.duration || 0;
    timeDisplay.textContent = `${fmt(cur)} / ${fmt(dur)}`;
    if (dur > 0) seekBar.value = Math.round((cur / dur) * 1000);

    // Check skip segments
    const curMs = cur * 1000;
    const activeSkip = skipSegments.find((s) => curMs >= s.startMs && curMs < s.endMs);
    if (activeSkip) {
      skipBtn.classList.add("visible");
      skipBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg> Skip ${activeSkip.type}`;
      skipBtn.onclick = () => {
        video.currentTime = activeSkip.endMs / 1000;
        skipBtn.classList.remove("visible");
      };
    } else {
      skipBtn.classList.remove("visible");
    }
  }

  video.addEventListener("timeupdate", updateTime);
  const playSvg = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>';
  const pauseSvg = '<svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>';

  const volSvgOn = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>';
  const volSvgOff = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  const volBtn = container.querySelector('[data-act="vol"]');

  function updateVolIcon() {
    if (volBtn) volBtn.innerHTML = video.muted ? volSvgOff : volSvgOn;
  }

  const playerEl = container.querySelector(".player");

  video.addEventListener("play", () => {
    playerEl.dataset.state = "playing";
    playBtn.innerHTML = pauseSvg;
  });
  video.addEventListener("pause", () => {
    playerEl.dataset.state = "paused";
    playBtn.innerHTML = playSvg;
  });
  video.addEventListener("loadeddata", () => {
    playerEl.dataset.state = "paused";
  });
  video.addEventListener("waiting", () => { spinner.hidden = false; });
  video.addEventListener("canplay", () => { spinner.hidden = true; });
  video.addEventListener("error", () => {
    spinner.hidden = true;
    playerEl.dataset.state = "paused";
    const err = video.error;
    if (err) {
      const msgs = {
        1: "Playback aborted",
        2: "Network error — check your connection",
        3: "Stream format not supported by browser (try a different stream)",
        4: "Stream format not supported by browser (try a different stream)",
      };
      showToast(msgs[err.code] || "Playback error", 4000);
    }
  });
  video.addEventListener("ended", () => {
    saveProgress();
    if (typeof window.__onVideoEnded === "function") window.__onVideoEnded();
  });

  seekBar.addEventListener("input", () => {
    if (video.duration) video.currentTime = (seekBar.value / 1000) * video.duration;
  });

  // Controls
  overlay.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    switch (act) {
      case "play":
        video.paused ? video.play() : video.pause();
        break;
      case "back":
        video.currentTime = Math.max(0, video.currentTime - 10);
        showToast("-10s");
        break;
      case "fwd":
        video.currentTime = video.currentTime + 10;
        showToast("+10s");
        break;
      case "vol":
        video.muted = !video.muted;
        updateVolIcon();
        break;
      case "close":
        document.body.classList.remove("immersive");
        try { screen.orientation?.unlock?.(); } catch {}
        history.back();
        break;
      case "fullscreen":
        if (document.fullscreenElement) document.exitFullscreen();
        else container.querySelector(".player").requestFullscreen?.();
        break;
      case "sub-delay-down":
        subtitleDelayMs -= 100;
        subDelayDisplay.textContent = `${subtitleDelayMs}ms`;
        break;
      case "sub-delay-up":
        subtitleDelayMs += 100;
        subDelayDisplay.textContent = `${subtitleDelayMs}ms`;
        break;
      case "subs":
        toggleSubtitleMenu();
        break;
    }
  });

  // Keyboard
  document.addEventListener("keydown", (e) => {
    if (destroyed || !video.src) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    switch (e.key) {
      case " ":
      case "k":
        e.preventDefault();
        video.paused ? video.play() : video.pause();
        break;
      case "ArrowLeft":
        video.currentTime = Math.max(0, video.currentTime - 10);
        showToast("-10s");
        break;
      case "ArrowRight":
        video.currentTime = video.currentTime + 10;
        showToast("+10s");
        break;
      case "f":
        if (document.fullscreenElement) document.exitFullscreen();
        else container.querySelector(".player").requestFullscreen?.();
        break;
      case "m":
        video.muted = !video.muted;
        updateVolIcon();
        showToast(video.muted ? "Muted" : "Unmuted");
        break;
    }
  });

  function saveProgress() {
    if (!currentVideoId || !currentMetaId || !video.duration) return;
    api.library.saveProgress({
      videoId: currentVideoId,
      metaId: currentMetaId,
      timeOffset: video.currentTime,
      duration: video.duration,
    }).catch(() => {});
  }

  function startProgressTracking() {
    if (progressTimer) clearInterval(progressTimer);
    progressTimer = setInterval(() => {
      if (!video.paused && video.currentTime > 0) saveProgress();
    }, 15_000);
  }

  function showExternalPlayerDialog(cdnUrl, container) {
    document.body.classList.remove("immersive");
    try { screen.orientation?.unlock?.(); } catch {}

    const overlay = document.createElement("div");
    overlay.className = "external-player-dialog";
    overlay.innerHTML = `
      <div class="epd-content">
        <div class="epd-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2" y="3" width="20" height="14" rx="2"/>
            <path d="M8 21h8M12 17v4"/>
            <polygon points="10,7 10,13 15,10" fill="currentColor" stroke="none"/>
          </svg>
        </div>
        <h3>Open in External Player</h3>
        <p>iOS Safari can't play this video format directly. Choose a player you have installed:</p>
        <button class="epd-btn epd-vlc" data-player="vlc">
          <span>Open in VLC</span>
          <small>Free — supports all formats</small>
        </button>
        <button class="epd-btn epd-outplayer" data-player="outplayer">
          <span>Open in Outplayer</span>
          <small>Free — optimized for iOS</small>
        </button>
        <button class="epd-btn epd-infuse" data-player="infuse">
          <span>Open in Infuse</span>
          <small>Premium player with Dolby support</small>
        </button>
        <a class="epd-link" href="https://apps.apple.com/app/vlc-media-player/id650377962" target="_blank">Don't have a player? Get VLC (free)</a>
        <button class="epd-close">Cancel</button>
      </div>
    `;

    overlay.querySelector(".epd-close").addEventListener("click", () => {
      overlay.remove();
      if (history.length > 1) history.back();
    });

    overlay.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-player]");
      if (!btn) return;
      const player = btn.dataset.player;
      const encoded = encodeURIComponent(cdnUrl);
      let url;
      if (player === "vlc") {
        url = "vlc-x-callback://x-callback-url/stream?url=" + encoded;
      } else if (player === "outplayer") {
        url = "outplayer://" + cdnUrl;
      } else if (player === "infuse") {
        url = "infuse://x-callback-url/play?url=" + encoded;
      }
      if (url) window.location.href = url;
    });

    container.appendChild(overlay);
  }

  let subtitles = [];
  let subMenuOpen = false;

  function toggleSubtitleMenu() {
    let menu = container.querySelector(".sub-menu");
    if (menu) { menu.remove(); subMenuOpen = false; return; }
    subMenuOpen = true;
    menu = document.createElement("div");
    menu.className = "sub-menu";
    let html = '<div class="sub-menu-title">Subtitles</div>';
    html += `<div class="sub-menu-item${!video.textTracks.length || (video.textTracks[0] && video.textTracks[0].mode === "disabled") ? " active" : ""}" data-sub-idx="-1">Off</div>`;
    subtitles.forEach((s, i) => {
      const active = video.textTracks[i] && video.textTracks[i].mode === "showing";
      html += `<div class="sub-menu-item${active ? " active" : ""}" data-sub-idx="${i}">${s.lang || "Unknown"}</div>`;
    });
    if (!subtitles.length) {
      html += '<div class="sub-menu-item disabled">No subtitles available</div>';
    }
    menu.innerHTML = html;
    menu.addEventListener("click", (e) => {
      const item = e.target.closest("[data-sub-idx]");
      if (!item) return;
      const idx = Number(item.dataset.subIdx);
      for (let i = 0; i < video.textTracks.length; i++) {
        video.textTracks[i].mode = i === idx ? "showing" : "disabled";
      }
      menu.remove();
      subMenuOpen = false;
      showToast(idx === -1 ? "Subtitles off" : `Subtitles: ${subtitles[idx]?.lang || "On"}`);
    });
    overlay.appendChild(menu);
  }

  async function loadSubtitles(type, videoId) {
    try {
      const data = await api.subtitles.get(type, videoId);
      subtitles = data.subtitles || [];
      // Remove existing tracks
      while (video.firstChild) video.removeChild(video.firstChild);
      subtitles.forEach((s, i) => {
        const track = document.createElement("track");
        track.kind = "subtitles";
        track.label = s.lang || `Track ${i + 1}`;
        track.srclang = (s.lang || "en").substring(0, 2).toLowerCase();
        const subUrl = s.url.startsWith("http") && !s.url.startsWith(window.location.origin)
          ? `${window.location.origin}/api/sub-proxy?url=${encodeURIComponent(s.url)}`
          : s.url;
        track.src = subUrl;
        video.appendChild(track);
      });
    } catch {}
  }

  return {
    async load(streamUrl, opts = {}) {
      currentMetaId = opts.metaId;
      currentVideoId = opts.videoId;
      skipSegments = [];
      subtitleDelayMs = 0;
      subDelayDisplay.textContent = "0ms";

      // Destroy previous HLS instance
      if (hls) { hls.destroy(); hls = null; }

      // Try direct URL first; proxy through our server only if CORS blocks it
      let playUrl = streamUrl;
      const isExternal = streamUrl.startsWith("http") && !streamUrl.startsWith(window.location.origin);
      const proxyUrl = isExternal
        ? `${window.location.origin}/api/proxy?url=${encodeURIComponent(streamUrl)}`
        : streamUrl;

      async function tryPlayWithSound(url) {
        if (url.includes(".m3u8") && window.Hls?.isSupported()) {
          hls = new window.Hls({ maxBufferLength: 30, enableWorker: true });
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(window.Hls.Events.MANIFEST_PARSED, async () => {
            try { await video.play(); }
            catch { video.muted = true; updateVolIcon(); await video.play().catch(() => {}); showToast("Tap unmute for audio", 3000); }
          });
          hls.on(window.Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) {
              if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
              else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            }
          });
        } else {
          video.src = url;
          try { await video.play(); }
          catch { video.muted = true; updateVolIcon(); await video.play().catch(() => {}); showToast("Tap unmute for audio", 3000); }
        }
      }

      if (isExternal) {
        const isDebrid = /torrentio\.strem\.fun\/resolve|torbox|debrid|\.torbox\.|premiumize|alldebrid/i.test(streamUrl);
        if (isDebrid) {
          // Resolve redirect server-side to get final playable URL
          try {
            const resolveResp = await fetch(`${window.location.origin}/api/resolve?url=${encodeURIComponent(streamUrl)}`);
            const resolvedData = await resolveResp.json();
            if (resolvedData.downloading) {
              showToast("TorBox is downloading this file — try again in a minute", 5000);
              playerEl.dataset.state = "paused";
              return;
            }
            const cdnUrl = resolvedData.url || streamUrl;
            const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
            if (isIOS) {
              // iOS Safari can't play MKV containers — open in external player
              showExternalPlayerDialog(cdnUrl, container);
              playerEl.dataset.state = "paused";
              return;
            }
            const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
            if (isSafari) {
              // Desktop Safari — try remux
              playUrl = `${window.location.origin}/api/remux?url=${encodeURIComponent(cdnUrl)}`;
              showToast("Converting stream...", 5000);
            } else {
              // Chrome/Firefox can play MKV directly via proxy
              playUrl = `${window.location.origin}/api/proxy?url=${encodeURIComponent(cdnUrl)}`;
            }
          } catch {
            playUrl = proxyUrl;
          }
        } else {
          playUrl = proxyUrl;
        }
      }

      video.crossOrigin = "anonymous";
      video.muted = false;
      video.volume = 1;
      updateVolIcon();

      await tryPlayWithSound(playUrl);

      // Wait for data — remux takes longer (server-side file conversion)
      const timeout = playUrl.includes("/api/remux") ? 60000 : 15000;
      await new Promise((r) => {
        const check = () => {
          if (video.readyState >= 2) return r(undefined);
          setTimeout(check, 1000);
        };
        setTimeout(() => r(undefined), timeout);
        check();
      });

      if (video.readyState < 2) {
        playerEl.dataset.state = "paused";
        const errCode = video.error?.code;
        if (errCode === 4) {
          showToast("This stream format isn't supported on your device — try a different stream", 5000);
        } else {
          showToast("Stream failed to load — try a smaller file", 5000);
        }
        return;
      }

      // Resume from saved progress
      if (opts.videoId) {
        try {
          const progress = await api.library.getProgress(opts.videoId);
          if (progress.timeOffset > 0 && progress.duration > 0 && progress.timeOffset / progress.duration < 0.95) {
            video.currentTime = progress.timeOffset;
            showToast(`Resuming at ${fmt(progress.timeOffset)}`);
          }
        } catch {}
      }

      startProgressTracking();

      // Load skip segments
      if (opts.imdbId) {
        try {
          const { segments } = await api.skip.get(opts.imdbId, { season: opts.season, episode: opts.episode });
          skipSegments = segments || [];
        } catch {}
      }

      // Load subtitles
      if (opts.videoId) {
        const type = opts.metaId?.startsWith("tt") ? (opts.season ? "series" : "movie") : "movie";
        loadSubtitles(type, opts.videoId);
      }

      // Load subtitle preferences
      if (opts.videoId) {
        try {
          const prefs = await api.subtitles.getPrefs(opts.videoId);
          if (prefs.delayMs) {
            subtitleDelayMs = prefs.delayMs;
            subDelayDisplay.textContent = `${subtitleDelayMs}ms`;
          }
        } catch {}
      }
    },

    destroy() {
      destroyed = true;
      saveProgress();
      if (subtitleDelayMs !== 0 && currentVideoId) {
        api.subtitles.savePrefs(currentVideoId, undefined, subtitleDelayMs).catch(() => {});
      }
      if (progressTimer) clearInterval(progressTimer);
      if (hls) { hls.destroy(); hls = null; }
      video.pause();
      video.removeAttribute("src");
      video.load();
    },

    get subtitleDelay() { return subtitleDelayMs; },
  };
}
