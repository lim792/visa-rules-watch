(() => {
  const CHANGE_TYPES = {
    "visa-free-added": "Visa-free access added",
    "visa-free-removed": "Visa-free access removed",
    "stay-length-changed": "Stay length changed",
    "e-visa-eta-introduced": "e-visa or ETA introduced",
    "fee-change": "Fee change",
    "entry-requirement": "Entry requirement",
    suspension: "Suspension",
    other: "Other",
  };

  const REQUIREMENT_LABELS = {
    "visa-free": "Visa-free",
    "visa on arrival": "Visa on arrival",
    "e-visa": "e-visa",
    eTA: "eTA",
    "visa required": "Visa required",
  };

  const state = {
    usingDemo: false,
    countries: [],
    countryByIso: new Map(),
    changes: [],
    rules: [],
    status: {},
    filters: {
      search: "",
      destination: "",
      passport: "",
      type: "",
      from: "",
      to: "",
      week: false,
    },
  };

  const els = {
    header: document.getElementById("site-header"),
    projectsToggle: document.getElementById("projects-toggle"),
    projectsMenu: document.getElementById("projects-menu"),
    lastChecked: document.getElementById("last-checked"),
    itemCount: document.getElementById("item-count"),
    footerChecked: document.getElementById("footer-last-checked"),
    exampleBanner: document.getElementById("example-banner"),
    pickerForm: document.getElementById("picker-form"),
    passportSearch: document.getElementById("passport-search"),
    destinationSearch: document.getElementById("destination-search"),
    passport: document.getElementById("passport"),
    destination: document.getElementById("destination"),
    passportList: document.getElementById("passport-list"),
    destinationList: document.getElementById("destination-list"),
    resultCard: document.getElementById("result-card"),
    statChanges: document.getElementById("stat-changes"),
    statRules: document.getElementById("stat-rules"),
    statWeek: document.getElementById("stat-week"),
    statDestinations: document.getElementById("stat-destinations"),
    weekList: document.getElementById("week-list"),
    showWeek: document.getElementById("show-week"),
    search: document.getElementById("search"),
    searchClear: document.getElementById("search-clear"),
    filtersToggle: document.getElementById("filters-toggle"),
    filtersClose: document.getElementById("filters-close"),
    filterSheet: document.getElementById("filter-sheet"),
    filterBackdrop: document.getElementById("filter-backdrop"),
    toolbar: document.querySelector(".toolbar"),
    filterDestination: document.getElementById("filter-destination"),
    filterPassport: document.getElementById("filter-passport"),
    filterType: document.getElementById("filter-type"),
    filterFrom: document.getElementById("filter-from"),
    filterTo: document.getElementById("filter-to"),
    thisWeek: document.getElementById("this-week"),
    statusLine: document.getElementById("status-line"),
    resetFilters: document.getElementById("reset-filters"),
    loadingState: document.getElementById("loading-state"),
    errorState: document.getElementById("error-state"),
    errorMessage: document.getElementById("error-message"),
    retryLoad: document.getElementById("retry-load"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyCopy: document.getElementById("empty-copy"),
    emptyReset: document.getElementById("empty-reset"),
    changeList: document.getElementById("change-list"),
  };

  function params() {
    return new URLSearchParams(window.location.search);
  }

  function countryName(iso2) {
    return state.countryByIso.get(iso2)?.name || iso2;
  }

  function countryUrl(iso2) {
    return state.countryByIso.get(iso2)?.official_entry_url || "";
  }

  function formatDate(value) {
    if (!value) return "Not published";
    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(date);
  }

  function formatDateTime(value) {
    if (!value) return "Not yet run";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
      timeZoneName: "short",
    }).format(date);
  }

  function startOfWeekWindow() {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    start.setUTCDate(start.getUTCDate() - 6);
    return start.toISOString().slice(0, 10);
  }

  function isThisWeek(change) {
    return String(change.date_announced || "") >= startOfWeekWindow();
  }

  function requirementClass(requirement) {
    if (requirement === "visa-free") return "badge-free";
    if (requirement === "visa required") return "badge-required";
    if (requirement === "visa on arrival" || requirement === "e-visa" || requirement === "eTA") {
      return "badge-conditional";
    }
    return "badge-unknown";
  }

  function requirementLabel(requirement) {
    return REQUIREMENT_LABELS[requirement] || "Unknown";
  }

  function passportText(change) {
    if (change.passports_affected === "all") return "All passports";
    if (Array.isArray(change.passports_affected) && change.passports_affected.length) {
      return change.passports_affected.map((iso) => countryName(iso)).join(", ");
    }
    return "Passports not listed";
  }

  function destinationText(change) {
    const countries = Array.isArray(change.countries_affected) ? change.countries_affected : [];
    if (!countries.length) return "Destination not listed";
    return countries.map((country) => country.name || countryName(country.iso2)).join(", ");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  async function fetchJson(path) {
    const response = await fetch(path, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not load ${path}`);
    return response.json();
  }

  function isEmptyArray(value) {
    return Array.isArray(value) && value.length === 0;
  }

  async function loadData() {
    const previewEmpty = params().get("preview") === "empty";
    const [changes, rules, status, countries] = await Promise.all([
      fetchJson("data/changes.json"),
      fetchJson("data/rules.json"),
      fetchJson("data/status.json"),
      fetchJson("data/countries.json"),
    ]);

    if (!Array.isArray(changes) || !Array.isArray(rules) || !Array.isArray(countries)) {
      throw new Error("Live data files must be JSON arrays.");
    }

    const liveEmpty = isEmptyArray(changes) && isEmptyArray(rules);
    if (previewEmpty) {
      state.usingDemo = false;
      state.changes = [];
      state.rules = [];
      state.status = status || {};
      state.countries = countries;
    } else if (liveEmpty) {
      const [demoChanges, demoRules, demoStatus, demoCountries] = await Promise.all([
        fetchJson("data/demo-changes.json"),
        fetchJson("data/demo-rules.json"),
        fetchJson("data/demo-status.json"),
        fetchJson("data/demo-countries.json"),
      ]);
      state.usingDemo = true;
      state.changes = Array.isArray(demoChanges) ? demoChanges : [];
      state.rules = Array.isArray(demoRules) ? demoRules : [];
      state.status = demoStatus || {};
      state.countries = Array.isArray(demoCountries) ? demoCountries : [];
    } else {
      state.usingDemo = false;
      state.changes = changes;
      state.rules = rules;
      state.status = status || {};
      state.countries = countries;
    }

    state.countryByIso = new Map(state.countries.map((country) => [country.iso2, country]));
  }

  function fillSelect(select, values, allLabel) {
    const current = select.value;
    select.innerHTML = "";
    const all = document.createElement("option");
    all.value = "";
    all.textContent = allLabel;
    select.append(all);
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value.iso2;
      option.textContent = `${value.name} (${value.iso2})`;
      select.append(option);
    });
    if ([...select.options].some((option) => option.value === current)) {
      select.value = current;
    }
  }

  function matchingCountries(query) {
    const q = query.trim().toLowerCase();
    return state.countries.filter((country) => {
      if (!q) return true;
      return country.name.toLowerCase().includes(q) || country.iso2.toLowerCase().includes(q);
    });
  }

  function renderComboList(list, input, hidden, query) {
    const matches = matchingCountries(query);
    list.innerHTML = "";
    if (!matches.length) {
      const empty = document.createElement("li");
      empty.className = "combo-empty";
      empty.textContent = "No matching country";
      list.append(empty);
    } else {
      matches.forEach((country, index) => {
        const item = document.createElement("li");
        item.setAttribute("role", "option");
        item.id = `${list.id}-opt-${country.iso2}`;
        item.dataset.iso2 = country.iso2;
        item.setAttribute("aria-selected", hidden.value === country.iso2 ? "true" : "false");
        item.textContent = `${country.name} (${country.iso2})`;
        if (index === 0) item.dataset.active = "true";
        list.append(item);
      });
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function closeCombo(input, list) {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
  }

  function selectCountry(hidden, input, list, iso2) {
    const country = state.countryByIso.get(iso2);
    if (!country) return;
    hidden.value = country.iso2;
    input.value = `${country.name} (${country.iso2})`;
    closeCombo(input, list);
  }

  function bindCombo(input, hidden, list) {
    input.addEventListener("focus", () => renderComboList(list, input, hidden, input.value.includes("(") ? "" : input.value));
    input.addEventListener("input", () => {
      hidden.value = "";
      renderComboList(list, input, hidden, input.value);
    });
    input.addEventListener("keydown", (event) => {
      const options = [...list.querySelectorAll('[role="option"]')];
      const activeIndex = options.findIndex((option) => option.dataset.active === "true");
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (list.hidden) renderComboList(list, input, hidden, input.value);
        const next = options[Math.min(options.length - 1, Math.max(0, activeIndex + 1))] || options[0];
        options.forEach((option) => {
          option.dataset.active = "false";
        });
        if (next) {
          next.dataset.active = "true";
          input.setAttribute("aria-activedescendant", next.id);
        }
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        const prev = options[Math.max(0, activeIndex - 1)] || options[0];
        options.forEach((option) => {
          option.dataset.active = "false";
        });
        if (prev) {
          prev.dataset.active = "true";
          input.setAttribute("aria-activedescendant", prev.id);
        }
      } else if (event.key === "Enter") {
        const active = options.find((option) => option.dataset.active === "true") || options[0];
        if (active && !list.hidden) {
          event.preventDefault();
          selectCountry(hidden, input, list, active.dataset.iso2);
        }
      } else if (event.key === "Escape") {
        closeCombo(input, list);
      }
    });
    list.addEventListener("mousedown", (event) => {
      const option = event.target.closest('[role="option"]');
      if (!option) return;
      event.preventDefault();
      selectCountry(hidden, input, list, option.dataset.iso2);
    });
    input.addEventListener("blur", () => {
      window.setTimeout(() => closeCombo(input, list), 120);
    });
  }

  function findRule(passport, destination) {
    return state.rules.find((rule) => rule.passport === passport && rule.destination === destination);
  }

  function renderResult() {
    const passport = els.passport.value;
    const destination = els.destination.value;
    if (!passport || !destination) {
      els.resultCard.hidden = true;
      els.resultCard.innerHTML = "";
      return;
    }

    const rule = findRule(passport, destination);
    const destName = countryName(destination);
    const passName = countryName(passport);
    const official = rule?.official_source_url || countryUrl(destination);

    if (!rule) {
      els.resultCard.hidden = false;
      els.resultCard.innerHTML = `
        <div class="result-top">
          <div>
            <h3>${escapeHtml(passName)} passport to ${escapeHtml(destName)}</h3>
            <p class="muted">This corridor is not covered yet.</p>
          </div>
          <span class="badge badge-unknown"><span class="dot" aria-hidden="true"></span>Not covered yet</span>
        </div>
        <p class="result-notes">Visa Rules Watch only shows a requirement when an official source has been checked. Open the destination’s official page rather than relying on a guess.</p>
        <div class="result-links">
          ${official ? `<a href="${escapeHtml(official)}" rel="noopener noreferrer">Official destination page ↗</a>` : "<span class='muted'>No official link is listed for this destination yet.</span>"}
        </div>
      `;
      return;
    }

    els.resultCard.hidden = false;
    els.resultCard.innerHTML = `
      <div class="result-top">
        <div>
          <h3>${escapeHtml(passName)} passport to ${escapeHtml(destName)}</h3>
          <p class="muted">Checked against the official source on ${escapeHtml(formatDate(rule.last_checked))}.</p>
        </div>
        <span class="badge ${requirementClass(rule.requirement)}"><span class="dot" aria-hidden="true"></span>${escapeHtml(requirementLabel(rule.requirement))}</span>
      </div>
      <dl class="result-meta">
        <div>
          <dt>Requirement</dt>
          <dd>${escapeHtml(requirementLabel(rule.requirement))}</dd>
        </div>
        <div>
          <dt>Maximum stay</dt>
          <dd>${escapeHtml(rule.max_stay || "Not published")}</dd>
        </div>
        <div>
          <dt>Last checked</dt>
          <dd>${escapeHtml(formatDate(rule.last_checked))}</dd>
        </div>
      </dl>
      ${rule.notes ? `<p class="result-notes">${escapeHtml(rule.notes)}</p>` : ""}
      <div class="result-links">
        <a href="${escapeHtml(rule.official_source_url)}" rel="noopener noreferrer">Official source ↗</a>
      </div>
    `;
  }

  function changeMatches(change) {
    const { search, destination, passport, type, from, to, week } = state.filters;
    if (destination) {
      const hit = (change.countries_affected || []).some((country) => country.iso2 === destination);
      if (!hit) return false;
    }
    if (passport) {
      if (change.passports_affected !== "all") {
        const list = Array.isArray(change.passports_affected) ? change.passports_affected : [];
        if (!list.includes(passport)) return false;
      }
    }
    if (type && change.change_type !== type) return false;
    if (from && String(change.date_announced || "") < from) return false;
    if (to && String(change.date_announced || "") > to) return false;
    if (week && !isThisWeek(change)) return false;
    if (search) {
      const haystack = [
        change.summary,
        change.before,
        change.after,
        destinationText(change),
        passportText(change),
        CHANGE_TYPES[change.change_type],
        ...(change.countries_affected || []).map((country) => country.iso2),
        ...(Array.isArray(change.passports_affected) ? change.passports_affected : []),
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(search.toLowerCase())) return false;
    }
    return true;
  }

  function filtersActive() {
    const f = state.filters;
    return Boolean(f.search || f.destination || f.passport || f.type || f.from || f.to || f.week);
  }

  function renderChangeCard(change) {
    const extra = Array.isArray(change.extra_source_urls) ? change.extra_source_urls : [];
    return `
      <article class="change-card" id="change-${escapeHtml(change.id)}">
        <div class="badge-row">
          <span class="badge badge-type">${escapeHtml(CHANGE_TYPES[change.change_type] || "Other")}</span>
          <span class="badge badge-unknown">${escapeHtml(destinationText(change))}</span>
          <span class="date-chip">${escapeHtml(formatDate(change.date_announced))}</span>
        </div>
        <h3>${escapeHtml(change.summary)}</h3>
        <p class="summary">Passports: ${escapeHtml(passportText(change))}</p>
        <div class="before-after">
          <div>
            <p class="stat-label">Before</p>
            <p>${escapeHtml(change.before || "Not published")}</p>
          </div>
          <div>
            <p class="stat-label">After</p>
            <p>${escapeHtml(change.after || "Not published")}</p>
          </div>
        </div>
        <dl class="facts">
          <div>
            <dt>Announced</dt>
            <dd>${escapeHtml(formatDate(change.date_announced))}</dd>
          </div>
          <div>
            <dt>Effective</dt>
            <dd>${escapeHtml(formatDate(change.date_effective))}</dd>
          </div>
          <div>
            <dt>Verified</dt>
            <dd>${escapeHtml(formatDate(change.verified_on))}</dd>
          </div>
        </dl>
        <div class="card-foot">
          <a href="${escapeHtml(change.official_source_url)}" rel="noopener noreferrer">Official source ↗</a>
          ${extra
            .map((url, index) => `<a href="${escapeHtml(url)}" rel="noopener noreferrer">Extra source ${index + 1} ↗</a>`)
            .join("")}
        </div>
      </article>
    `;
  }

  function renderWeek() {
    const weekChanges = state.changes.filter(isThisWeek).slice(0, 3);
    if (!weekChanges.length) {
      els.weekList.innerHTML = `<article class="week-card"><h3>No changes this week</h3><p>The daily check has not logged a new announcement in the last seven days.</p></article>`;
      return;
    }
    els.weekList.innerHTML = weekChanges
      .map(
        (change) => `
        <article class="week-card">
          <div class="badge-row">
            <span class="badge badge-type">${escapeHtml(CHANGE_TYPES[change.change_type] || "Other")}</span>
            <span class="date-chip">${escapeHtml(formatDate(change.date_announced))}</span>
          </div>
          <h3>${escapeHtml(destinationText(change))}</h3>
          <p>${escapeHtml(change.summary)}</p>
        </article>`
      )
      .join("");
  }

  function renderChanges() {
    const matches = state.changes.filter(changeMatches);
    els.loadingState.hidden = true;
    els.errorState.hidden = true;
    els.statusLine.textContent = `${matches.length} of ${state.changes.length} change${state.changes.length === 1 ? "" : "s"} shown`;
    els.resetFilters.hidden = !filtersActive();
    els.searchClear.hidden = !state.filters.search;

    if (!state.changes.length) {
      els.changeList.hidden = true;
      els.emptyState.hidden = false;
      els.emptyTitle.textContent = "No rule changes logged yet";
      els.emptyCopy.textContent = "The first daily check will add official, source-linked announcements here.";
      els.emptyReset.hidden = true;
      return;
    }

    if (!matches.length) {
      els.changeList.hidden = true;
      els.emptyState.hidden = false;
      els.emptyTitle.textContent = "No changes match these filters";
      els.emptyCopy.textContent = "Try a different destination, passport or date range, or reset the filters.";
      els.emptyReset.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.changeList.hidden = false;
    els.changeList.innerHTML = matches.map(renderChangeCard).join("");
  }

  function writeUrl() {
    const next = new URLSearchParams();
    if (els.passport.value) next.set("passport", els.passport.value);
    if (els.destination.value) next.set("to", els.destination.value);
    if (state.filters.search) next.set("q", state.filters.search);
    if (state.filters.destination) next.set("dest", state.filters.destination);
    if (state.filters.passport) next.set("pass", state.filters.passport);
    if (state.filters.type) next.set("type", state.filters.type);
    if (state.filters.from) next.set("from", state.filters.from);
    if (state.filters.to) next.set("until", state.filters.to);
    if (state.filters.week) next.set("week", "1");
    if (params().get("preview") === "empty") next.set("preview", "empty");
    const query = next.toString();
    const url = query ? `${window.location.pathname}?${query}` : window.location.pathname;
    window.history.replaceState({}, "", url);
  }

  function readUrl() {
    const q = params();
    const passport = (q.get("passport") || "").toUpperCase();
    const destination = (q.get("to") || "").toUpperCase();
    if (passport && state.countryByIso.has(passport)) {
      selectCountry(els.passport, els.passportSearch, els.passportList, passport);
    }
    if (destination && state.countryByIso.has(destination)) {
      selectCountry(els.destination, els.destinationSearch, els.destinationList, destination);
    }
    state.filters.search = q.get("q") || "";
    state.filters.destination = (q.get("dest") || "").toUpperCase();
    state.filters.passport = (q.get("pass") || "").toUpperCase();
    state.filters.type = q.get("type") || "";
    state.filters.from = q.get("from") || "";
    state.filters.to = q.get("until") || "";
    state.filters.week = q.get("week") === "1";
    els.search.value = state.filters.search;
    els.filterDestination.value = state.filters.destination;
    els.filterPassport.value = state.filters.passport;
    els.filterType.value = state.filters.type;
    els.filterFrom.value = state.filters.from;
    els.filterTo.value = state.filters.to;
    els.thisWeek.setAttribute("aria-pressed", state.filters.week ? "true" : "false");
  }

  function syncFiltersFromInputs() {
    state.filters.search = els.search.value.trim();
    state.filters.destination = els.filterDestination.value;
    state.filters.passport = els.filterPassport.value;
    state.filters.type = els.filterType.value;
    state.filters.from = els.filterFrom.value;
    state.filters.to = els.filterTo.value;
    state.filters.week = els.thisWeek.getAttribute("aria-pressed") === "true";
  }

  function resetFilters() {
    state.filters = { search: "", destination: "", passport: "", type: "", from: "", to: "", week: false };
    els.search.value = "";
    els.filterDestination.value = "";
    els.filterPassport.value = "";
    els.filterType.value = "";
    els.filterFrom.value = "";
    els.filterTo.value = "";
    els.thisWeek.setAttribute("aria-pressed", "false");
    renderChanges();
    writeUrl();
  }

  function renderChrome() {
    const last = formatDateTime(state.status.last_run);
    els.lastChecked.textContent = `Last checked ${last}`;
    els.footerChecked.textContent = `Last checked ${last}`;
    els.itemCount.textContent = `${state.changes.length} change${state.changes.length === 1 ? "" : "s"} · ${state.rules.length} corridor${state.rules.length === 1 ? "" : "s"}`;
    els.exampleBanner.hidden = !state.usingDemo;
    els.statChanges.textContent = String(state.changes.length);
    els.statRules.textContent = String(state.rules.length);
    els.statWeek.textContent = String(state.changes.filter(isThisWeek).length);
    els.statDestinations.textContent = String(state.countries.length);
    fillSelect(els.filterDestination, state.countries, "All destinations");
    fillSelect(els.filterPassport, state.countries, "All passports");
  }

  function setFilterSheet(open) {
    els.toolbar.classList.toggle("is-open", open);
    els.filtersToggle.setAttribute("aria-expanded", open ? "true" : "false");
    els.filterBackdrop.hidden = !open;
  }

  async function boot() {
    els.loadingState.hidden = false;
    els.errorState.hidden = true;
    els.changeList.hidden = true;
    els.emptyState.hidden = true;
    try {
      await loadData();
      renderChrome();
      readUrl();
      renderResult();
      renderWeek();
      renderChanges();
      writeUrl();
    } catch (error) {
      els.loadingState.hidden = true;
      els.errorState.hidden = false;
      els.errorMessage.textContent = error.message || "The visa data could not be loaded.";
      els.statusLine.textContent = "Could not load changes";
    }
  }

  bindCombo(els.passportSearch, els.passport, els.passportList);
  bindCombo(els.destinationSearch, els.destination, els.destinationList);

  els.pickerForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!els.passport.value) {
      const match = matchingCountries(els.passportSearch.value)[0];
      if (match) selectCountry(els.passport, els.passportSearch, els.passportList, match.iso2);
    }
    if (!els.destination.value) {
      const match = matchingCountries(els.destinationSearch.value)[0];
      if (match) selectCountry(els.destination, els.destinationSearch, els.destinationList, match.iso2);
    }
    renderResult();
    writeUrl();
    els.resultCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  ["input", "change"].forEach((eventName) => {
    els.search.addEventListener(eventName, () => {
      syncFiltersFromInputs();
      renderChanges();
      writeUrl();
    });
  });
  [els.filterDestination, els.filterPassport, els.filterType, els.filterFrom, els.filterTo].forEach((el) => {
    el.addEventListener("change", () => {
      syncFiltersFromInputs();
      renderChanges();
      writeUrl();
    });
  });
  els.thisWeek.addEventListener("click", () => {
    const pressed = els.thisWeek.getAttribute("aria-pressed") === "true";
    els.thisWeek.setAttribute("aria-pressed", pressed ? "false" : "true");
    syncFiltersFromInputs();
    renderChanges();
    writeUrl();
  });
  els.showWeek.addEventListener("click", () => {
    els.thisWeek.setAttribute("aria-pressed", "true");
    syncFiltersFromInputs();
    renderChanges();
    writeUrl();
    document.getElementById("changes").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  els.searchClear.addEventListener("click", () => {
    els.search.value = "";
    syncFiltersFromInputs();
    renderChanges();
    writeUrl();
    els.search.focus();
  });
  els.resetFilters.addEventListener("click", resetFilters);
  els.emptyReset.addEventListener("click", resetFilters);
  els.retryLoad.addEventListener("click", boot);
  els.filtersToggle.addEventListener("click", () => setFilterSheet(!els.toolbar.classList.contains("is-open")));
  els.filtersClose.addEventListener("click", () => setFilterSheet(false));
  els.filterBackdrop.addEventListener("click", () => setFilterSheet(false));
  els.projectsToggle.addEventListener("click", () => {
    const open = els.projectsMenu.hidden;
    els.projectsMenu.hidden = !open;
    els.projectsToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  window.addEventListener("scroll", () => {
    els.header.classList.toggle("is-scrolled", window.scrollY > 4);
  });

  boot();
})();
