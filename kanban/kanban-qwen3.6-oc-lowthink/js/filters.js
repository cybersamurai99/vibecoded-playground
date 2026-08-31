const Filters = (() => {
  const searchInput = document.getElementById("search-input");
  const filterLabel = document.getElementById("filter-label");
  const filterAssignee = document.getElementById("filter-assignee");

  let searchTerm = "";
  let labelFilter = "";
  let assigneeFilter = "";

  function init() {
    searchInput.addEventListener("input", onSearchChange);
    filterLabel.addEventListener("change", onLabelChange);
    filterAssignee.addEventListener("change", onAssigneeChange);
    populateFilters();
  }

  function populateFilters() {
    const labels = State.getAllLabels();
    filterLabel.innerHTML = '<option value="">All Labels</option>';
    labels.forEach(l => {
      const opt = document.createElement("option");
      opt.value = l.id;
      opt.textContent = l.name;
      filterLabel.appendChild(opt);
    });

    const assignees = State.getAllAssignees();
    filterAssignee.innerHTML = '<option value="">All Assignees</option>';
    assignees.forEach(a => {
      const opt = document.createElement("option");
      opt.value = a;
      opt.textContent = a;
      filterAssignee.appendChild(opt);
    });
  }

  function onSearchChange() {
    searchTerm = searchInput.value.trim().toLowerCase();
    Render.render();
  }

  function onLabelChange() {
    labelFilter = filterLabel.value;
    Render.render();
  }

  function onAssigneeChange() {
    assigneeFilter = filterAssignee.value;
    Render.render();
  }

  function matchesFilters(card) {
    if (!card) return false;

    if (searchTerm) {
      const titleMatch = card.title.toLowerCase().includes(searchTerm);
      const descMatch = card.description.toLowerCase().includes(searchTerm);
      if (!titleMatch && !descMatch) return false;
    }

    if (labelFilter) {
      if (!card.labels || !card.labels.includes(labelFilter)) return false;
    }

    if (assigneeFilter) {
      if (!card.assignee || card.assignee.trim().toLowerCase() !== assigneeFilter.trim().toLowerCase()) return false;
    }

    return true;
  }

  function hasActiveFilters() {
    return searchTerm || labelFilter || assigneeFilter;
  }

  return { init, matchesFilters, populateFilters, hasActiveFilters };
})();
