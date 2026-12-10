const configuredApiBaseUrl = window.ARCHIVE_CONFIG?.apiBaseUrl?.trim() || "";
const apiBaseUrl = configuredApiBaseUrl
  ? new URL(configuredApiBaseUrl).origin
  : window.location.origin;
const apiUrl = (path) => new URL(path, `${apiBaseUrl}/`).href;
const imageUrl = (id, _width = 560) => `./assets/${id}.svg`;

const demoAlbums = [
  {
    id: "demo-024",
    client: "Client demonstrativ 01",
    event: "Majorat",
    date: "2026-10-18",
    status: "progress",
    photoCount: 286,
    isDemo: true,
    code: "ARH · 024",
    image: imageUrl("demo-eveniment-1"),
    previewImages: [
      imageUrl("demo-eveniment-1", 900),
      imageUrl("demo-eveniment-2", 600),
      imageUrl("demo-eveniment-3", 600),
      imageUrl("demo-eveniment-4", 600)
    ]
  },
  {
    id: "demo-023",
    client: "Client demonstrativ 02",
    event: "Petrecere aniversară",
    date: "2026-09-26",
    status: "ready",
    photoCount: 412,
    isDemo: true,
    code: "ARH · 023",
    image: imageUrl("demo-eveniment-2"),
    previewImages: [
      imageUrl("demo-eveniment-2", 900),
      imageUrl("demo-eveniment-4", 600),
      imageUrl("demo-eveniment-1", 600),
      imageUrl("demo-eveniment-3", 600)
    ]
  },
  {
    id: "demo-022",
    client: "Client demonstrativ 03",
    event: "Majorat",
    date: "2026-08-09",
    status: "progress",
    photoCount: 198,
    isDemo: true,
    code: "ARH · 022",
    image: imageUrl("demo-eveniment-3"),
    previewImages: [
      imageUrl("demo-eveniment-3", 900),
      imageUrl("demo-eveniment-4", 600),
      imageUrl("demo-eveniment-2", 600),
      imageUrl("demo-eveniment-1", 600)
    ]
  }
];

const albums = [...demoAlbums];
const albumList = document.querySelector("#album-list");
const albumSearch = document.querySelector("#album-search");
const emptyState = document.querySelector("#empty-state");
const albumTools = document.querySelector("#album-tools");
const listHeading = document.querySelector("#list-heading");
const clientView = document.querySelector("#client-view");
const storageView = document.querySelector("#storage-view");
const detailsColumn = document.querySelector("#details-column");
const pageTitle = document.querySelector("#page-title");
const pageDescription = document.querySelector("#page-description");
const breadcrumbCurrent = document.querySelector("#breadcrumb-current");
const newAlbumButton = document.querySelector("#new-album-button");
const albumDialog = document.querySelector("#album-dialog");
const driveDialog = document.querySelector("#drive-dialog");
const ownerDialog = document.querySelector("#owner-dialog");
const ownerLoginForm = document.querySelector("#owner-login-form");
ownerLoginForm.action = apiUrl("/api/auth/login");
const ownerLoginError = document.querySelector("#owner-login-error");
const galleryDialog = document.querySelector("#gallery-dialog");
const photoUpload = document.querySelector("#photo-upload");
const toast = document.querySelector("#toast");
const logoutButton = document.querySelector("#logout-button");

let activeFilter = "all";
let activeView = "albums";
let toastTimer;
let backendAvailable = false;
let ownerLoginEnabled = false;
let ownerAuthenticated = false;
let driveConnected = false;
let googleOAuthConfigured = false;
let connectAfterLogin = false;

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entities[character];
  });

const formatDate = (value) => {
  if (!value) return "Dată necompletată";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "Dată necompletată";
  return new Intl.DateTimeFormat("ro-RO", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
};

const showToast = (message) => {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 4200);
};

