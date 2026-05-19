"use strict";

/* =========================================================================
 * Camada de estado
 * ========================================================================= */

const STORAGE_KEY = "kanban-state";

/** Estado em memória. Sempre acessado via getState(). */
let state = null;

/** Gera um ID único o suficiente para uso local. */
function uid(prefix) {
  if (window.crypto && crypto.randomUUID) {
    return prefix + "-" + crypto.randomUUID();
  }
  return prefix + "-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

/** Board padrão usado quando não há nada salvo. */
function defaultState() {
  return {
    columns: [
      { id: uid("col"), title: "A Fazer", cardIds: [] },
      { id: uid("col"), title: "Em Progresso", cardIds: [] },
      { id: uid("col"), title: "Concluído", cardIds: [] },
    ],
    cards: {},
  };
}

/** Lê o estado do localStorage; cai no padrão se ausente ou corrompido. */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      state = defaultState();
      saveState();
      return;
    }
    const parsed = JSON.parse(raw);
    // Validação mínima da forma esperada.
    if (!parsed || !Array.isArray(parsed.columns) || typeof parsed.cards !== "object") {
      throw new Error("Estado inválido");
    }
    state = parsed;
  } catch (err) {
    console.warn("Estado salvo inválido, reiniciando board:", err);
    state = defaultState();
    saveState();
  }
}

/** Persiste o estado inteiro. Chamada após toda mutação. */
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getState() {
  return state;
}

/* ---- Mutadores ---- */

function addColumn(title) {
  const clean = title.trim();
  if (!clean) return;
  state.columns.push({ id: uid("col"), title: clean, cardIds: [] });
  saveState();
}

function removeColumn(columnId) {
  const idx = state.columns.findIndex((c) => c.id === columnId);
  if (idx === -1) return;
  // Remove os cards contidos antes de descartar a coluna.
  for (const cardId of state.columns[idx].cardIds) {
    delete state.cards[cardId];
  }
  state.columns.splice(idx, 1);
  saveState();
}

function renameColumn(columnId, title) {
  const clean = title.trim();
  if (!clean) return;
  const col = state.columns.find((c) => c.id === columnId);
  if (col) {
    col.title = clean;
    saveState();
  }
}

/** Reordena uma coluna para a posição targetIndex. */
function moveColumn(columnId, targetIndex) {
  const from = state.columns.findIndex((c) => c.id === columnId);
  if (from === -1) return;
  const [col] = state.columns.splice(from, 1);
  // targetIndex já foi calculado contra a lista SEM a coluna arrastada
  // (computeColumnDropIndex usa :not(.column-dragging)), então após o
  // splice acima o índice já está alinhado — sem ajuste extra.
  targetIndex = Math.max(0, Math.min(targetIndex, state.columns.length));
  state.columns.splice(targetIndex, 0, col);
  saveState();
}

function addCard(columnId, title) {
  const clean = title.trim();
  if (!clean) return;
  const col = state.columns.find((c) => c.id === columnId);
  if (!col) return;
  const id = uid("card");
  state.cards[id] = { id, title: clean };
  col.cardIds.push(id);
  saveState();
}

function editCard(cardId, title) {
  const clean = title.trim();
  const card = state.cards[cardId];
  if (!card) return;
  if (!clean) {
    // Comportamento escolhido: salvar vazio remove o card.
    removeCard(cardId);
    return;
  }
  card.title = clean;
  saveState();
}

function removeCard(cardId) {
  for (const col of state.columns) {
    const i = col.cardIds.indexOf(cardId);
    if (i !== -1) col.cardIds.splice(i, 1);
  }
  delete state.cards[cardId];
  saveState();
}

/** Move um card para targetColumnId na posição targetIndex. */
function moveCard(cardId, targetColumnId, targetIndex) {
  const fromCol = state.columns.find((c) => c.cardIds.includes(cardId));
  const toCol = state.columns.find((c) => c.id === targetColumnId);
  if (!fromCol || !toCol) return;

  const fromIndex = fromCol.cardIds.indexOf(cardId);
  fromCol.cardIds.splice(fromIndex, 1);

  // targetIndex já foi calculado contra a lista SEM o card arrastado
  // (computeCardDropIndex usa :not(.card-dragging)), então após o splice
  // acima o índice já está alinhado — sem ajuste extra.
  targetIndex = Math.max(0, Math.min(targetIndex, toCol.cardIds.length));
  toCol.cardIds.splice(targetIndex, 0, cardId);
  saveState();
}

/* =========================================================================
 * Camada de renderização
 * ========================================================================= */

const boardEl = document.getElementById("board");

/** Reconstrói todo o DOM do board a partir do estado. */
function render() {
  boardEl.innerHTML = "";
  for (const column of state.columns) {
    boardEl.appendChild(renderColumn(column));
  }
  boardEl.appendChild(renderAddColumn());
}

