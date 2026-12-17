const view = document.getElementById("view");

export function renderRow(metas, { heading = "", addonName = "", showArrows = true } = {}) {
  const row = document.createElement("div");
  row.className = "catalog-row";

  let headerHtml = "";
  if (heading) {
    headerHtml = `<div class="row-header">${esc(heading)}${addonName ? `<span class="row-addon">${esc(addonName)}</span>` : ""}</div>`;
  }

  row.innerHTML = headerHtml;

  const scroll = document.createElement("div");
  scroll.className = "row-scroll";

  for (const m of metas) {
    const href = `#/detail/${m.type}/${m.id}`;
    const metaLine = [m.releaseInfo, m.imdbRating ? `${m.imdbRating}` : ""].filter(Boolean).join(" · ");
    const a = document.createElement("a");
    a.className = "card";
    a.href = href;
    a.innerHTML = `
      <div class="card-poster">
        ${m.poster ? `<img src="${esc(m.poster)}" alt="${esc(m.name)}" loading="lazy">` : ""}
      </div>
      <div class="card-info">
        <div class="card-title">${esc(m.name)}</div>
        <div class="card-meta">${esc(metaLine)}</div>
      </div>`;
    scroll.appendChild(a);
  }

  // Prevent accidental taps while scrolling on mobile
  let touchStartX = 0, touchStartY = 0, isSwiping = false;
  scroll.addEventListener("touchstart", (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    isSwiping = false;
  }, { passive: true });
  scroll.addEventListener("touchmove", (e) => {
    const dx = Math.abs(e.touches[0].clientX - touchStartX);
    const dy = Math.abs(e.touches[0].clientY - touchStartY);
    if (dx > 8 || dy > 8) isSwiping = true;
  }, { passive: true });
  scroll.addEventListener("click", (e) => {
    if (isSwiping) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  row.appendChild(scroll);

  if (showArrows && metas.length > 6) {
    const leftBtn = document.createElement("button");
    leftBtn.className = "row-arrow left";
    leftBtn.innerHTML = "‹";
    leftBtn.addEventListener("click", () => { scroll.scrollBy({ left: -scroll.clientWidth * 0.8, behavior: "smooth" }); });

    const rightBtn = document.createElement("button");
    rightBtn.className = "row-arrow right";
    rightBtn.innerHTML = "›";
    rightBtn.addEventListener("click", () => { scroll.scrollBy({ left: scroll.clientWidth * 0.8, behavior: "smooth" }); });

    row.appendChild(leftBtn);
    row.appendChild(rightBtn);
  }

  return row;
}

export function renderGrid(metas, { heading = "" } = {}) {
  let html = "";
  if (heading) html += `<h2 class="section-title">${esc(heading)}</h2>`;
  html += '<div class="grid">';
  for (const m of metas) {
    const href = `#/detail/${m.type}/${m.id}`;
    const metaLine = [m.releaseInfo, m.imdbRating ? `${m.imdbRating}` : ""].filter(Boolean).join(" · ");
    html += `
      <a class="card" href="${href}">
        <div class="card-poster">
          ${m.poster ? `<img src="${esc(m.poster)}" alt="${esc(m.name)}" loading="lazy">` : ""}
        </div>
        <div class="card-info">
          <div class="card-title">${esc(m.name)}</div>
          <div class="card-meta">${esc(metaLine)}</div>
        </div>
      </a>`;
  }
  html += "</div>";
  view.innerHTML = html;
}

export function renderHero(metaOrArray) {
  const metas = Array.isArray(metaOrArray) ? metaOrArray : [metaOrArray];
  const shuffled = metas.sort(() => Math.random() - 0.5).slice(0, 6);

  const hero = document.createElement("div");
  hero.className = "hero";

  function renderSlide(meta) {
    const bg = meta.background || meta.poster || "";
    return `
      <div class="hero-bg" style="background-image: url('${esc(bg)}')"></div>
      <div class="hero-gradient"></div>
      <div class="hero-content">
        <h1 class="hero-title">${esc(meta.name)}</h1>
        <p class="hero-desc">${esc(meta.description || "")}</p>
        <div class="hero-actions">
          <a class="hero-btn hero-btn-play" href="#/detail/${meta.type}/${meta.id}"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> Details</a>
        </div>
      </div>`;
  }

  hero.innerHTML = renderSlide(shuffled[0]);

  if (shuffled.length > 1) {
    // Dots indicator
    const dots = document.createElement("div");
    dots.className = "hero-dots";
    shuffled.forEach((_, i) => {
      const dot = document.createElement("span");
      dot.className = "hero-dot" + (i === 0 ? " active" : "");
      dot.addEventListener("click", () => goTo(i));
      dots.appendChild(dot);
    });
    hero.appendChild(dots);

    let idx = 0;
    let timer = null;

    function goTo(n) {
      idx = n;
      hero.style.opacity = "0.3";
      setTimeout(() => {
        const bg = hero.querySelector(".hero-bg");
        const title = hero.querySelector(".hero-title");
        const desc = hero.querySelector(".hero-desc");
        const btn = hero.querySelector(".hero-btn-play");
        const m = shuffled[idx];
        bg.style.backgroundImage = `url('${m.background || m.poster || ""}')`;
        title.textContent = m.name;
        desc.textContent = m.description || "";
        btn.href = `#/detail/${m.type}/${m.id}`;
        dots.querySelectorAll(".hero-dot").forEach((d, i) => d.classList.toggle("active", i === idx));
        hero.style.opacity = "1";
      }, 400);
      clearInterval(timer);
      timer = setInterval(next, 8000);
    }

    function next() { goTo((idx + 1) % shuffled.length); }
    timer = setInterval(next, 8000);
  }

  hero.style.transition = "opacity 0.4s ease";
  return hero;
}

export function renderSkeleton(count = 12) {
  let html = '<div class="grid">';
  for (let i = 0; i < count; i++) {
    html += '<div class="card"><div class="card-poster skeleton" style="aspect-ratio:2/3"></div></div>';
  }
  html += "</div>";
  view.innerHTML = html;
}

export function renderMessage(msg) {
  view.innerHTML = `<div class="message">${esc(msg)}</div>`;
}

function parseStreamQuality(stream) {
  const text = `${stream.name || ""} ${stream.description || ""} ${stream.title || ""}`.toLowerCase();
  const quality = { resolution: null, hdr: false, dv: false, remux: false, size: null, sizeBytes: 0 };

  if (/2160p|4k|uhd/i.test(text)) quality.resolution = "4K";
  else if (/1080p|full\s*hd/i.test(text)) quality.resolution = "1080p";
  else if (/720p|hd/i.test(text)) quality.resolution = "720p";
  else if (/480p|sd/i.test(text)) quality.resolution = "480p";

  if (/hdr10\+|hdr10|hdr/i.test(text)) quality.hdr = true;
  if (/dolby\s*vision|dv\b|dovi/i.test(text)) quality.dv = true;
  if (/remux|bdremux|blu-?ray\s*remux/i.test(text)) quality.remux = true;

  const sizeMatch = text.match(/([\d.]+)\s*(gb|mb|tb)/i);
  if (sizeMatch) {
    const val = parseFloat(sizeMatch[1]);
    const unit = sizeMatch[2].toLowerCase();
    quality.size = `${val} ${unit.toUpperCase()}`;
    if (unit === "tb") quality.sizeBytes = val * 1024 * 1024;
    else if (unit === "gb") quality.sizeBytes = val * 1024;
    else quality.sizeBytes = val;
  }

  return quality;
}

function renderStreamBadges(quality) {
  let html = "";
  if (quality.resolution === "4K") html += '<span class="badge badge-4k">4K</span>';
  else if (quality.resolution === "1080p") html += '<span class="badge badge-1080p">1080p</span>';
  else if (quality.resolution === "720p") html += '<span class="badge badge-720p">720p</span>';
  if (quality.hdr) html += '<span class="badge badge-hdr">HDR</span>';
  if (quality.dv) html += '<span class="badge badge-dv">DV</span>';
  if (quality.remux) html += '<span class="badge badge-remux">REMUX</span>';
  if (quality.size) html += `<span class="badge badge-size">${quality.size}</span>`;
  return html;
}

export function renderDetail(meta, { streams = [], episodes = [], progress = [], onStreamSelect, onEpisodeSelect }) {
  const tpl = document.getElementById("tpl-detail").content.cloneNode(true);
  const section = tpl.querySelector(".detail-page");

  const bg = meta.background || meta.poster || "";
  if (bg) {
    section.querySelector("#detail-backdrop").style.backgroundImage = `url('${bg}')`;
  }

  section.querySelector(".detail-title").textContent = meta.name;
  section.querySelector(".detail-desc").textContent = meta.description || "";

  const infoRow = section.querySelector(".detail-info-row");
  const infoParts = [];
  if (meta.imdbRating) infoParts.push(`<span class="detail-rating">${meta.imdbRating}</span>`);
  if (meta.releaseInfo) infoParts.push(`<span>${esc(meta.releaseInfo)}</span>`);
  if (meta.runtime) infoParts.push(`<span>${esc(meta.runtime)}</span>`);
  if (meta.genres?.length) infoParts.push(`<span>${esc(meta.genres.slice(0, 3).join(", "))}</span>`);
  infoRow.innerHTML = infoParts.join('<span class="detail-dot">•</span>');

  // Streams with filtering
  const streamList = section.querySelector("#stream-list");
  if (streams.length) {
    renderStreamList(streamList, streams, onStreamSelect);
  }

  // Episodes
  const episodeList = section.querySelector("#episode-list");
  if (episodes.length) {
    const seasons = [...new Set(episodes.map((e) => e.season).filter((s) => s != null))].sort((a, b) => a - b);

    let html = "";
    if (seasons.length > 1) {
      html += '<div class="season-tabs">';
      for (const s of seasons) {
        html += `<button class="season-tab${s === seasons[0] ? " active" : ""}" data-season="${s}">Season ${s}</button>`;
      }
      html += "</div>";
    }
    html += '<div class="episodes-container"></div>';
    episodeList.innerHTML = html;

    function renderEpisodes(season) {
      const eps = episodes.filter((e) => season == null || e.season === season);
      const container = episodeList.querySelector(".episodes-container");
      container.innerHTML = eps.map((ep) => {
        const prog = progress.find((p) => p.videoId === ep.id);
        const watched = prog && prog.duration > 0 && prog.timeOffset / prog.duration > 0.9;
        const epName = ep.name || ep.title || "";
        return `
          <div class="episode-item${watched ? " watched" : ""}" data-video-id="${esc(ep.id)}">
            <span class="ep-number">${ep.episode != null ? ep.episode : ""}</span>
            <span class="ep-title">${esc(epName)}</span>
            ${watched ? '<span class="ep-watched">✓</span>' : ""}
          </div>`;
      }).join("");
      container.addEventListener("click", (e) => {
        const item = e.target.closest(".episode-item");
        if (!item) return;
        container.querySelectorAll(".episode-item").forEach((el) => el.classList.remove("current"));
        item.classList.add("current");
        const ep = episodes.find((ep) => ep.id === item.dataset.videoId);
        if (ep) onEpisodeSelect?.(ep);
      });
    }

    renderEpisodes(seasons[0] ?? null);

    episodeList.addEventListener("click", (e) => {
      const tab = e.target.closest(".season-tab");
      if (!tab) return;
      episodeList.querySelectorAll(".season-tab").forEach((el) => el.classList.remove("active"));
      tab.classList.add("active");
      renderEpisodes(Number(tab.dataset.season));
    });
  }

  view.innerHTML = "";
  view.appendChild(section);
  return section;
}

export function renderStreamList(container, streams, onStreamSelect) {
  const enriched = streams.map((s) => ({ ...s, _quality: parseStreamQuality(s) }));

  const resolutions = [...new Set(enriched.map((s) => s._quality.resolution).filter(Boolean))];
  const hasRemux = enriched.some((s) => s._quality.remux);

  let activeFilters = { resolution: null, sizeMax: null, sizeMin: null, remux: null };

  function render() {
    let filtered = enriched;
    if (activeFilters.resolution) filtered = filtered.filter((s) => s._quality.resolution === activeFilters.resolution);
    if (activeFilters.remux === true) filtered = filtered.filter((s) => s._quality.remux);
    if (activeFilters.remux === false) filtered = filtered.filter((s) => !s._quality.remux);
    if (activeFilters.sizeMax != null) filtered = filtered.filter((s) => s._quality.sizeBytes > 0 && s._quality.sizeBytes <= activeFilters.sizeMax);
    if (activeFilters.sizeMin != null) filtered = filtered.filter((s) => s._quality.sizeBytes >= activeFilters.sizeMin);

    let html = "<h3 class='section-title'>Streams</h3>";

    // Filter bar
    if (resolutions.length > 0 || hasRemux) {
      html += '<div class="stream-filters">';

      html += `<button class="stream-filter${!activeFilters.resolution ? " active" : ""}" data-res="all">All</button>`;
      for (const r of ["4K", "1080p", "720p"]) {
        if (resolutions.includes(r)) {
          html += `<button class="stream-filter${activeFilters.resolution === r ? " active" : ""}" data-res="${r}">${r}</button>`;
        }
      }

      if (hasRemux) {
        html += `<button class="stream-filter${activeFilters.remux === true ? " active" : ""}" data-remux="true">Remux</button>`;
      }

      html += `<select class="stream-filter" data-size-filter>
        <option value="">Size: Any</option>
        <option value="lt20"${activeFilters.sizeMax === 20 * 1024 ? " selected" : ""}>Under 20 GB</option>
        <option value="20to60"${activeFilters.sizeMin === 20 * 1024 && activeFilters.sizeMax === 60 * 1024 ? " selected" : ""}>20–60 GB</option>
        <option value="gt60"${activeFilters.sizeMin === 60 * 1024 ? " selected" : ""}>Over 60 GB</option>
      </select>`;

      html += "</div>";
    }

    html += filtered.map((s, i) => {
      const origIdx = enriched.indexOf(s);
      const hasUrl = !!(s.url || s.ytId);
      const needsDebrid = !hasUrl && !!s.infoHash;
      return `
      <div class="stream-item${needsDebrid ? " needs-debrid" : ""}" data-idx="${origIdx}">
        <div class="stream-play-icon">
          ${hasUrl
            ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>'
            : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'}
        </div>
        <div class="stream-info">
          <div class="stream-name">${esc(s.name || "Stream")}</div>
          <div class="stream-desc">${esc(s.description || "")}${needsDebrid ? " · Requires Debrid" : ""}</div>
        </div>
        <div class="stream-badges">
          ${renderStreamBadges(s._quality)}
          ${s.addonName ? `<span class="badge badge-addon">${esc(s.addonName)}</span>` : ""}
        </div>
      </div>`;
    }).join("");

    if (!filtered.length && enriched.length) {
      html += '<div class="message" style="padding:24px">No streams match your filters</div>';
    }

    container.innerHTML = html;

    // Wire filter clicks
    container.querySelectorAll("[data-res]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilters.resolution = btn.dataset.res === "all" ? null : btn.dataset.res;
        render();
      });
    });

    container.querySelectorAll("[data-remux]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilters.remux = activeFilters.remux === true ? null : true;
        render();
      });
    });

    const sizeSelect = container.querySelector("[data-size-filter]");
    if (sizeSelect) {
      sizeSelect.addEventListener("change", () => {
        const v = sizeSelect.value;
        activeFilters.sizeMin = null;
        activeFilters.sizeMax = null;
        if (v === "lt20") activeFilters.sizeMax = 20 * 1024;
        else if (v === "20to60") { activeFilters.sizeMin = 20 * 1024; activeFilters.sizeMax = 60 * 1024; }
        else if (v === "gt60") activeFilters.sizeMin = 60 * 1024;
        render();
      });
    }

    // Wire stream selection
    container.addEventListener("click", (e) => {
      const item = e.target.closest(".stream-item");
      if (!item) return;
      container.querySelectorAll(".stream-item").forEach((el) => el.classList.remove("active"));
      item.classList.add("active");
      onStreamSelect?.(enriched[Number(item.dataset.idx)]);
    });
  }

  render();
}