const renderAlbum = (album) => {
  const article = document.createElement("article");
  article.className = `job-jacket${album.isNew ? " is-new" : ""}`;
  article.dataset.albumId = album.id;

  const isDemo = album.isDemo === true;
  const statusLabel = album.status === "ready"
    ? `Pregătit${isDemo ? " · demo" : ""}`
    : `În lucru${isDemo ? " · demo" : ""}`;
  const statusClass = album.status === "ready" ? "" : " is-progress";
  const countText = isDemo
    ? `${album.photoCount} fotografii · exemplu`
    : album.photoCount
      ? `${album.photoCount} fotografii în Drive`
      : "Dosar în Google Drive";
  const cover = album.image
    ? `<img class="jacket-image" src="${escapeHtml(album.image)}" alt="Imagine demonstrativă pentru ${escapeHtml(album.event)}" loading="lazy">`
    : `<div class="jacket-image-placeholder" aria-label="Album fără fotografie demonstrativă"><span>FĂRĂ PREVIZUALIZARE</span></div>`;

  article.innerHTML = `
    <div class="jacket-order">
      <div class="jacket-image-wrap">
        ${cover}
        ${isDemo ? '<span class="jacket-image-label">EXEMPLU</span>' : ""}
      </div>
      <div class="jacket-copy">
        <p class="order-code">${escapeHtml(album.code)}</p>
        <h2>${escapeHtml(album.client)}</h2>
        <p>${isDemo ? "Dosar demonstrativ" : "Dosar Google Drive"} · ${escapeHtml(formatDate(album.date))}</p>
      </div>
    </div>
    <div class="event-cell">
      <span class="event-name">${escapeHtml(album.event)}</span>
      <span class="event-date">${escapeHtml(formatDate(album.date))}</span>
      <span class="event-count">${escapeHtml(countText)}</span>
    </div>
    <div class="status-cell">
      <span class="status-stamp${statusClass}">${escapeHtml(statusLabel)}</span>
      <span class="status-caption">${isDemo ? "Stare demonstrativă" : "Stare album"}</span>
    </div>
    <div class="jacket-actions">
      <button class="text-action" type="button" data-action="preview" data-album-id="${escapeHtml(album.id)}">
        ${album.folderUrl ? "Deschide în Drive" : "Previzualizează"}
      </button>
      <button class="text-action is-primary" type="button" data-action="upload" data-album-id="${escapeHtml(album.id)}" aria-label="Selectează fotografii pentru ${escapeHtml(album.client)}">
        <svg class="icon"><use href="#icon-upload"></use></svg>
        <span>Adaugă poze</span>
      </button>
    </div>
  `;
  return article;
};

const getVisibleAlbums = () => {
  const query = albumSearch.value.trim().toLocaleLowerCase("ro");
  return albums.filter((album) => {
    const matchesText = `${album.client} ${album.event} ${album.code}`
      .toLocaleLowerCase("ro")
      .includes(query);
    const matchesFilter = activeFilter === "all" || album.status === activeFilter;
    return matchesText && matchesFilter;
  });
};

const renderAlbums = () => {
  const visibleAlbums = getVisibleAlbums();
  albumList.replaceChildren(...visibleAlbums.map(renderAlbum));
  emptyState.hidden = visibleAlbums.length > 0;
  document.querySelector("#nav-album-count").textContent = String(albums.length).padStart(2, "0");
};

const getClients = () => {
  const clientMap = new Map();
  albums.forEach((album) => {
    const existing = clientMap.get(album.client);
    if (existing) {
      existing.albumCount += 1;
    } else {
      clientMap.set(album.client, { name: album.client, albumCount: 1 });
    }
  });
  return [...clientMap.values()];
};

const renderClients = () => {
  const clients = getClients();
  const isDemo = albums.some((album) => album.isDemo);
  clientView.innerHTML = `
    <h2 id="clients-title">Clienți</h2>
    <p>${isDemo ? "Listă demonstrativă, construită din albumele din această previzualizare." : "Clienții și albumele lor salvate în Google Drive."}</p>
    <div class="client-list">
      ${clients.map((client, index) => `
        <button class="client-row" type="button" data-client-name="${escapeHtml(client.name)}">
          <span class="client-monogram" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>
          <span>
            <strong>${escapeHtml(client.name)}</strong>
            <small>${isDemo ? "Date demonstrative · link privat indisponibil" : "Albume organizate în Google Drive"}</small>
          </span>
          <span class="client-album-count">${client.albumCount} ${client.albumCount === 1 ? "album" : "albume"}</span>
        </button>
      `).join("")}
    </div>
  `;
};

