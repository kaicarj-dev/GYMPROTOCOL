const STORAGE_KEY = "rotinaDiariaChecklist:v4";
const CHECKLIST_TYPES = ["meals", "supplements", "water"];
const LIST_TYPES = ["meals", "supplements", "water"];
const TAB_TYPES = ["meals", "supplements", "water", "tracking"];

const emptyMessages = {
  meals: {
    title: "Sua rotina de refeições ainda está em branco.",
    text: "Adicione a primeira refeição e monte seu dia no seu ritmo.",
  },
  supplements: {
    title: "Nenhum suplemento cadastrado.",
    text: "Inclua o que você usa, o horário e qualquer observação importante.",
  },
  water: {
    title: "Nenhuma meta de água cadastrada.",
    text: "Crie metas por horário ou por volume para acompanhar melhor o dia.",
  },
  weights: {
    title: "Nenhum peso registrado.",
    text: "Registre o primeiro peso para começar a acompanhar sua evolução.",
  },
};

const fallbackStorage = new Map();

const defaultLists = {
  meals: [],
  supplements: [],
  water: [],
};

let state = loadState();
let toastTimer;

function readStorage(key) {
  try {
    if (typeof localStorage === "undefined") {
      return fallbackStorage.get(key) || null;
    }

    return localStorage.getItem(key);
  } catch {
    return fallbackStorage.get(key) || null;
  }
}

function writeStorage(key, value) {
  fallbackStorage.set(key, value);

  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(key, value);
    }
  } catch {
    // File URLs and strict browser settings can block localStorage. The app should still work.
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");

  if (!toast) {
    return;
  }

  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2200);
}

function createEmptyChecks() {
  return CHECKLIST_TYPES.reduce((checks, type) => {
    checks[type] = {};
    return checks;
  }, {});
}

function createInitialState() {
  return {
    lastCheckDate: getTodayKey(),
    activeTab: "meals",
    checks: createEmptyChecks(),
    lists: clone(defaultLists),
    weights: [],
  };
}

function loadState() {
  const base = createInitialState();
  const raw = readStorage(STORAGE_KEY);

  if (!raw) {
    return base;
  }

  try {
    const saved = JSON.parse(raw);

    return {
      ...base,
      ...saved,
      checks: {
        ...base.checks,
        ...(saved.checks || {}),
      },
      lists: {
        meals: saved.lists?.meals ?? base.lists.meals,
        supplements: saved.lists?.supplements ?? base.lists.supplements,
        water: saved.lists?.water ?? base.lists.water,
      },
      weights: Array.isArray(saved.weights) ? saved.weights : [],
    };
  } catch {
    return base;
  }
}

