import * as api from "./api.js?v=12";
import { createPlayer } from "./player.js?v=12";
import {
  renderRow, renderGrid, renderHero, renderSkeleton, renderMessage, renderDetail,
  renderStreamList, renderAddons, renderSettings, renderLibrary, applyTheme,
} from "./ui.js?v=12";

let player = null;
let appSettings = {};

async function init() {
  const authOk = await checkAuth();
  if (!authOk) return;

  try {
    appSettings = await api.settings.getAll();
    applyTheme(appSettings["ui.theme"]);
  } catch {}

  wireSidebar();
  wireSearch();
  window.addEventListener("hashchange", route);
  route();
}

async function checkAuth() {
  try {
    const { authenticated } = await api.auth.check();
    if (authenticated) return true;
  } catch {}
  showLogin();
  return false;
}

function showLogin() {
  const sidebar = document.getElementById("sidebar");
  const topbar = document.querySelector(".topbar");
  const bottomNav = document.getElementById("bottom-nav");
  if (sidebar) sidebar.style.display = "none";
  if (topbar) topbar.style.display = "none";
  if (bottomNav) bottomNav.style.display = "none";
  const main = document.getElementById("view");
  main.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;min-height:100vh;padding:20px;">
      <div style="background:rgba(18,18,26,0.85);backdrop-filter:saturate(180%) blur(40px);-webkit-backdrop-filter:saturate(180%) blur(40px);border-radius:24px;padding:40px 32px;max-width:360px;width:100%;text-align:center;border:1px solid rgba(255,255,255,0.06);">
        <img src="/img/logo.png" alt="Lumina" style="width:80px;height:80px;border-radius:20px;margin-bottom:20px;">
        <h1 style="font-size:28px;font-weight:700;margin-bottom:8px;background:linear-gradient(135deg,var(--accent),var(--accent2));-webkit-background-clip:text;-webkit-text-fill-color:transparent;">Lumina</h1>
        <p style="color:rgba(255,255,255,0.5);font-size:14px;margin-bottom:28px;">Enter your password to continue</p>
        <form id="login-form" style="display:flex;flex-direction:column;gap:14px;">
          <input id="login-pw" type="password" placeholder="Password" autocomplete="current-password"
            style="padding:14px 18px;border-radius:14px;border:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.04);color:#fff;font-size:16px;outline:none;transition:border-color 0.2s;"
            onfocus="this.style.borderColor='var(--accent)'" onblur="this.style.borderColor='rgba(255,255,255,0.08)'">
          <button type="submit" style="padding:14px;border-radius:14px;border:none;background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;font-size:16px;font-weight:600;cursor:pointer;">Sign In</button>
          <p id="login-err" style="color:#ef4444;font-size:13px;display:none;margin:0;"></p>
        </form>
      </div>
    </div>`;
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pw = document.getElementById("login-pw").value;
    const errEl = document.getElementById("login-err");
    try {
      await api.auth.login(pw);
      location.reload();
    } catch (err) {
      errEl.textContent = "Wrong password";
      errEl.style.display = "block";
    }
  });
}

function wireSidebar() {
  const sidebar = document.getElementById("sidebar");
  const menuBtn = document.getElementById("menu-btn");
  menuBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
  document.addEventListener("click", (e) => {
    if (sidebar.classList.contains("open") && !sidebar.contains(e.target) && e.target !== menuBtn) {
      sidebar.classList.remove("open");
    }
  });
  document.getElementById("back-btn").addEventListener("click", () => {
    if (history.length > 1) history.back();
    else location.hash = "#/";
  });
}

function wireSearch() {
  const form = document.getElementById("search-form");
  const input = document.getElementById("search-input");
  let timer;
  const go = () => {
    const q = input.value.trim();
    if (q) location.hash = `#/search/${encodeURIComponent(q)}`;
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); clearTimeout(timer); go(); input.blur(); });
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(go, 600); });
}

function setActiveNav(page) {
  document.querySelectorAll(".nav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === page);
  });
  document.querySelectorAll(".bnav-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.page === page);
  });
}