const setView = (view) => {
  activeView = view;
  const labels = {
    albums: ["Albume", "Albumele tale", "Dosare de eveniment, pregătite pentru organizare și livrare."],
    clients: ["Clienți", "Clienții tăi", driveConnected ? "Clienții și albumele lor din Google Drive." : "Fiecare client și albumul demonstrativ asociat."],
    storage: ["Stocare", "Stocarea fotografiilor", driveConnected ? "Cont Google conectat pentru albume și fotografii." : "Google Drive este ales ca destinație, dar nu este încă conectat."]
  };
  const [label, title, description] = labels[view];

  document.querySelectorAll(".nav-item").forEach((item) => {
    const selected = item.dataset.view === view;
    item.classList.toggle("is-active", selected);
    if (selected) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });

  breadcrumbCurrent.textContent = label;
  pageTitle.textContent = title;
  pageDescription.textContent = description;
  albumTools.hidden = view !== "albums";
  listHeading.hidden = view !== "albums";
  albumList.hidden = view !== "albums";
  emptyState.hidden = true;
  clientView.hidden = view !== "clients";
  storageView.hidden = view !== "storage";
  detailsColumn.hidden = view === "storage";
  newAlbumButton.hidden = view === "storage";
  document.querySelector(".demo-notice").hidden = view === "storage" || driveConnected;
  document.querySelector(".collection-mark").hidden = view !== "albums";

  if (view === "albums") renderAlbums();
  if (view === "clients") renderClients();
};

const openGallery = (albumId) => {
  const album = albums.find((item) => item.id === albumId);
  if (!album) return;

  document.querySelector("#gallery-dialog-title").textContent = album.event;
  document.querySelector("#gallery-dialog-description").textContent =
    `${album.client} · ${formatDate(album.date)} · previzualizare demonstrativă`;
  const gallery = document.querySelector("#gallery-images");
  gallery.replaceChildren();

  if (!album.previewImages?.length) {
    const empty = document.createElement("p");
    empty.className = "gallery-empty";
    empty.textContent = "Albumul nou nu are fotografii demonstrative.";
    gallery.append(empty);
  } else {
    album.previewImages.forEach((url, index) => {
      const image = document.createElement("img");
      image.src = url.replace("w=600", "w=1000");
      image.alt = `Fotografie demonstrativă ${index + 1} pentru ${album.event}`;
      image.loading = "lazy";
      gallery.append(image);
    });
  }
  galleryDialog.showModal();
};

const requestJson = async (url, options = {}) => {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(apiUrl(url), {
    ...options,
    headers,
    credentials: "include"
  });
  if (response.status === 401 && backendAvailable) setOwnerAuthenticated(false);
  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json") ? await response.json() : {};
  if (!response.ok) {
    throw new Error(result.error || "Cererea către server nu a reușit.");
  }
  return result;
};

const setDriveConnection = (connected, account = null) => {
  driveConnected = connected;
  const state = document.querySelector("#drive-connection-state");
  const stamp = document.querySelector("#storage-drive-stamp");
  const headerStatus = document.querySelector("#header-drive-status");
  const description = document.querySelector("#drive-description");
  const footnote = document.querySelector("#drive-footnote");
  const connectButton = document.querySelector("#connect-drive-button");
  const storageConnectButton = document.querySelector("#storage-setup-button");
  const disconnectButtons = [
    document.querySelector("#drive-disconnect-button"),
    document.querySelector("#drive-disconnect-panel-button")
  ];

  state.replaceChildren();
  const dot = document.createElement("span");
  dot.className = "connection-dot";
  if (connected) dot.classList.add("is-connected");
  state.append(dot, document.createTextNode(connected ? `Conectat${account ? ` · ${account}` : ""}` : "Neconectat"));
  headerStatus.textContent = connected ? "Google Drive conectat" : "Google Drive neconectat";
  description.textContent = connected
    ? "Albumele și fotografiile noi sunt păstrate în Google Drive."
    : "Conectează contul Google pentru a crea dosare și a încărca fotografii.";
  footnote.lastChild.textContent = connected
    ? " Tokenurile sunt păstrate criptat pe server."
    : " Nicio fotografie nu este trimisă nicăieri.";
  stamp.textContent = connected ? "CONECTAT" : googleOAuthConfigured ? "GATA DE CONECTARE" : "NECONFIGURAT";
  stamp.classList.toggle("is-progress", !connected);
  connectButton.hidden = connected;
  storageConnectButton.hidden = connected;
  disconnectButtons.forEach((button) => {
    button.hidden = !connected;
  });
  document.querySelector("#workspace-status").textContent = connected
    ? "conectat la Google Drive"
    : "spațiu demonstrativ";
  document.querySelector("#workflow-note").textContent = connected
    ? "Încărcarea în Drive este activă; linkurile pentru clienți sunt dezactivate."
    : googleOAuthConfigured
      ? "Conectează Google Drive pentru a activa încărcarea fotografiilor."
      : "Pașii 2 și 3 se activează după configurarea Google Drive.";
  if (activeView === "storage") {
    pageDescription.textContent = connected
      ? "Cont Google conectat pentru albume și fotografii."
      : "Google Drive este ales ca destinație, dar nu este încă conectat.";
  } else if (activeView === "clients") {
    pageDescription.textContent = connected
      ? "Clienții și albumele lor din Google Drive."
      : "Fiecare client și albumul demonstrativ asociat.";
  }
  document.querySelector(".demo-notice").hidden = connected || activeView === "storage";
};