function saveState() {
  writeStorage(STORAGE_KEY, JSON.stringify(state));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function resetChecksIfNewDay() {
  const today = getTodayKey();

  if (state.lastCheckDate !== today) {
    state.lastCheckDate = today;
    state.checks = createEmptyChecks();
    saveState();
    return true;
  }

  return false;
}

function resetDailyChecklist() {
  if (!window.confirm("Resetar somente os checkboxes de hoje? Seus itens cadastrados serão mantidos.")) {
    return;
  }

  state.lastCheckDate = getTodayKey();
  state.checks = createEmptyChecks();
  saveState();
  LIST_TYPES.forEach(renderList);
  renderProgress();
  showToast("Checklist diário resetado.");
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeDetails(details) {
  if (Array.isArray(details)) {
    return details.map((line) => String(line).trim()).filter(Boolean);
  }

  return String(details || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function sortAllLists() {
  LIST_TYPES.forEach(sortList);
}

function sortList(type) {
  if (!Array.isArray(state.lists[type])) {
    return;
  }

  state.lists[type].sort(compareItemsChronologically);
}

function compareItemsChronologically(a, b) {
  const aTime = getMinutesFromTime(a.time);
  const bTime = getMinutesFromTime(b.time);
  const aHasTime = aTime !== null;
  const bHasTime = bTime !== null;

  if (aHasTime && bHasTime && aTime !== bTime) {
    return aTime - bTime;
  }

  if (aHasTime !== bHasTime) {
    return aHasTime ? -1 : 1;
  }

  const aLabel = `${a.time || ""} ${a.title || ""}`.trim();
  const bLabel = `${b.time || ""} ${b.title || ""}`.trim();
  return aLabel.localeCompare(bLabel, "pt-BR", { sensitivity: "base" });
}

function getMinutesFromTime(value) {
  const text = String(value || "").trim();
  const timeMatch = text.match(/(?:^|\D)([01]?\d|2[0-3])\s*(?::|h)\s*([0-5]\d)(?:\D|$)/i);

  if (timeMatch) {
    return Number(timeMatch[1]) * 60 + Number(timeMatch[2]);
  }

  const hourOnlyMatch = text.match(/^([01]?\d|2[0-3])$/);

  if (hourOnlyMatch) {
    return Number(hourOnlyMatch[1]) * 60;
  }

  return null;
}

function formatDate(dateKey) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatKg(value) {
  return `${Number(value).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} kg`;
}

function init() {
  sortAllLists();
  resetChecksIfNewDay();
  bindTabs();
  LIST_TYPES.forEach(bindEditor);
  bindDailyReset();
  bindWeightForm();
  renderAll();

  window.setInterval(() => {
    if (resetChecksIfNewDay()) {
      renderAll();
    }
  }, 60000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && resetChecksIfNewDay()) {
      renderAll();
    }
  });
}

function bindTabs() {
  const tabs = document.querySelector(".tabs");

  tabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");

    if (!button || !tabs.contains(button)) {
      return;
    }

    activateTab(button.dataset.tab);
  });

  tabs.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      return;
    }

    const buttons = [...tabs.querySelectorAll("[data-tab]")];
    const currentIndex = buttons.findIndex((button) => button === document.activeElement);

    if (currentIndex === -1) {
      return;
    }

    event.preventDefault();

    let nextIndex = currentIndex;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % buttons.length;
    }

    if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + buttons.length) % buttons.length;
    }

    if (event.key === "Home") {
      nextIndex = 0;
    }

    if (event.key === "End") {
      nextIndex = buttons.length - 1;
    }

    buttons[nextIndex].focus();
    activateTab(buttons[nextIndex].dataset.tab);
  });
}

function bindDailyReset() {
  const resetButton = document.getElementById("resetDailyChecklist");

  if (!resetButton) {
    return;
  }

  resetButton.addEventListener("click", resetDailyChecklist);
}

function activateTab(tabName) {
  const activeTab = TAB_TYPES.includes(tabName) ? tabName : "meals";

  document.querySelectorAll("[data-tab]").forEach((button) => {
    const isActive = button.dataset.tab === activeTab;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });

  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.panel !== activeTab;
  });

  state.activeTab = activeTab;
  saveState();
}

function bindEditor(type) {
  const addButton = document.querySelector(`[data-add-button="${type}"]`);
  const form = document.querySelector(`[data-editor="${type}"]`);
  const cancelButton = form.querySelector("[data-cancel-editor]");

  addButton.addEventListener("click", () => openEditor(type));
  cancelButton.addEventListener("click", () => closeEditor(form));

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveEditor(type, form);
  });
}

function openEditor(type, itemId = "") {
  const form = document.querySelector(`[data-editor="${type}"]`);
  const item = itemId ? state.lists[type].find((entry) => entry.id === itemId) : null;

  form.hidden = false;
  form.elements.id.value = item?.id || "";
  form.elements.time.value = item?.time || "";
  form.elements.title.value = item?.title || "";
  form.elements.details.value = item ? normalizeDetails(item.details).join("\n") : "";

  const title = form.querySelector("[data-editor-title]");
  title.textContent = item ? "Editar item" : "Adicionar item";

  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.elements.title.focus();
}

function closeEditor(form) {
  form.reset();
  form.hidden = true;
}