export function renderAddons({ addons, onInstall, onImport, onRemove, onToggle }) {
  let html = `
    <h2 class="section-title">Add-ons</h2>
    <div style="display:flex;gap:10px;margin-bottom:20px;flex-wrap:wrap">
      <button class="btn btn-primary" id="addon-import-btn" style="display:flex;align-items:center;gap:8px">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Import Add-ons
      </button>
    </div>
    <div class="addon-install">
      <input id="addon-url" type="url" placeholder="Paste a single add-on manifest URL…">
      <button class="btn btn-glass" id="addon-install-btn">Install</button>
    </div>
    <div id="addon-list">`;

  for (const a of addons) {
    html += `
      <div class="addon-card" data-id="${esc(a.id)}">
        <div class="addon-info">
          <h3>${esc(a.manifest.name)} <small style="color:var(--text-dim);font-weight:400">${esc(a.manifest.version)}</small></h3>
          <p>${esc(a.manifest.description || "")}</p>
          <p style="font-size:0.75rem;color:var(--text-dim);margin-top:4px">${esc(a.manifest.types?.join(", ") || "")}</p>
        </div>
        <div class="addon-actions">
          <button class="toggle ${a.enabled ? "on" : ""}" data-toggle="${esc(a.id)}"></button>
          <button class="btn btn-danger" data-remove="${esc(a.id)}" style="font-size:0.8rem;padding:6px 12px">✕</button>
        </div>
      </div>`;
  }

  html += "</div>";
  view.innerHTML = html;

  document.getElementById("addon-install-btn").addEventListener("click", () => {
    const url = document.getElementById("addon-url").value.trim();
    if (url) onInstall(url);
  });
  document.getElementById("addon-import-btn").addEventListener("click", () => showImportModal(onImport));

  view.addEventListener("click", (e) => {
    const removeId = e.target.closest("[data-remove]")?.dataset.remove;
    if (removeId) { onRemove(removeId); return; }
    const toggleId = e.target.closest("[data-toggle]")?.dataset.toggle;
    if (toggleId) {
      const btn = e.target.closest(".toggle");
      const enabled = !btn.classList.contains("on");
      btn.classList.toggle("on");
      onToggle(toggleId, enabled);
    }
  });
}