const showLoginError = (message) => {
  ownerLoginError.textContent = message;
  ownerLoginError.hidden = !message;
};

const setOwnerAuthenticated = (authenticated) => {
  ownerAuthenticated = authenticated;
  logoutButton.hidden = !authenticated;
};

const loadDriveAlbums = async () => {
  const { albums: driveAlbums } = await requestJson("/api/albums");
  albums.splice(0, albums.length, ...driveAlbums.map((album) => ({
    ...album,
    isDemo: false,
    photoCount: album.photoCount || 0
  })));
  renderAlbums();
  renderClients();
};

const updateDriveStatus = async () => {
  try {
    const status = await requestJson("/api/drive/status");
    setDriveConnection(status.connected, status.account);
    if (status.connected) await loadDriveAlbums();
  } catch (error) {
    if (/Configurează/.test(error.message)) {
      showToast(error.message);
      return;
    }
    if (/Autentifică-te/.test(error.message)) {
      setOwnerAuthenticated(false);
      ownerDialog.showModal();
      return;
    }
    showToast(error.message);
  }
};

const beginGoogleConnection = async () => {
  try {
    const { url } = await requestJson("/api/drive/oauth/start", { method: "POST", body: "{}" });
    window.location.assign(url);
  } catch (error) {
    showToast(error.message);
    if (/Autentifică-te/.test(error.message)) ownerDialog.showModal();
  }
};

const initializeBackend = async () => {
  try {
    const response = await fetch(apiUrl("/api/auth/session"), {
      headers: { Accept: "application/json" },
      credentials: "include"
    });
    if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) {
      if (configuredApiBaseUrl) {
        showToast("API-ul nu a răspuns corect. Verifică URL-ul backend-ului și configurarea CORS.");
      }
      return;
    }
    const session = await response.json();
    backendAvailable = true;
    ownerLoginEnabled = session.enabled;
    googleOAuthConfigured = session.googleConfigured;
    setOwnerAuthenticated(session.authenticated);

    if (!session.enabled) return;
    if (!session.authenticated) {
      ownerDialog.showModal();
      return;
    }
    await updateDriveStatus();
  } catch {
    backendAvailable = false;
    if (configuredApiBaseUrl) {
      showToast("Nu s-a putut conecta la API. Verifică URL-ul backend-ului și configurarea CORS.");
    }
  }
};

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelector("#new-album-button").addEventListener("click", () => {
  if (backendAvailable) {
    if (!ownerLoginEnabled) {
      showToast("Configurează APP_PASSWORD și SESSION_SECRET în .env înainte de a crea albume.");
      return;
    }
    if (!ownerAuthenticated) {
      ownerDialog.showModal();
      return;
    }
    if (!driveConnected) {
      showToast("Conectează mai întâi Google Drive din Stocare.");
      return;
    }
  }
  albumDialog.showModal();
  albumDialog.querySelector('input[name="client"]').focus();
});