function saveEditor(type, form) {
  const id = form.elements.id.value;
  const item = {
    id: id || makeId(type),
    time: form.elements.time.value.trim(),
    title: form.elements.title.value.trim(),
    details: normalizeDetails(form.elements.details.value),
  };

  if (!item.title) {
    form.elements.title.focus();
    return;
  }

  if (id) {
    state.lists[type] = state.lists[type].map((entry) => (entry.id === id ? item : entry));
  } else {
    state.lists[type].push(item);
  }

  sortList(type);
  saveState();
  closeEditor(form);
  renderList(type);
  renderProgress();
  showToast(id ? "Item atualizado." : "Item adicionado.");
}

function deleteItem(type, itemId) {
  const item = state.lists[type].find((entry) => entry.id === itemId);
  const label = item?.title || "este item";

  if (!window.confirm(`Excluir "${label}"?`)) {
    return;
  }

  state.lists[type] = state.lists[type].filter((entry) => entry.id !== itemId);

  if (state.checks[type]) {
    delete state.checks[type][itemId];
  }

  saveState();
  renderList(type);
  renderProgress();
  showToast("Item excluído.");
}

function renderAll() {
  document.getElementById("todayLabel").textContent = formatDate(getTodayKey());
  LIST_TYPES.forEach(renderList);
  renderWeights();
  renderProgress();
  activateTab(state.activeTab || "meals");
}

function renderList(type) {
  const container = document.querySelector(`[data-list-container="${type}"]`);
  sortList(type);
  const items = state.lists[type] || [];

  container.replaceChildren();

  if (!items.length) {
    container.append(createEmptyState(type));
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("article");
    const isChecklist = CHECKLIST_TYPES.includes(type);
    const isDone = Boolean(state.checks[type]?.[item.id]);

    card.className = `item-card${isDone ? " is-done" : ""}`;

    if (isChecklist) {
      const checkbox = document.createElement("input");
      checkbox.className = "item-checkbox";
      checkbox.type = "checkbox";
      checkbox.checked = isDone;
      checkbox.setAttribute("aria-label", `${item.time ? `${item.time} - ` : ""}${item.title}`);
      checkbox.addEventListener("change", () => {
        state.checks[type][item.id] = checkbox.checked;
        saveState();
        card.classList.toggle("is-done", checkbox.checked);
        renderProgress();
      });
      card.append(checkbox);
    }

    card.append(createItemBody(item));
    card.append(createItemActions(type, item.id));
    container.append(card);
  });
}

function createItemBody(item) {
  const body = document.createElement("div");
  body.className = "item-body";

  const heading = document.createElement("div");
  heading.className = "item-heading";

  if (item.time) {
    const time = document.createElement("span");
    time.className = "item-time";
    time.textContent = item.time;
    heading.append(time);
  }

  const title = document.createElement("span");
  title.className = "item-title";
  title.textContent = item.title;
  heading.append(title);
  body.append(heading);

  const details = normalizeDetails(item.details);

  if (details.length) {
    const list = document.createElement("ul");
    list.className = "details-list";

    details.forEach((line) => {
      const detail = document.createElement("li");
      detail.textContent = line;
      list.append(detail);
    });

    body.append(list);
  }

  return body;
}

function createEmptyState(type) {
  const message = emptyMessages[type] || {
    title: "Nada cadastrado ainda.",
    text: "Adicione o primeiro item para começar.",
  };
  const empty = document.createElement("div");
  const title = document.createElement("strong");
  const text = document.createElement("p");

  empty.className = "empty-state";
  title.textContent = message.title;
  text.textContent = message.text;
  empty.append(title, text);

  if (LIST_TYPES.includes(type)) {
    const button = document.createElement("button");
    button.className = "secondary-button";
    button.type = "button";
    button.textContent = "Adicionar primeiro item";
    button.addEventListener("click", () => openEditor(type));
    empty.append(button);
  }

  return empty;
}

