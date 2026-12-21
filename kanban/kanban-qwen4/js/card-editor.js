/**
 * Card editor modal: create or edit a single card.
 *
 * Fields: title (required), plain-text description, colour-coded labels
 * (toggle existing ones, create new ones inline), assignee and - when
 * editing an existing card - a target column selector.
 */

import { el } from './util.js';
import { openModal, confirmDialog } from './modal.js';
import { showToast } from './toast.js';
import * as store from './store.js';

const LABEL_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#22c55e',
  '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899',
];

/**
 * @param {object} options
 * @param {object|null} options.card      card to edit, or null to create
 * @param {string} options.columnId      column the card belongs to (create target)
 * @param {Function} options.onSaved     called after a successful save
 * @param {Function} [options.onDeleted] called after a successful delete
 */
export function openCardEditor({ card = null, columnId, onSaved, onDeleted }) {
  const isEditing = Boolean(card);
  const state = store.getState();

  // Working copies so cancelling discards changes.
  let selectedLabels = new Set(card?.labels ?? []);
  let newLabelName = '';
  let newLabelColor = LABEL_COLORS[5];

  const titleInput = el('input', {
    type: 'text',
    class: 'input',
    id: 'card-title-input',
    value: card?.title ?? '',
    placeholder: 'Card title (required)',
    maxlength: 200,
  });

  const descriptionInput = el('textarea', {
    class: 'input input--textarea',
    rows: 4,
    placeholder: 'Description (optional)',
  });
  descriptionInput.value = card?.description ?? '';

  const assigneeInput = el('input', {
    type: 'text',
    class: 'input',
    value: card?.assignee ?? '',
    placeholder: 'e.g. Alice',
    maxlength: 80,
  });

  // --- Label picker -------------------------------------------------------
  const labelList = el('div', { class: 'label-picker__list', role: 'group', 'aria-label': 'Labels' });

  function renderLabelList() {
    labelList.replaceChildren();

    if (state.labels.length === 0) {
      labelList.append(
        el('p', { class: 'muted small' }, 'No labels yet - create one below.')
      );
      return;
    }

    for (const label of state.labels) {
      const active = selectedLabels.has(label.id);
      const chip = el(
        'button',
        {
          type: 'button',
          class: `label-chip label-chip--toggle${active ? ' label-chip--active' : ''}`,
          'aria-pressed': String(active),
          title: active ? 'Remove label' : 'Add label',
          onclick: () => {
            if (selectedLabels.has(label.id)) selectedLabels.delete(label.id);
            else selectedLabels.add(label.id);
            renderLabelList();
          },
        },
        el('span', {
          class: 'label-chip__dot',
          style: { background: label.color },
          'aria-hidden': 'true',
        }),
        label.name
      );
      labelList.append(chip);
    }
  }
  renderLabelList();

  // --- New label creation ---------------------------------------------------
  const newLabelNameInput = el('input', {
    type: 'text',
    class: 'input input--small',
    placeholder: 'New label name',
    maxlength: 40,
  });

  const colorRow = el(
    'div',
    { class: 'color-row', role: 'radiogroup', 'aria-label': 'Label colour' },
    ...LABEL_COLORS.map((color) =>
      el('button', {
        type: 'button',
        class: 'color-swatch',
        'aria-label': `Colour ${color}`,
        style: { background: color },
        dataset: { color },
        onclick: (event) => {
          newLabelColor = color;
          for (const swatch of colorRow.querySelectorAll('.color-swatch')) {
            swatch.classList.toggle('color-swatch--active', swatch === event.currentTarget);
          }
        },
      })
    )
  );
  colorRow.querySelector('.color-swatch')?.classList.add('color-swatch--active');

  newLabelNameInput.addEventListener('input', () => {
    newLabelName = newLabelNameInput.value;
  });

  const addLabelButton = el(
    'button',
    { type: 'button', class: 'btn btn--ghost btn--small', onclick: addNewLabel },
    '+ Create label'
  );

  function addNewLabel() {
    const name = newLabelName.trim();
    if (!name) {
      showToast('Enter a name for the new label.', 'danger');
      newLabelNameInput.focus();
      return;
    }
    const existing = state.labels.find(
      (label) => label.name.toLowerCase() === name.toLowerCase()
    );
    if (existing) {
      selectedLabels.add(existing.id);
      showToast(`Label "${existing.name}" already exists - added it.`, 'info');
    } else {
      const label = store.createLabel({ name, color: newLabelColor });
      selectedLabels.add(label.id);
      showToast(`Label "${label.name}" created.`, 'success');
    }
    newLabelName = '';
    newLabelNameInput.value = '';
    renderLabelList();
  }

  // --- Column selector (only when editing an existing card) ------------------
  let columnSelect = null;
  if (isEditing) {
    const currentColumn = state.columns.find((col) =>
      col.cards.some((c) => c.id === card.id)
    );
    columnSelect = el(
      'select',
      { class: 'input', 'aria-label': 'Column' },
      ...state.columns.map((col) =>
        el('option', {
          value: col.id,
          selected: col.id === currentColumn?.id,
        }, col.title)
      )
    );
  }

  // --- Assemble the form ------------------------------------------------------
  const form = el(
    'form',
    { class: 'card-form', onsubmit: (event) => event.preventDefault() },
    field('Title', titleInput, { required: true }),
    field('Description', descriptionInput),
    el(
      'div',
      { class: 'field' },
      el('span', { class: 'field__label', id: 'labels-field-label' }, 'Labels'),
      labelList,
      el(
        'div',
        { class: 'new-label' },
        newLabelNameInput,
        colorRow,
        addLabelButton
      )
    ),
    field('Assignee', assigneeInput),
    ...(columnSelect ? [field('Column', columnSelect)] : [])
  );

  function field(labelText, control, extraProps = {}) {
    // Respect an id set at creation time; otherwise derive one from the label.
    const id =
      control.id || `field-${labelText.toLowerCase().replace(/\W+/g, '-')}`;
    control.setAttribute('id', id);
    return el(
      'div',
      { class: 'field' },
      el('label', { class: 'field__label', for: id }, labelText),
      control,
      ...(extraProps.required
        ? [el('span', { class: 'field__hint' }, 'Required')]
        : [])
    );
  }

  // --- Save / delete ------------------------------------------------------------
  function save() {
    const title = titleInput.value.trim();
    if (!title) {
      showToast('A card needs a title.', 'danger');
      titleInput.focus();
      return;
    }

    const patch = {
      title,
      description: descriptionInput.value,
      labels: [...selectedLabels],
      assignee: assigneeInput.value,
    };

    if (isEditing) {
      const targetColumnId = columnSelect?.value;
      const currentColumn = state.columns.find((col) =>
        col.cards.some((c) => c.id === card.id)
      );
      store.updateCard(card.id, patch);
      if (targetColumnId && currentColumn && targetColumnId !== currentColumn.id) {
        store.moveCard(card.id, targetColumnId, null);
      }
      showToast('Card saved.', 'success');
    } else {
      store.addCard(columnId, patch);
      showToast('Card created.', 'success');
    }
    close();
    onSaved?.();
  }

  async function remove() {
    const confirmed = await confirmDialog({
      title: 'Archive card?',
      message: `"${card.title}" will be moved to the archive. You can restore it later.`,
      confirmLabel: 'Archive card',
      danger: true,
    });
    if (!confirmed) return;

    const currentColumn = state.columns.find((col) =>
      col.cards.some((c) => c.id === card.id)
    );
    if (!currentColumn) return;
    store.archiveCard(currentColumn.id, card.id);
    showToast('Card archived.', 'info');
    close();
    onDeleted?.();
  }

  const actions = [];
  if (isEditing) {
    actions.push({ label: 'Archive', kind: 'danger', onClick: remove });
  }
  actions.push(
    { label: 'Cancel', kind: 'ghost', onClick: ({ close }) => close() },
    { label: isEditing ? 'Save changes' : 'Create card', kind: 'primary', onClick: save }
  );

  const { close } = openModal({
    title: isEditing ? 'Edit card' : 'New card',
    content: form,
    actions,
  });

  // Ctrl/Cmd+Enter saves from anywhere in the form.
  form.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      save();
    }
  });
}
