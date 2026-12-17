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
  let mseAbort = null; // AbortController for MSE streaming
  let skipSegments = [];
  let subtitleDelayMs = 0;
  let currentMetaId = null;
  let currentVideoId = null;
  let progressTimer = null;
  let destroyed = false;

  // --- MSE playback for fMP4 (iOS/Safari remux path) ---
  function detectCodecFromFMP4(data) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let videoCodec = null, audioCodec = null;
    function scan(start, end) {
      let off = start;
      while (off + 8 <= end) {
        let size = view.getUint32(off);
        if (size < 8 || off + size > end) break;
        const t = String.fromCharCode(data[off+4], data[off+5], data[off+6], data[off+7]);
        if (t === "stsd") {
          const e = off + 16; // skip box hdr(8) + fullbox(4) + count(4)
          if (e + 8 <= off + size) {
            const et = String.fromCharCode(data[e+4], data[e+5], data[e+6], data[e+7]);
            if (et === "avc1" || et === "avc3") videoCodec = "avc1.640028";
            else if (et === "hev1" || et === "hvc1") videoCodec = "hev1.1.6.L153.B0";
            else if (et === "av01") videoCodec = "av01.0.08M.10";
            else if (et === "mp4a") audioCodec = "mp4a.40.2";
            else if (et === "Opus") audioCodec = "opus";
            else if (et === "ac-3") audioCodec = "ac-3";
            else if (et === "ec-3") audioCodec = "ec-3";
          }
        }
        if (["moov","trak","mdia","minf","stbl"].includes(t)) scan(off + 8, off + size);
        off += size;
      }
    }
    scan(0, data.length);
    if (!videoCodec && !audioCodec) return null;
    return "video/mp4; codecs=\"" + [videoCodec, audioCodec].filter(Boolean).join(",") + "\"";
  }

  async function playWithMSE(url) {
    const ac = new AbortController();
    mseAbort = ac;
    const ms = new MediaSource();
    video.src = URL.createObjectURL(ms);
    await new Promise((ok, no) => {
      ms.addEventListener("sourceopen", ok, { once: true });
      setTimeout(() => no(new Error("timeout")), 10000);
    });
    const resp = await fetch(url, { signal: ac.signal });
    if (!resp.ok) throw new Error("remux " + resp.status);
    const reader = resp.body.getReader();
    let buf = new Uint8Array(0);
    let sb = null;
    const wait = () => new Promise(r => {
      if (!sb.updating) return r();
      sb.addEventListener("updateend", r, { once: true });
    });
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done || ac.signal.aborted) break;
        if (!sb) {
          const merged = new Uint8Array(buf.length + value.length);
          merged.set(buf); merged.set(value, buf.length);
          buf = merged;
          const mime = detectCodecFromFMP4(buf);
          if (mime && MediaSource.isTypeSupported(mime)) {
            sb = ms.addSourceBuffer(mime);
            sb.mode = "segments";
            await wait(); sb.appendBuffer(buf); await wait();
            buf = null;
            video.play().catch(() => {});
          } else if (mime) {
            throw new Error("unsupported: " + mime);
          } else if (buf.length > 64000) {
            throw new Error("no codec found");
          }
        } else {
          await wait();
          try { sb.appendBuffer(value); await wait(); }
          catch (e) {
            if (e.name === "QuotaExceededError" && sb.buffered.length && video.currentTime > 30) {
              sb.remove(0, video.currentTime - 15); await wait();
              sb.appendBuffer(value); await wait();
            } else throw e;
          }
        }
      }
      if (sb && ms.readyState === "open") { await wait(); ms.endOfStream(); }
    } catch (e) {
      if (ac.signal.aborted) return;
      reader.cancel().catch(() => {});
      throw e;
    }
  }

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
          ? `${window.location.origin}/api/proxy?url=${encodeURIComponent(s.url)}`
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

      let usedMSE = false;
      async function tryPlay(url) {
        if (url.includes(".m3u8") && window.Hls?.isSupported()) {
          hls = new window.Hls({ maxBufferLength: 30, enableWorker: true });
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(window.Hls.Events.MANIFEST_PARSED, () => { video.play().catch(() => {}); });
          hls.on(window.Hls.Events.ERROR, (_e, data) => {
            if (data.fatal) {
              if (data.type === window.Hls.ErrorTypes.NETWORK_ERROR) hls.startLoad();
              else if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
            }
          });
        } else if (url.includes("/api/remux") && window.MediaSource) {
          usedMSE = true;
          await playWithMSE(url);
        } else {
          video.src = url;
          video.play().catch(() => {});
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
            const isSafari = /Safari/.test(navigator.userAgent) && !/Chrome/.test(navigator.userAgent);
            const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
            if (isSafari || isIOS) {
              // Safari/iOS can't play MKV — remux to MP4 server-side
              playUrl = `${window.location.origin}/api/remux?url=${encodeURIComponent(cdnUrl)}`;
              showToast("Converting stream for your device...", 3000);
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

      try {
        await tryPlay(playUrl);
      } catch (err) {
        playerEl.dataset.state = "paused";
        const msg = err?.message || "";
        if (msg.includes("unsupported")) {
          showToast("This stream format isn't supported on your device — try a different stream", 5000);
        } else {
          showToast("Stream failed to load — try a different stream", 5000);
        }
        return;
      }

      if (!usedMSE) {
        // Wait for data — only needed for non-MSE paths
        const timeout = playUrl.includes("/api/remux") ? 45000 : 15000;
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
            showToast("Stream failed to load — try a different stream", 5000);
          }
          return;
        }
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
      if (mseAbort) { mseAbort.abort(); mseAbort = null; }
      video.pause();
      video.removeAttribute("src");
      video.load();
    },

    get subtitleDelay() { return subtitleDelayMs; },
  };
}