function renderColumn(column) {
  const colEl = document.createElement("section");
  colEl.className = "column";
  colEl.dataset.columnId = column.id;
  colEl.draggable = true;

  /* ---- Cabeçalho ---- */
  const header = document.createElement("div");
  header.className = "column-header";

  const titleEl = document.createElement("div");
  titleEl.className = "column-title";
  titleEl.textContent = column.title;
  titleEl.title = "Clique para renomear";
  titleEl.addEventListener("click", () => startColumnRename(column, titleEl, header));

  const count = document.createElement("span");
  count.className = "column-count";
  count.textContent = column.cardIds.length;

  const removeBtn = document.createElement("button");
  removeBtn.className = "btn-remove";
  removeBtn.textContent = "×";
  removeBtn.title = "Remover coluna";
  removeBtn.addEventListener("click", () => {
    if (column.cardIds.length > 0) {
      const ok = confirm(
        `Remover a coluna "${column.title}" e seus ${column.cardIds.length} card(s)?`
      );
      if (!ok) return;
    }
    removeColumn(column.id);
    render();
  });

  header.append(titleEl, count, removeBtn);

  /* ---- Lista de cards ---- */
  const list = document.createElement("div");
  list.className = "card-list";
  list.dataset.columnId = column.id;
  for (const cardId of column.cardIds) {
    const card = state.cards[cardId];
    if (card) list.appendChild(renderCard(card));
  }

  /* ---- Rodapé (adicionar card) ---- */
  const footer = document.createElement("div");
  footer.className = "column-footer";
  footer.appendChild(renderAddCard(column));

  colEl.append(header, list, footer);

  // Drag-and-drop da coluna (a partir do cabeçalho) e de cards para dentro.
  attachColumnDnd(colEl, column);
  attachCardDropZone(list, column);

  return colEl;
}

function renderCard(card) {
  const cardEl = document.createElement("div");
  cardEl.className = "card";
  cardEl.dataset.cardId = card.id;
  cardEl.draggable = true;

  const text = document.createElement("div");
  text.className = "card-text";
  text.textContent = card.title;
  text.addEventListener("click", () => startCardEdit(card, cardEl));

  const removeBtn = document.createElement("button");
  removeBtn.className = "btn-remove";
  removeBtn.textContent = "×";
  removeBtn.title = "Remover card";
  removeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (confirm("Remover este card?")) {
      removeCard(card.id);
      render();
    }
  });

  cardEl.append(text, removeBtn);
  attachCardDnd(cardEl, card);
  return cardEl;
}

/** Botão / formulário inline para adicionar card no rodapé da coluna. */
function renderAddCard(column) {
  const wrapper = document.createElement("div");

  const btn = document.createElement("button");
  btn.className = "btn-add-card";
  btn.textContent = "+ Adicionar card";

  btn.addEventListener("click", () => {
    wrapper.innerHTML = "";

    const input = document.createElement("textarea");
    input.className = "card-add-input";
    input.rows = 2;
    input.placeholder = "Título do card";

    const actions = document.createElement("div");
    actions.className = "add-actions";

    const confirmBtn = document.createElement("button");
    confirmBtn.className = "btn-primary";
    confirmBtn.textContent = "Adicionar";

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn-ghost";
    cancelBtn.textContent = "×";
    cancelBtn.title = "Cancelar";

    actions.append(confirmBtn, cancelBtn);
    wrapper.append(input, actions);
    input.focus();

    const commit = () => {
      addCard(column.id, input.value);
      render();
    };
    const cancel = () => {
      wrapper.innerHTML = "";
      wrapper.appendChild(btn);
    };

    confirmBtn.addEventListener("click", commit);
    cancelBtn.addEventListener("click", cancel);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        commit();
      } else if (e.key === "Escape") {
        cancel();
      }
    });
  });

  wrapper.appendChild(btn);
  return wrapper;
}

/** Coluna fantasma final para criar novas colunas. */
function renderAddColumn() {
  const wrapper = document.createElement("div");
  wrapper.className = "add-column";

  const btn = document.createElement("button");
  btn.className = "btn-add-column";
  btn.textContent = "+ Nova coluna";

  btn.addEventListener("click", () => {
    wrapper.innerHTML = "";
    wrapper.classList.remove("add-column");

    const form = document.createElement("div");
    form.className = "add-column-form";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "column-title-add-input";
    input.placeholder = "Título da coluna";

    const actions = document.createElement("div");
    actions.className = "add-actions";

    const confirmBtn = document.createElement("button");
    confirmBtn.className = "btn-primary";
    confirmBtn.textContent = "Adicionar";

    const cancelBtn = document.createElement("button");
    cancelBtn.className = "btn-ghost";
    cancelBtn.textContent = "×";
    cancelBtn.title = "Cancelar";

    actions.append(confirmBtn, cancelBtn);
    form.append(input, actions);
    wrapper.appendChild(form);
    input.focus();

    const commit = () => {
      addColumn(input.value);
      render();
    };

    confirmBtn.addEventListener("click", commit);
    cancelBtn.addEventListener("click", render);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commit();
      } else if (e.key === "Escape") {
        render();
      }
    });
  });

  wrapper.appendChild(btn);
  return wrapper;
}

