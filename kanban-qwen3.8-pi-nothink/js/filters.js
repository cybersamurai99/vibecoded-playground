/**
 * Search + label + assignee filtering.
 * Filters combine with AND semantics: a card must match the search text
 * AND the selected label AND the selected assignee to be visible.
 */

export function makeFilter({ search = '', labelId = '', assignee = '' }) {
  const q = search.trim().toLowerCase();

  return function cardMatches(card) {
    if (q) {
      const haystack = `${card.title}\n${card.description}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    if (labelId && !card.labelIds.includes(labelId)) return false;
    if (assignee && card.assignee !== assignee) return false;
    return true;
  };
}

export function hasActiveFilters({ search, labelId, assignee }) {
  return Boolean(search.trim() || labelId || assignee);
}