async function route() {
  if (player) { player.destroy(); player = null; }
  document.body.classList.remove("immersive");
  try { screen.orientation?.unlock?.(); } catch {}

  const hash = location.hash.replace(/^#\/?/, "");
  const [page = "", ...rest] = hash.split("/");
  const params = rest.map(decodeURIComponent);

  document.getElementById("sidebar").classList.remove("open");

  const backBtn = document.getElementById("back-btn");
  const isSubPage = page === "detail" || page === "search";
  backBtn.style.display = isSubPage ? "flex" : "none";

  switch (page) {
    case "":
    case "home":
      setActiveNav("home");
      return showHome();
    case "movies":
      setActiveNav("movies");
      return showTypeCatalog("movie");
    case "series":
      setActiveNav("series");
      return showTypeCatalog("series");
    case "search":
      setActiveNav("");
      return showSearch(params.join("/"));
    case "detail":
      setActiveNav("");
      return showDetail(params[0], params[1]);
    case "library":
      setActiveNav("library");
      return showLibrary();
    case "addons":
      setActiveNav("addons");
      return showAddons();
    case "settings":
      setActiveNav("settings");
      return showSettingsPage();
    default:
      renderMessage("Page not found");
  }
}

async function showHome() {
  renderSkeleton();
  try {
    const viewEl = document.getElementById("view");
    viewEl.innerHTML = "";
    const heroCandidates = [];
    let heroShown = false;

    const addTmdbRow = async (catalogId, heading) => {
      try {
        const { metas } = await api.tmdb.catalog(catalogId);
        if (!metas || !metas.length) return;
        for (const m of metas.slice(0, 6)) {
          if ((m.background || m.poster) && heroCandidates.length < 10) heroCandidates.push(m);
        }
        if (!heroShown && heroCandidates.length) {
          viewEl.appendChild(renderHero(heroCandidates));
          heroShown = true;
        }
        viewEl.appendChild(renderRow(metas.slice(0, 25), { heading, addonName: "TMDB" }));
      } catch {}
    };

    // TMDB catalogs first — fresh daily content
    await addTmdbRow("trending-day", "Trending Today");
    await addTmdbRow("popular-movies", "Popular Movies");
    await addTmdbRow("popular-series", "Popular Series");
    await addTmdbRow("now-playing", "In Theaters");
    await addTmdbRow("airing-today", "Airing Today");
    await addTmdbRow("top-rated-movies", "Top Rated Movies");
    await addTmdbRow("upcoming", "Upcoming Movies");

    // Then add-on catalogs
    try {
      const catalogs = await api.catalog.available();
      const shown = new Set();
      for (const cat of catalogs.slice(0, 4)) {
        const key = `${cat.catalog.type}:${cat.catalog.id}`;
        if (shown.has(key)) continue;
        shown.add(key);
        try {
          const { metas } = await api.catalog.get(cat.catalog.type, cat.catalog.id);
          if (metas?.length) {
            viewEl.appendChild(renderRow(metas.slice(0, 25), {
              heading: cat.catalog.name || cat.catalog.id,
              addonName: cat.addonName,
            }));
          }
        } catch {}
      }
    } catch {}

    if (!viewEl.children.length) renderMessage("No content available. Check your add-ons or configure TMDB.");
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

async function showTypeCatalog(type) {
  renderSkeleton();
  try {
    const viewEl = document.getElementById("view");
    viewEl.innerHTML = "";
    const heroCandidates = [];
    let heroShown = false;

    const addTmdbRow = async (catalogId, heading) => {
      try {
        const { metas } = await api.tmdb.catalog(catalogId);
        if (!metas?.length) return;
        for (const m of metas.slice(0, 6)) {
          if ((m.background || m.poster) && heroCandidates.length < 10) heroCandidates.push(m);
        }
        if (!heroShown && heroCandidates.length) {
          viewEl.appendChild(renderHero(heroCandidates));
          heroShown = true;
        }
        viewEl.appendChild(renderRow(metas.slice(0, 25), { heading, addonName: "TMDB" }));
      } catch {}
    };

    // TMDB catalogs for this type
    if (type === "movie") {
      await addTmdbRow("popular-movies", "Popular Movies");
      await addTmdbRow("now-playing", "In Theaters");
      await addTmdbRow("top-rated-movies", "Top Rated");
      await addTmdbRow("upcoming", "Upcoming");
    } else {
      await addTmdbRow("popular-series", "Popular Series");
      await addTmdbRow("airing-today", "Airing Today");
      await addTmdbRow("top-rated-series", "Top Rated");
    }

    // Add-on catalogs
    try {
      const catalogs = await api.catalog.available();
      const typeCatalogs = catalogs.filter((c) => c.catalog.type === type);
      for (const cat of typeCatalogs.slice(0, 4)) {
        try {
          const { metas } = await api.catalog.get(type, cat.catalog.id);
          if (metas?.length) {
            viewEl.appendChild(renderRow(metas.slice(0, 25), {
              heading: cat.catalog.name || cat.catalog.id,
              addonName: cat.addonName,
            }));
          }
        } catch {}
      }
    } catch {}
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

async function showSearch(query) {
  if (!query) return showHome();
  document.getElementById("search-input").value = query;
  renderSkeleton(8);

  try {
    // Search TMDB and add-on catalogs in parallel
    const [tmdbResult, movies, series] = await Promise.allSettled([
      api.tmdb.search(query),
      api.catalog.search("movie", query),
      api.catalog.search("series", query),
    ]);

    const viewEl = document.getElementById("view");
    viewEl.innerHTML = "";
    let hasResults = false;

    // TMDB results first (movies + series combined)
    if (tmdbResult.status === "fulfilled" && tmdbResult.value.metas?.length) {
      hasResults = true;
      viewEl.appendChild(renderRow(tmdbResult.value.metas.slice(0, 25), { heading: "Search Results", addonName: "TMDB" }));
    }

    // Add-on results
    const addonMetas = [];
    const seen = new Set();
    for (const r of [movies, series]) {
      if (r.status === "fulfilled") {
        for (const m of r.value.metas || []) {
          if (!seen.has(m.id)) { seen.add(m.id); addonMetas.push(m); }
        }
      }
    }
    if (addonMetas.length) {
      hasResults = true;
      viewEl.appendChild(renderRow(addonMetas.slice(0, 25), { heading: "From Your Add-ons" }));
    }

    if (!hasResults) renderMessage(`No results for "${query}"`);
  } catch (err) {
    renderMessage(`Search failed: ${err.message}`);
  }
}

function openPlayer(streamUrl, opts) {
  const view = document.getElementById("view");
  const tpl = document.getElementById("tpl-player").content.cloneNode(true);
  const section = tpl.querySelector(".watch");
  view.innerHTML = "";
  view.appendChild(section);
  window.scrollTo({ top: 0, behavior: "instant" });

  // Enter immersive mode (hides nav, topbar, bottom bar)
  document.body.classList.add("immersive");
  // Try to lock landscape on mobile
  try { screen.orientation?.lock?.("landscape").catch(() => {}); } catch {}

  if (player) player.destroy();
  player = createPlayer(section);
  player.load(streamUrl, opts);
}

async function showDetail(type, id) {
  renderSkeleton(1);
  try {
    // Resolve TMDB IDs to IMDB IDs for stream compatibility
    if (id.startsWith("tmdb:")) {
      const tmdbId = parseInt(id.replace("tmdb:", ""));
      try {
        const { imdbId } = await api.tmdb.resolve(tmdbId, type);
        if (imdbId) {
          id = imdbId;
        } else {
          renderMessage("Could not find this title in streaming sources.");
          return;
        }
      } catch {
        renderMessage("Could not resolve title. Try searching by name.");
        return;
      }
    }
    const { meta: metaData } = await api.meta.get(type, id);
    if (!metaData) { renderMessage("Not found"); return; }

    api.library.add({ id: metaData.id, type: metaData.type, name: metaData.name, poster: metaData.poster }).catch(() => {});

    const videoId = type === "movie" ? id : null;
    const episodes = metaData.videos || [];
    let progress = [];
    try { progress = await api.library.getMetaProgress(id); } catch {}

    let initialStreams = [];
    const firstVideoId = videoId || (episodes.length ? episodes[0].id : null);

    if (firstVideoId) {
      try {
        const { streams: s } = await api.streams.get(type, firstVideoId);
        initialStreams = s;
      } catch {}
    }

    let currentVideoId = firstVideoId;

    function playStream(stream, vidId) {
      if (!stream.url && !stream.ytId) {
        const msg = stream.infoHash
          ? "This stream requires a debrid service. Configure your Torrentio add-on with Real-Debrid or AllDebrid to get playable links."
          : "No playable URL found for this stream.";
        alert(msg);
        return;
      }
      const streamUrl = stream.url || (stream.ytId ? `https://www.youtube.com/watch?v=${stream.ytId}` : "");
      if (!streamUrl) return;
      const parts = (vidId || "").split(":");
      openPlayer(streamUrl, {
        metaId: id,
        videoId: vidId,
        imdbId: id.startsWith("tt") ? id : undefined,
        season: parts[1],
        episode: parts[2],
        streamName: stream.name || stream.title || "",
      });
    }

    const container = renderDetail(metaData, {
      streams: initialStreams,
      episodes,
      progress,
      onStreamSelect: (stream) => playStream(stream, currentVideoId),
      onEpisodeSelect: async (ep) => {
        currentVideoId = ep.id;
        const isMobile = window.innerWidth <= 768;
        try {
          const { streams: s } = await api.streams.get(type, ep.id);

          if (isMobile) {
            // Show full-screen stream selection overlay on mobile
            const overlay = document.createElement("div");
            overlay.className = "stream-overlay";
            const epName = ep.name || ep.title || `Episode ${ep.episode || ""}`;
            overlay.innerHTML = `
              <div class="stream-overlay-header">
                <button class="stream-overlay-back" aria-label="Back">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
                <div class="stream-overlay-title">${esc(epName)}</div>
              </div>
              <div class="stream-overlay-list" id="stream-overlay-list"></div>`;
            document.body.appendChild(overlay);
            requestAnimationFrame(() => overlay.classList.add("open"));

            overlay.querySelector(".stream-overlay-back").addEventListener("click", () => {
              overlay.classList.remove("open");
              setTimeout(() => overlay.remove(), 300);
            });

            const listEl = overlay.querySelector("#stream-overlay-list");
            renderStreamList(listEl, s, (stream) => {
              if (!stream?.url) return;
              overlay.classList.remove("open");
              setTimeout(() => overlay.remove(), 300);
              playStream(stream, ep.id);
            });
          } else {
            // Desktop: update stream list in sidebar
            const streamList = container.querySelector("#stream-list");
            renderStreamList(streamList, s, (stream) => {
              if (!stream?.url) return;
              streamList.querySelectorAll(".stream-item").forEach((el) => el.classList.remove("active"));
              playStream(stream, ep.id);
            });
            const panel = container.querySelector("#stream-panel");
            if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        } catch {}
      },
    });
  } catch (err) {
    renderMessage(`Error loading details: ${err.message}`);
  }
}

async function showLibrary() {
  renderSkeleton(6);
  try {
    const items = await api.library.list();
    renderLibrary(items);
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

async function showAddons() {
  try {
    const addonList = await api.addons.list();
    renderAddons({
      addons: addonList,
      onInstall: async (url) => {
        try {
          await api.addons.install(url);
          showAddons();
        } catch (err) {
          alert(`Install failed: ${err.message}`);
        }
      },
      onImport: async (text) => {
        try {
          const result = await api.addons.import({ stremioExport: text });
          alert(`Imported ${result.imported} of ${result.total} add-ons`);
          showAddons();
        } catch (err) {
          alert(`Import failed: ${err.message}`);
        }
      },
      onRemove: async (id) => {
        await api.addons.remove(id);
        showAddons();
      },
      onToggle: async (id, enabled) => {
        await api.addons.toggle(id, enabled);
      },
    });
  } catch (err) {
    renderMessage(`Error loading add-ons: ${err.message}`);
  }
}

async function showSettingsPage() {
  try {
    const settings = await api.settings.getAll();
    renderSettings(settings, async (newSettings) => {
      for (const [key, value] of Object.entries(newSettings)) {
        await api.settings.set(key, value);
      }
      appSettings = { ...appSettings, ...newSettings };
      applyTheme(newSettings["ui.theme"]);
      alert("Settings saved!");
    });
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

function esc(str) {
  if (!str) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

init();