document.querySelector("#album-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const client = String(formData.get("client") || "").trim();
  const eventName = String(formData.get("event") || "").trim();
  const date = String(formData.get("date") || "");
  if (!client || !eventName) return;

  if (backendAvailable && driveConnected) {
    try {
      const { album } = await requestJson("/api/albums", {
        method: "POST",
        body: JSON.stringify({ client, event: eventName, date })
      });
      albums.unshift({ ...album, isDemo: false, isNew: true });
    } catch (error) {
      showToast(error.message);
      return;
    }
  } else {
    const id = globalThis.crypto?.randomUUID?.() || `local-${Date.now()}`;
    albums.unshift({
      id,
      client,
      event: eventName,
      date,
      status: "progress",
      photoCount: 0,
      code: "LOCAL · DEMO",
      isDemo: true,
      isNew: true
    });
  }
  form.reset();
  albumDialog.close();
  setView("albums");
  albumSearch.value = "";
  activeFilter = "all";
  document.querySelectorAll(".filter-button").forEach((button) => {
    const selected = button.dataset.filter === "all";
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  renderAlbums();
  renderClients();
  showToast(driveConnected
    ? "Dosarul a fost creat în Google Drive."
    : "Dosarul a fost adăugat doar în această previzualizare. Nu a fost salvat în Google Drive.");
});

document.querySelectorAll(".filter-button").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach((filterButton) => {
      const selected = filterButton === button;
      filterButton.classList.toggle("is-selected", selected);
      filterButton.setAttribute("aria-pressed", String(selected));
    });
    renderAlbums();
  });
});

albumSearch.addEventListener("input", renderAlbums);

document.querySelector("#clear-filters").addEventListener("click", () => {
  albumSearch.value = "";
  activeFilter = "all";
  document.querySelector('[data-filter="all"]').click();
});

albumList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, albumId } = button.dataset;
  if (action === "preview") {
    const album = albums.find((item) => item.id === albumId);
    if (album?.folderUrl) {
      window.open(album.folderUrl, "_blank", "noopener,noreferrer");
    } else {
      openGallery(albumId);
    }
  }
  if (action === "upload") {
    if (backendAvailable && !driveConnected) {
      showToast("Conectează Google Drive înainte de a încărca fotografii.");
      return;
    }
    photoUpload.dataset.albumId = albumId;
    photoUpload.value = "";
    photoUpload.click();
  }
});

photoUpload.addEventListener("change", async () => {
  const selectedFiles = [...photoUpload.files];
  if (selectedFiles.length === 0) return;
  const count = selectedFiles.length;
  const albumId = photoUpload.dataset.albumId;
  if (backendAvailable && driveConnected) {
    const uploadData = new FormData();
    selectedFiles.forEach((file) => uploadData.append("photos", file));
    try {
      const { photos, failures } = await requestJson(
        `/api/albums/${encodeURIComponent(albumId)}/photos`,
        { method: "POST", body: uploadData }
      );
      const album = albums.find((item) => item.id === albumId);
      if (album) album.photoCount = (album.photoCount || 0) + photos.length;
      renderAlbums();
      showToast(failures.length
        ? `${photos.length} încărcate; ${failures.length} nu au putut fi încărcate.`
        : `${photos.length} ${photos.length === 1 ? "fotografie încărcată" : "fotografii încărcate"} în Google Drive.`);
    } catch (error) {
      showToast(error.message);
    }
    return;
  }
  showToast(
    `${count} ${count === 1 ? "fotografie selectată" : "fotografii selectate"} pentru previzualizare. Google Drive nu este conectat, fișierele nu au fost încărcate.`
  );
});

clientView.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-client-name]");
  if (!button) return;
  setView("albums");
  albumSearch.value = button.dataset.clientName;
  renderAlbums();
  albumSearch.focus();
});

const connectDrive = () => {
  if (!backendAvailable) {
    driveDialog.showModal();
    return;
  }
  if (!ownerLoginEnabled) {
    showToast("Configurează APP_PASSWORD și SESSION_SECRET în fișierul .env.");
    return;
  }
  if (!ownerAuthenticated) {
    connectAfterLogin = true;
    ownerDialog.showModal();
    return;
  }
  beginGoogleConnection();
};

document.querySelector("#connect-drive-button").addEventListener("click", connectDrive);
document.querySelector("#storage-setup-button").addEventListener("click", connectDrive);

ownerLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const password = new FormData(ownerLoginForm).get("password");
  showLoginError("");
  try {
    await requestJson("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password })
    });
    setOwnerAuthenticated(true);
    ownerLoginForm.reset();
    ownerDialog.close();
    if (connectAfterLogin) {
      connectAfterLogin = false;
      await beginGoogleConnection();
    } else {
      await updateDriveStatus();
    }
  } catch (error) {
    showLoginError(error.message);
    ownerLoginForm.querySelector('input[name="password"]').focus();
  }
});