function showImportModal(onImport) {
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `
    <div class="modal">
      <h2>Import Add-ons</h2>
      <div style="color:var(--text-secondary);margin-bottom:16px;font-size:0.88rem;line-height:1.6">
        <p style="margin-bottom:12px">Paste all your add-on URLs at once — one per line. They'll all be imported together.</p>
        <div style="background:var(--bg-glass);border:1px solid var(--border);border-radius:var(--radius-sm);padding:14px;margin-bottom:4px">
          <p style="font-weight:600;color:var(--text);margin-bottom:6px">How to get your add-on URLs:</p>
          <p style="font-size:0.82rem"><strong>Stremio:</strong> Settings → Add-ons → copy each add-on's URL, or export your config JSON</p>
          <p style="font-size:0.82rem"><strong>Nuvio:</strong> Settings → Add-ons → share/export your add-on list</p>
        </div>
      </div>
      <textarea id="import-text" placeholder="https://v3-cinemeta.strem.io/manifest.json&#10;https://torrentio.strem.fun/manifest.json&#10;https://your-other-addon.com/manifest.json&#10;&#10;Or paste the full Stremio JSON export…" style="height:150px"></textarea>
      <div class="modal-actions">
        <button class="btn btn-glass" id="import-cancel">Cancel</button>
        <button class="btn btn-primary" id="import-go">Import All</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  backdrop.querySelector("#import-cancel").addEventListener("click", () => backdrop.remove());
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) backdrop.remove(); });
  backdrop.querySelector("#import-go").addEventListener("click", () => {
    const text = backdrop.querySelector("#import-text").value.trim();
    if (text) onImport(text);
    backdrop.remove();
  });
}

async function importFromStremio() {
  const status = document.getElementById("import-status");
  const btn = document.getElementById("btn-import-stremio");
  status.style.display = "block";
  status.textContent = "Connecting to Stremio...";
  btn.disabled = true;

  try {
    // Stremio exposes a local API when running
    const resp = await fetch("http://127.0.0.1:11470/api/datastoreGet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection: "libraryItem", ids: [], all: true }),
    });

    if (!resp.ok) throw new Error("Stremio returned " + resp.status);
    const raw = await resp.json();
    const stremioItems = Array.isArray(raw) ? raw : (raw.result || []);

    if (!stremioItems.length) {
      status.textContent = "No library items found in Stremio.";
      btn.disabled = false;
      return;
    }

    status.textContent = `Found ${stremioItems.length} items. Importing...`;

    const items = [];
    const progress = [];

    for (const si of stremioItems) {
      const id = si._id || si.id;
      if (!id || !si.name) continue;

      items.push({
        id,
        type: si.type || "movie",
        name: si.name,
        poster: si.poster || null,
        lastWatched: si.state?.lastWatched ? new Date(si.state.lastWatched).toISOString() : null,
        state: si.state || null,
      });

      // Import watch progress per video
      if (si.state?.video_id && si.state?.timeOffset) {
        progress.push({
          videoId: si.state.video_id,
          metaId: id,
          timeOffset: si.state.timeOffset || 0,
          duration: si.state.duration || 0,
        });
      }
    }

    const result = await (await fetch("/api/library/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items, progress }),
    })).json();

    status.textContent = `Imported ${result.imported} items` +
      (result.progressImported ? ` and ${result.progressImported} watch positions` : "") + ".";
  } catch (err) {
    if (err.message.includes("Failed to fetch") || err.message.includes("NetworkError")) {
      status.textContent = "Could not connect to Stremio. Make sure Stremio is open on this computer.";
    } else {
      status.textContent = "Import failed: " + err.message;
    }
  }
  btn.disabled = false;
}

export function renderSettings(currentSettings, onSave) {
  const currentTheme = currentSettings["ui.theme"] || "default";

  view.innerHTML = `
    <h2 class="section-title">Settings</h2>

    <div class="settings-group">
      <h3>Appearance</h3>
      <div class="setting-row">
        <div>
          <div class="setting-label">Accent Color</div>
          <div class="setting-desc">Choose your theme color</div>
        </div>
        <div class="theme-picker">
          <div class="theme-swatch ${currentTheme === "default" ? "active" : ""}" data-theme="default" style="background:linear-gradient(135deg,#22d1ee,#6366f1,#8b5cf6)" title="Lumina"></div>
          <div class="theme-swatch ${currentTheme === "cyan" ? "active" : ""}" data-theme="cyan" style="background:linear-gradient(135deg,#22d1ee,#06b6d4)" title="Cyan"></div>
          <div class="theme-swatch ${currentTheme === "red" ? "active" : ""}" data-theme="red" style="background:linear-gradient(135deg,#e50914,#ff4757)" title="Red"></div>
          <div class="theme-swatch ${currentTheme === "blue" ? "active" : ""}" data-theme="blue" style="background:linear-gradient(135deg,#3b82f6,#60a5fa)" title="Blue"></div>
          <div class="theme-swatch ${currentTheme === "teal" ? "active" : ""}" data-theme="teal" style="background:linear-gradient(135deg,#14b8a6,#2dd4bf)" title="Teal"></div>
          <div class="theme-swatch ${currentTheme === "gold" ? "active" : ""}" data-theme="gold" style="background:linear-gradient(135deg,#f59e0b,#fbbf24)" title="Gold"></div>
        </div>
      </div>
    </div>

    <div class="settings-group">
      <h3>Player</h3>
      <div class="setting-row">
        <div>
          <div class="setting-label">Next Episode Behavior</div>
          <div class="setting-desc">What happens when an episode ends</div>
        </div>
        <select id="set-next-episode">
          <option value="countdown" ${currentSettings["player.nextEpisode"] === "countdown" ? "selected" : ""}>Countdown (Netflix-style)</option>
          <option value="prompt" ${currentSettings["player.nextEpisode"] === "prompt" ? "selected" : ""}>Prompt (ask first)</option>
          <option value="instant" ${currentSettings["player.nextEpisode"] === "instant" ? "selected" : ""}>Instant (auto-play)</option>
          <option value="off" ${currentSettings["player.nextEpisode"] === "off" ? "selected" : ""}>Off</option>
        </select>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Countdown Duration (seconds)</div>
          <div class="setting-desc">Time before auto-playing next episode</div>
        </div>
        <input type="number" id="set-countdown" min="3" max="30" value="${currentSettings["player.nextEpisodeDelay"] || 10}">
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">"Still Watching?" After Episodes</div>
          <div class="setting-desc">Ask if you're still watching after this many episodes</div>
        </div>
        <input type="number" id="set-still-watching" min="2" max="20" value="${currentSettings["player.stillWatchingAfter"] || 4}">
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Auto-Skip Intros</div>
          <div class="setting-desc">Automatically skip intros when detected</div>
        </div>
        <button class="toggle ${currentSettings["player.skipIntroAuto"] === "true" ? "on" : ""}" id="set-auto-skip"></button>
      </div>
    </div>

    <div class="settings-group">
      <h3>Streams</h3>
      <div class="setting-row">
        <div>
          <div class="setting-label">Default Quality Filter</div>
          <div class="setting-desc">Pre-select this quality when viewing streams</div>
        </div>
        <select id="set-quality-filter">
          <option value="all" ${currentSettings["streams.defaultQuality"] === "all" || !currentSettings["streams.defaultQuality"] ? "selected" : ""}>All</option>
          <option value="4K" ${currentSettings["streams.defaultQuality"] === "4K" ? "selected" : ""}>4K</option>
          <option value="1080p" ${currentSettings["streams.defaultQuality"] === "1080p" ? "selected" : ""}>1080p</option>
          <option value="720p" ${currentSettings["streams.defaultQuality"] === "720p" ? "selected" : ""}>720p</option>
        </select>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Default Size Filter</div>
          <div class="setting-desc">Pre-select a file size range</div>
        </div>
        <select id="set-size-filter">
          <option value="" ${!currentSettings["streams.defaultSize"] ? "selected" : ""}>Any Size</option>
          <option value="lt20" ${currentSettings["streams.defaultSize"] === "lt20" ? "selected" : ""}>Under 20 GB</option>
          <option value="20to60" ${currentSettings["streams.defaultSize"] === "20to60" ? "selected" : ""}>20–60 GB</option>
          <option value="gt60" ${currentSettings["streams.defaultSize"] === "gt60" ? "selected" : ""}>Over 60 GB</option>
        </select>
      </div>
    </div>

    <div class="settings-group">
      <h3>Subtitles</h3>
      <div class="setting-row">
        <div>
          <div class="setting-label">Default Language</div>
        </div>
        <select id="set-sub-lang">
          <option value="eng" ${currentSettings["subtitles.defaultLang"] === "eng" ? "selected" : ""}>English</option>
          <option value="spa" ${currentSettings["subtitles.defaultLang"] === "spa" ? "selected" : ""}>Spanish</option>
          <option value="fra" ${currentSettings["subtitles.defaultLang"] === "fra" ? "selected" : ""}>French</option>
          <option value="por" ${currentSettings["subtitles.defaultLang"] === "por" ? "selected" : ""}>Portuguese</option>
          <option value="deu" ${currentSettings["subtitles.defaultLang"] === "deu" ? "selected" : ""}>German</option>
          <option value="off" ${currentSettings["subtitles.defaultLang"] === "off" ? "selected" : ""}>Off</option>
        </select>
      </div>
    </div>

    <div class="settings-group">
      <h3>Import</h3>
      <div class="setting-row">
        <div>
          <div class="setting-label">Import from Stremio</div>
          <div class="setting-desc">Import your watch history and library. Stremio must be running on this computer.</div>
        </div>
        <button class="btn btn-glass" id="btn-import-stremio">Import</button>
      </div>
      <div id="import-status" style="display:none; padding:8px 0; font-size:0.85rem; color:rgba(255,255,255,0.6)"></div>
    </div>

    <button class="btn btn-primary" id="save-settings" style="margin-top:16px">Save Settings</button>
    <button class="btn" id="logout-btn" style="margin-top:12px;background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.2);padding:12px;border-radius:14px;width:100%;font-size:0.95rem;cursor:pointer;">Sign Out</button>
  `;

  // Theme picker
  view.querySelectorAll(".theme-swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => {
      view.querySelectorAll(".theme-swatch").forEach((s) => s.classList.remove("active"));
      swatch.classList.add("active");
      applyTheme(swatch.dataset.theme);
    });
  });

  document.getElementById("save-settings").addEventListener("click", () => {
    const activeTheme = view.querySelector(".theme-swatch.active")?.dataset.theme || "default";
    onSave({
      "ui.theme": activeTheme,
      "player.nextEpisode": document.getElementById("set-next-episode").value,
      "player.nextEpisodeDelay": document.getElementById("set-countdown").value,
      "player.stillWatchingAfter": document.getElementById("set-still-watching").value,
      "player.skipIntroAuto": document.getElementById("set-auto-skip").classList.contains("on") ? "true" : "false",
      "streams.defaultQuality": document.getElementById("set-quality-filter").value,
      "streams.defaultSize": document.getElementById("set-size-filter").value,
      "subtitles.defaultLang": document.getElementById("set-sub-lang").value,
    });
  });

  document.getElementById("set-auto-skip").addEventListener("click", (e) => {
    e.target.classList.toggle("on");
  });

  document.getElementById("btn-import-stremio").addEventListener("click", importFromStremio);

  document.getElementById("logout-btn").addEventListener("click", async () => {
    try {
      await fetch("/api/auth?action=logout", { method: "POST" });
    } catch {}
    location.reload();
  });
}

export function applyTheme(theme) {
  if (theme && theme !== "default") {
    document.documentElement.setAttribute("data-theme", theme);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

export function renderLibrary(items) {
  if (!items.length) {
    renderMessage("Your library is empty. Watch something to get started!");
    return;
  }

  view.innerHTML = "";
  const row = renderRow(items.map((item) => ({
    id: item.id,
    type: item.type,
    name: item.name,
    poster: item.poster,
    releaseInfo: item.state?.season ? `S${item.state.season} E${item.state.episode}` : "",
  })), { heading: "Continue Watching" });
  view.appendChild(row);
}

function esc(str) {
  if (!str) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