/* =========================================================================
 * Edição inline
 * ========================================================================= */

function startColumnRename(column, titleEl, header) {
  const input = document.createElement("input");
  input.type = "text";
  input.className = "column-title-input";
  input.value = column.title;

  header.replaceChild(input, titleEl);
  input.focus();
  input.select();

  let done = false;
  const commit = () => {
    if (done) return;
    done = true;
    renameColumn(column.id, input.value);
    render();
  };
  const cancel = () => {
    if (done) return;
    done = true;
    render();
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      cancel();
    }
  });
  input.addEventListener("blur", commit);
}

function startCardEdit(card, cardEl) {
  const input = document.createElement("textarea");
  input.className = "card-edit-input";
  input.value = card.title;
  input.rows = Math.max(2, card.title.split("\n").length);

  cardEl.innerHTML = "";
  cardEl.draggable = false;
  cardEl.appendChild(input);
  input.focus();
  input.select();

  let done = false;
  const commit = () => {
    if (done) return;
    done = true;
    editCard(card.id, input.value);
    render();
  };
  const cancel = () => {
    if (done) return;
    done = true;
    render();
  };

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      commit();
    } else if (e.key === "Escape") {
      cancel();
    }
  });
  input.addEventListener("blur", commit);
}

/* =========================================================================
 * Camada de eventos — Drag and Drop
 * ========================================================================= */

// Guarda o que está sendo arrastado no momento (card ou coluna).
let dragData = null;

/* ---- Cards ---- */

function attachCardDnd(cardEl, card) {
  cardEl.addEventListener("dragstart", (e) => {
    dragData = { type: "card", id: card.id };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", card.id);
    // Atraso evita que o estilo seja aplicado ao "fantasma" do arrasto.
    setTimeout(() => cardEl.classList.add("card-dragging"), 0);
  });

  cardEl.addEventListener("dragend", () => {
    cardEl.classList.remove("card-dragging");
    dragData = null;
    clearDragOver();
  });
}

/** Torna a lista de uma coluna uma zona de drop para cards. */
function attachCardDropZone(listEl, column) {
  listEl.addEventListener("dragover", (e) => {
    if (!dragData || dragData.type !== "card") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    listEl.closest(".column").classList.add("drag-over");
  });

  listEl.addEventListener("dragleave", (e) => {
    // Só limpa se o cursor realmente saiu da lista (não de um filho).
    if (!listEl.contains(e.relatedTarget)) {
      listEl.closest(".column").classList.remove("drag-over");
    }
  });

  listEl.addEventListener("drop", (e) => {
    if (!dragData || dragData.type !== "card") return;
    e.preventDefault();
    const targetIndex = computeCardDropIndex(listEl, e.clientY);
    moveCard(dragData.id, column.id, targetIndex);
    render();
  });
}

/**
 * Calcula em que posição o card deve ser inserido com base na posição
 * vertical do cursor relativa ao centro de cada card não-arrastado.
 */
function computeCardDropIndex(listEl, clientY) {
  const cards = [...listEl.querySelectorAll(".card:not(.card-dragging)")];
  for (let i = 0; i < cards.length; i++) {
    const rect = cards[i].getBoundingClientRect();
    const middle = rect.top + rect.height / 2;
    if (clientY < middle) return i;
  }
  return cards.length;
}

/* ---- Colunas ---- */

function attachColumnDnd(colEl, column) {
  colEl.addEventListener("dragstart", (e) => {
    // Só inicia arrasto de coluna se começou pelo cabeçalho, não por um card.
    if (e.target.closest(".card") || e.target.closest(".card-list")) return;
    dragData = { type: "column", id: column.id };
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", column.id);
    setTimeout(() => colEl.classList.add("column-dragging"), 0);
  });

  colEl.addEventListener("dragend", () => {
    colEl.classList.remove("column-dragging");
    dragData = null;
    clearDragOver();
  });

  colEl.addEventListener("dragover", (e) => {
    if (!dragData || dragData.type !== "column") return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  });

  colEl.addEventListener("drop", (e) => {
    if (!dragData || dragData.type !== "column") return;
    e.preventDefault();
    const targetIndex = computeColumnDropIndex(e.clientX);
    moveColumn(dragData.id, targetIndex);
    render();
  });
}

/**
 * Calcula a posição de destino de uma coluna com base na posição
 * horizontal do cursor relativa ao centro de cada coluna não-arrastada.
 */
function computeColumnDropIndex(clientX) {
  const cols = [...boardEl.querySelectorAll(".column:not(.column-dragging)")];
  for (let i = 0; i < cols.length; i++) {
    const rect = cols[i].getBoundingClientRect();
    const middle = rect.left + rect.width / 2;
    if (clientX < middle) return i;
  }
  return cols.length;
}

function clearDragOver() {
  document
    .querySelectorAll(".drag-over")
    .forEach((el) => el.classList.remove("drag-over"));
}

/* =========================================================================
 * Inicialização
 * ========================================================================= */

loadState();
render();