const disconnectGoogleDrive = async () => {
  try {
    await requestJson("/api/drive/disconnect", { method: "POST", body: "{}" });
    setDriveConnection(false);
    albums.splice(0, albums.length, ...demoAlbums);
    renderAlbums();
    renderClients();
    showToast("Google Drive a fost deconectat.");
  } catch (error) {
    showToast(error.message);
  }
};

document.querySelector("#drive-disconnect-button").addEventListener("click", disconnectGoogleDrive);
document.querySelector("#drive-disconnect-panel-button").addEventListener("click", disconnectGoogleDrive);
logoutButton.addEventListener("click", async () => {
  try {
    await requestJson("/api/auth/logout", { method: "POST", body: "{}" });
    setOwnerAuthenticated(false);
    setDriveConnection(false);
    albums.splice(0, albums.length, ...demoAlbums);
    renderAlbums();
    renderClients();
    ownerDialog.showModal();
  } catch (error) {
    showToast(error.message);
  }
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => {
    document.getElementById(button.dataset.closeDialog).close();
  });
});

const legalDialog = document.querySelector("#legal-dialog");
const legalDialogTitle = document.querySelector("#legal-dialog-title");
const legalTabs = [...document.querySelectorAll("[data-legal-tab]")];

const openLegalDialog = (section = "privacy") => {
  legalTabs.forEach((tab) => {
    const selected = tab.dataset.legalTab === section;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  document.querySelectorAll("[data-legal-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.legalPanel !== section;
  });
  legalDialogTitle.textContent = section === "cookies"
    ? "Setări cookie-uri"
    : "Confidențialitate și termeni";
  if (!legalDialog.open) legalDialog.showModal();
  legalTabs.find((tab) => tab.dataset.legalTab === section)?.focus();
};

document.querySelectorAll("[data-open-legal]").forEach((button) => {
  button.addEventListener("click", () => openLegalDialog(button.dataset.openLegal));
});

legalTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => openLegalDialog(tab.dataset.legalTab));
  tab.addEventListener("keydown", (event) => {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % legalTabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + legalTabs.length) % legalTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = legalTabs.length - 1;
    else return;

    event.preventDefault();
    openLegalDialog(legalTabs[nextIndex].dataset.legalTab);
  });
});

document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

const cookieBanner = document.querySelector("#cookie-banner");
const cookiePreferenceKey = "archive-cookie-preference";

const saveCookiePreference = (value) => {
  try {
    localStorage.setItem(cookiePreferenceKey, JSON.stringify({
      value,
      timestamp: new Date().toISOString()
    }));
  } catch {
    // The notice remains usable if browser storage is blocked.
  }
};

const cookiePreference = (() => {
  try {
    return JSON.parse(localStorage.getItem(cookiePreferenceKey) || "null");
  } catch {
    return null;
  }
})();

if (!cookiePreference) cookieBanner.hidden = false;

const acceptCookieChoice = (value) => {
  saveCookiePreference(value);
  cookieBanner.hidden = true;
};

document.querySelector("#cookie-accept-all-button").addEventListener("click", () => {
  acceptCookieChoice("all");
});

document.querySelector("#cookie-accept-essential-button").addEventListener("click", () => {
  acceptCookieChoice("essential-only");
});

document.querySelector("#cookie-details-button").addEventListener("click", () => {
  openLegalDialog("cookies");
});

document.querySelector("#open-cookie-settings").addEventListener("click", () => {
  openLegalDialog("cookies");
});

document.addEventListener("keydown", (event) => {
  if (
    event.key === "/" &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    activeView === "albums" &&
    !event.target.matches("input, textarea, select, [contenteditable='true']")
  ) {
    event.preventDefault();
    albumSearch.focus();
  }
});

renderAlbums();
initializeBackend().then(() => {
  const result = new URLSearchParams(window.location.search).get("drive");
  if (result) {
    window.history.replaceState({}, "", window.location.pathname);
    if (result === "connected") showToast("Google Drive a fost conectat.");
    if (result === "error") showToast("Conectarea Google Drive nu a fost finalizată.");
  }
});
