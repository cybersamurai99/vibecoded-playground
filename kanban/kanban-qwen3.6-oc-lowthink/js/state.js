const State = (() => {
  let board = null;
  let archive = [];

  function load() {
    const saved = localStorage.getItem(STORAGE_KEYS.BOARD);
    if (saved) {
      try {
        board = JSON.parse(saved);
        if (!board.columns || !Array.isArray(board.columns)) {
          board = getDefaultBoard();
        }
      } catch {
        board = getDefaultBoard();
      }
    } else {
      board = getDefaultBoard();
    }

    const savedArchive = localStorage.getItem(STORAGE_KEYS.ARCHIVE);
    if (savedArchive) {
      try {
        archive = JSON.parse(savedArchive);
      } catch {
        archive = [];
      }
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEYS.BOARD, JSON.stringify(board));
  }

  function saveArchive() {
    localStorage.setItem(STORAGE_KEYS.ARCHIVE, JSON.stringify(archive));
  }

  function getDefaultBoard() {
    return {
      columns: DEFAULT_COLUMNS.map(col => ({ ...col, cardIds: [] }))
    };
  }

  function getBoard() {
    return board;
  }

  function getCards() {
    const cards = {};
    board.columns.forEach(col => {
      col.cardIds.forEach(id => {
        if (board.cards && board.cards[id]) {
          cards[id] = board.cards[id];
        }
      });
    });
    return cards;
  }

  function getCard(id) {
    return board.cards ? board.cards[id] : null;
  }

  function getColumn(id) {
    return board.columns.find(c => c.id === id);
  }

  function getArchive() {
    return archive;
  }

  function addCard(columnId, cardData) {
    if (!board.cards) board.cards = {};
    const id = "card-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
    board.cards[id] = {
      id,
      title: cardData.title,
      description: cardData.description || "",
      labels: cardData.labels || [],
      assignee: cardData.assignee || "",
      createdAt: Date.now()
    };

    const column = getColumn(columnId);
    if (column) {
      column.cardIds.push(id);
    }

    save();
    return id;
  }

  function updateCard(id, updates) {
    if (board.cards && board.cards[id]) {
      Object.assign(board.cards[id], updates);
      save();
    }
  }

  function deleteCard(id) {
    if (!board.cards || !board.cards[id]) return;
    board.columns.forEach(col => {
      col.cardIds = col.cardIds.filter(cid => cid !== id);
    });
    delete board.cards[id];
    save();
  }

  function moveCard(cardId, targetColumnId, targetIndex) {
    board.columns.forEach(col => {
      col.cardIds = col.cardIds.filter(id => id !== cardId);
    });

    const targetCol = getColumn(targetColumnId);
    if (targetCol) {
      if (targetIndex >= 0 && targetIndex < targetCol.cardIds.length) {
        targetCol.cardIds.splice(targetIndex, 0, cardId);
      } else {
        targetCol.cardIds.push(cardId);
      }
    }

    save();
  }

  function addColumn(title) {
    const id = "col-" + Date.now() + "-" + Math.random().toString(36).substr(2, 5);
    board.columns.push({ id, title, cardIds: [] });
    save();
    return id;
  }

  function updateColumn(id, updates) {
    const col = getColumn(id);
    if (col) {
      Object.assign(col, updates);
      save();
    }
  }

  function deleteColumn(id) {
    const col = getColumn(id);
    if (!col) return;

    if (col.cardIds.length > 0) {
      col.cardIds.forEach(cardId => {
        if (board.cards && board.cards[cardId]) {
          archive.push({
            type: "card",
            data: board.cards[cardId],
            originalColumnId: id,
            archivedAt: Date.now()
          });
        }
      });
      saveArchive();
    }

    board.columns = board.columns.filter(c => c.id !== id);
    save();
  }

  function reorderColumns(newOrder) {
    const colMap = {};
    board.columns.forEach(c => { colMap[c.id] = c; });
    board.columns = newOrder.map(id => colMap[id]).filter(Boolean);
    save();
  }

  function archiveCard(id) {
    if (!board.cards || !board.cards[id]) return;
    const card = board.cards[id];
    const col = board.columns.find(c => c.cardIds.includes(id));

    archive.push({
      type: "card",
      data: card,
      originalColumnId: col ? col.id : null,
      archivedAt: Date.now()
    });

    board.columns.forEach(col => {
      col.cardIds = col.cardIds.filter(cid => cid !== id);
    });
    delete board.cards[id];
    save();
    saveArchive();
  }

  function restoreArchiveItem(index) {
    const item = archive[index];
    if (!item) return;

    if (item.type === "card") {
      if (!board.cards) board.cards = {};
      board.cards[item.data.id] = item.data;

      let targetCol = null;
      if (item.originalColumnId) {
        targetCol = getColumn(item.originalColumnId);
      }

      if (!targetCol && board.columns.length > 0) {
        targetCol = board.columns[0];
      }

      if (targetCol) {
        targetCol.cardIds.push(item.data.id);
      }
      save();
    }

    archive.splice(index, 1);
    saveArchive();
  }

  function permanentDeleteArchiveItem(index) {
    archive.splice(index, 1);
    saveArchive();
  }

  function getAllLabels() {
    const used = new Set();
    if (board.cards) {
      Object.values(board.cards).forEach(card => {
        if (card.labels) {
          card.labels.forEach(l => used.add(l));
        }
      });
    }
    return LABELS.filter(l => used.has(l.id));
  }

  function getAllAssignees() {
    const assignees = new Set();
    if (board.cards) {
      Object.values(board.cards).forEach(card => {
        if (card.assignee && card.assignee.trim()) {
          assignees.add(card.assignee.trim());
        }
      });
    }
    return Array.from(assignees).sort();
  }

  load();

  return {
    getBoard,
    getCards,
    getCard,
    getColumn,
    getArchive,
    addCard,
    updateCard,
    deleteCard,
    moveCard,
    addColumn,
    updateColumn,
    deleteColumn,
    reorderColumns,
    archiveCard,
    restoreArchiveItem,
    permanentDeleteArchiveItem,
    getAllLabels,
    getAllAssignees
  };
})();
