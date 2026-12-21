/**
 * Filter state and matching logic.
 *
 * Search (title + description), label and assignee filters combine with AND:
 * a card is visible only when it matches every active filter.
 */

const filterState = {
  search: '',
  labelId: '',
  assignee: '',
};

export function getFilters() {
  return { ...filterState };
}

export function setFilter(key, value) {
  if (!(key in filterState)) return;
  filterState[key] = value;
}

export function clearFilters() {
  filterState.search = '';
  filterState.labelId = '';
  filterState.assignee = '';
}

export function isFilterActive() {
  return Boolean(filterState.search || filterState.labelId || filterState.assignee);
}

/** Does a card match all active filters? */
export function matchesCard(card) {
  const { search, labelId, assignee } = filterState;

  if (search) {
    const needle = search.trim().toLowerCase();
    if (needle) {
      const haystack = `${card.title} ${card.description}`.toLowerCase();
      if (!haystack.includes(needle)) return false;
    }
  }

  if (labelId && !card.labels.includes(labelId)) return false;

  if (assignee) {
    const cardAssignee = (card.assignee ?? '').trim().toLowerCase();
    if (cardAssignee !== assignee.trim().toLowerCase()) return false;
  }

  return true;
}

/** Distinct, non-empty assignee names across all board cards (sorted). */
export function getDistinctAssignees(columns) {
  const names = new Set();
  for (const column of columns) {
    for (const card of column.cards) {
      const name = (card.assignee ?? '').trim();
      if (name) names.add(name);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}
