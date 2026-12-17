import * as api from "./api.js?v=10";
import { createPlayer } from "./player.js?v=10";
import {
  renderRow, renderGrid, renderHero, renderSkeleton, renderMessage, renderDetail,
  renderStreamList, renderAddons, renderSettings, renderLibrary, applyTheme,
} from "./ui.js?v=10";

let player = null;
let appSettings = {};

async function init() {
  try {
    appSettings = await api.settings.getAll();
    applyTheme(appSettings["ui.theme"]);
  } catch {}

  wireSidebar();
  wireSearch();
  window.addEventListener("hashchange", route);
  route();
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
    const catalogs = await api.catalog.available();
    if (!catalogs.length) {
      renderMessage("No add-ons installed. Go to Add-ons to get started!");
      return;
    }

    const viewEl = document.getElementById("view");
    viewEl.innerHTML = "";

    const movieCatalogs = catalogs.filter((c) => c.catalog.type === "movie");
    const seriesCatalogs = catalogs.filter((c) => c.catalog.type === "series");

    let heroShown = false;
    const heroCandidates = [];
    const shown = new Set();

    const addRow = async (cat, label) => {
      const key = `${cat.catalog.type}:${cat.catalog.id}`;
      if (shown.has(key)) return;
      shown.add(key);
      try {
        const { metas } = await api.catalog.get(cat.catalog.type, cat.catalog.id);
        if (!metas.length) return;

        // Collect hero candidates from first few items with posters
        for (const m of metas.slice(0, 5)) {
          if (m.poster && heroCandidates.length < 10) heroCandidates.push(m);
        }

        if (!heroShown && heroCandidates.length) {
          viewEl.appendChild(renderHero(heroCandidates));
          heroShown = true;
        }

        viewEl.appendChild(renderRow(metas.slice(0, 25), {
          heading: label || cat.catalog.name || cat.catalog.id,
          addonName: cat.addonName,
        }));
      } catch {}
    };

    // Interleave movie and series catalogs: Popular Movies, Popular Series, etc.
    const maxRows = Math.max(movieCatalogs.length, seriesCatalogs.length);
    for (let i = 0; i < Math.min(maxRows, 4); i++) {
      if (movieCatalogs[i]) await addRow(movieCatalogs[i]);
      if (seriesCatalogs[i]) await addRow(seriesCatalogs[i]);
    }

    if (!viewEl.children.length) renderMessage("No content available. Check your add-ons.");
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

async function showTypeCatalog(type) {
  renderSkeleton();
  try {
    const catalogs = await api.catalog.available();
    const typeCatalogs = catalogs.filter((c) => c.catalog.type === type);
    if (!typeCatalogs.length) {
      renderMessage(`No ${type} catalogs. Install an add-on that provides ${type} content.`);
      return;
    }

    const viewEl = document.getElementById("view");
    viewEl.innerHTML = "";

    let heroShown = false;
    const heroCandidates = [];

    for (const cat of typeCatalogs.slice(0, 6)) {
      try {
        const { metas } = await api.catalog.get(type, cat.catalog.id);
        if (!metas.length) continue;

        for (const m of metas.slice(0, 5)) {
          if (m.poster && heroCandidates.length < 10) heroCandidates.push(m);
        }
        if (!heroShown && heroCandidates.length) {
          viewEl.appendChild(renderHero(heroCandidates));
          heroShown = true;
        }

        viewEl.appendChild(renderRow(metas.slice(0, 25), {
          heading: cat.catalog.name || cat.catalog.id,
        }));
      } catch {}
    }
  } catch (err) {
    renderMessage(`Error: ${err.message}`);
  }
}

async function showSearch(query) {
  if (!query) return showHome();
  document.getElementById("search-input").value = query;
  renderSkeleton(8);

  try {
    const [movies, series] = await Promise.allSettled([
      api.catalog.search("movie", query),
      api.catalog.search("series", query),
    ]);

    const allMetas = [];
    const seen = new Set();
    for (const r of [movies, series]) {
      if (r.status === "fulfilled") {
        for (const m of r.value.metas || []) {
          if (!seen.has(m.id)) { seen.add(m.id); allMetas.push(m); }
        }
      }
    }

    if (!allMetas.length) {
      renderMessage(`No results for "${query}"`);
      return;
    }
    renderGrid(allMetas, { heading: `Results for "${query}"` });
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