function createItemActions(type, itemId) {
  const actions = document.createElement("div");
  actions.className = "item-actions";

  const editButton = document.createElement("button");
  editButton.className = "text-button";
  editButton.type = "button";
  editButton.textContent = "Editar";
  editButton.addEventListener("click", () => openEditor(type, itemId));

  const deleteButton = document.createElement("button");
  deleteButton.className = "danger-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Excluir";
  deleteButton.addEventListener("click", () => deleteItem(type, itemId));

  actions.append(editButton, deleteButton);
  return actions;
}

function renderProgress() {
  const total = CHECKLIST_TYPES.reduce((sum, type) => sum + state.lists[type].length, 0);
  const done = CHECKLIST_TYPES.reduce((sum, type) => {
    return sum + state.lists[type].filter((item) => state.checks[type]?.[item.id]).length;
  }, 0);

  const percent = total ? Math.round((done / total) * 100) : 0;
  document.getElementById("progressText").textContent = `${done} de ${total} concluído`;
  document.getElementById("dayProgress").value = percent;
  document.getElementById("progressPercent").textContent = `${percent}%`;
  document.getElementById("doneCount").textContent = done;
  document.getElementById("routineCount").textContent = total;
  document.getElementById("completionLabel").textContent = `${percent}%`;
}

function bindWeightForm() {
  const form = document.getElementById("weightForm");
  const cancelButton = document.getElementById("cancelWeightEdit");

  form.elements.date.value = getTodayKey();

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveWeight(form);
  });

  cancelButton.addEventListener("click", () => {
    form.reset();
    form.elements.id.value = "";
    form.elements.date.value = getTodayKey();
    document.getElementById("weightSubmit").textContent = "Salvar peso";
    cancelButton.hidden = true;
  });
}

function saveWeight(form) {
  const id = form.elements.id.value;
  const date = form.elements.date.value;
  const weight = Number.parseFloat(form.elements.weight.value.replace(",", "."));

  if (!date || Number.isNaN(weight)) {
    return;
  }

  if (id) {
    const duplicate = state.weights.find((entry) => entry.date === date && entry.id !== id);

    if (duplicate && !window.confirm("Já existe um peso nessa data. Substituir o registro antigo?")) {
      return;
    }

    state.weights = state.weights
      .filter((entry) => entry.id !== duplicate?.id)
      .map((entry) => (entry.id === id ? { ...entry, date, weight } : entry));
  } else {
    const existing = state.weights.find((entry) => entry.date === date);

    if (existing) {
      existing.weight = weight;
    } else {
      state.weights.push({ id: makeId("weight"), date, weight });
    }
  }

  sortWeights();
  saveState();
  renderWeights();

  form.reset();
  form.elements.id.value = "";
  form.elements.date.value = getTodayKey();
  document.getElementById("weightSubmit").textContent = "Salvar peso";
  document.getElementById("cancelWeightEdit").hidden = true;
  showToast(id ? "Peso atualizado." : "Peso salvo.");
}

function sortWeights() {
  state.weights.sort((a, b) => a.date.localeCompare(b.date));
}

function renderWeights() {
  sortWeights();
  renderWeightInsight();

  const container = document.getElementById("weightList");
  container.replaceChildren();

  if (!state.weights.length) {
    container.append(createEmptyState("weights"));
    return;
  }

  const deltas = getWeightDeltas();

  state.weights.forEach((record) => {
    const card = document.createElement("article");
    card.className = "weight-card";

    const main = document.createElement("div");
    main.className = "weight-main";

    const date = document.createElement("span");
    date.className = "weight-date";
    date.textContent = formatDate(record.date);

    const value = document.createElement("span");
    value.className = "weight-value";
    value.textContent = formatKg(record.weight);

    const delta = document.createElement("span");
    delta.className = "weight-delta";
    delta.textContent = deltas[record.id] || "Primeiro registro";

    main.append(date, value, delta);
    card.append(main, createWeightActions(record.id));
    container.append(card);
  });
}

