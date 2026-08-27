export function createFilters() {
  return { query: "", labelIds: [], assignees: [] };
}

export function hasActiveFilters(filters) {
  return Boolean(filters.query.trim()) || filters.labelIds.length > 0 || filters.assignees.length > 0;
}

export function cardMatchesFilters(card, filters) {
  const query = filters.query.trim().toLowerCase();
  if (query) {
    const haystack = `${card.title || ""} ${card.description || ""}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (filters.labelIds.length > 0 && !filters.labelIds.some((id) => card.labelIds.includes(id))) {
    return false;
  }
  if (filters.assignees.length > 0) {
    const name = (card.assignee || "").trim().toLowerCase();
    if (!name || !filters.assignees.some((a) => a.toLowerCase() === name)) return false;
  }
  return true;
}