function getWeightDeltas() {
  const deltas = {};

  state.weights.forEach((record, index) => {
    const previous = state.weights[index - 1];

    if (!previous) {
      return;
    }

    const change = record.weight - previous.weight;
    const sign = change > 0 ? "+" : "";
    deltas[record.id] = `${sign}${change.toFixed(1).replace(".", ",")} kg desde o registro anterior`;
  });

  return deltas;
}

function createWeightActions(recordId) {
  const actions = document.createElement("div");
  actions.className = "weight-actions";

  const editButton = document.createElement("button");
  editButton.className = "text-button";
  editButton.type = "button";
  editButton.textContent = "Editar";
  editButton.addEventListener("click", () => editWeight(recordId));

  const deleteButton = document.createElement("button");
  deleteButton.className = "danger-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Excluir";
  deleteButton.addEventListener("click", () => deleteWeight(recordId));

  actions.append(editButton, deleteButton);
  return actions;
}

function editWeight(recordId) {
  const record = state.weights.find((entry) => entry.id === recordId);

  if (!record) {
    return;
  }

  const form = document.getElementById("weightForm");
  form.elements.id.value = record.id;
  form.elements.date.value = record.date;
  form.elements.weight.value = record.weight;
  document.getElementById("weightSubmit").textContent = "Atualizar peso";
  document.getElementById("cancelWeightEdit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  form.elements.weight.focus();
}

function deleteWeight(recordId) {
  const record = state.weights.find((entry) => entry.id === recordId);

  if (!record || !window.confirm(`Excluir peso de ${formatDate(record.date)}?`)) {
    return;
  }

  state.weights = state.weights.filter((entry) => entry.id !== recordId);
  saveState();
  renderWeights();
  showToast("Peso excluído.");
}

function renderWeightInsight() {
  const insight = document.getElementById("weightInsight");
  insight.className = "insight";

  if (state.weights.length < 2) {
    insight.textContent = "Registre pesos por pelo menos uma semana para estimar o ajuste.";
    return;
  }

  const latest = state.weights[state.weights.length - 1];
  const baseline = findRecordOnOrBefore(addDays(latest.date, -7));

  if (!baseline) {
    insight.textContent = "Ainda falta um registro com 7 dias ou mais de distância para estimar a semana.";
    return;
  }

  const weeklyGain = latest.weight - baseline.weight;
  const previousBaseline = findRecordOnOrBefore(addDays(baseline.date, -7));
  const previousWeeklyGain = previousBaseline ? baseline.weight - previousBaseline.weight : null;
  const weeklyText = `${weeklyGain >= 0 ? "+" : ""}${weeklyGain.toFixed(1).replace(".", ",")} kg`;

  if (weeklyGain < 0.3) {
    insight.classList.add("warning");
    insight.textContent = `Variação semanal estimada: ${weeklyText}. Adicione +100g de arroz no almoço ou janta, ou +50g de hipercalórico no pós-treino.`;
    return;
  }

  if (weeklyGain >= 0.3 && weeklyGain <= 0.5) {
    insight.classList.add("good");
    insight.textContent = `Variação semanal estimada: ${weeklyText}. Mantenha tudo igual.`;
    return;
  }

  if (weeklyGain > 0.7 && previousWeeklyGain !== null && previousWeeklyGain > 0.7) {
    insight.classList.add("danger");
    insight.textContent = `Variação semanal estimada: ${weeklyText}, com duas semanas seguidas acima de 700g. Reduza -100g de arroz da janta ou -50g de hipercalórico.`;
    return;
  }

  if (weeklyGain > 0.7) {
    insight.classList.add("warning");
    insight.textContent = `Variação semanal estimada: ${weeklyText}. Se repetir acima de 700g na próxima semana, aplique a redução.`;
    return;
  }

  insight.textContent = `Variação semanal estimada: ${weeklyText}. Zona intermediária; acompanhe a próxima semana antes de mexer.`;
}

function findRecordOnOrBefore(dateKey) {
  return [...state.weights].reverse().find((record) => record.date <= dateKey);
}

function addDays(dateKey, days) {
  const date = new Date(`${dateKey}T00:00:00`);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

init();
