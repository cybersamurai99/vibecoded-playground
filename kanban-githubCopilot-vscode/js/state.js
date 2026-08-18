export const BOARD_STORAGE_KEY = 'flowboard.board.v1';
export const THEME_STORAGE_KEY = 'flowboard.theme.v1';

export const LABEL_OPTIONS = [
  { id: 'design', name: 'Design', color: '#7c6cf4' },
  { id: 'feature', name: 'Feature', color: '#3da4ff' },
  { id: 'urgent', name: 'Urgent', color: '#ff6b57' },
  { id: 'research', name: 'Research', color: '#2db785' },
  { id: 'ops', name: 'Ops', color: '#ffb020' },
  { id: 'bug', name: 'Bug', color: '#ef476f' }
];

export function makeId(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
}

export function createDefaultBoard() {
  return {
    columns: [
      {
        id: 'todo',
        title: 'To Do',
        cards: [
          {
            id: 'card-1',
            title: 'Plan launch checklist',
            description: 'Confirm the release checklist, stakeholders, and launch steps for the next milestone.',
            labels: ['feature', 'urgent'],
            assignee: 'Jamie',
            done: false
          },
          {
            id: 'card-2',
            title: 'Inbox review',
            description: 'Clear the backlog of notes and triage new tasks before the sprint planning session.',
            labels: ['research'],
            assignee: 'Ari',
            done: false
          }
        ]
      },
      {
        id: 'progress',
        title: 'In Progress',
        cards: [
          {
            id: 'card-3',
            title: 'Redesign onboarding flow',
            description: 'Improve the first-run experience and tighten the copy for the onboarding checklist.',
            labels: ['design'],
            assignee: 'Mina',
            done: false
          }
        ]
      },
      {
        id: 'done',
        title: 'Done',
        cards: [
          {
            id: 'card-4',
            title: 'Initial sprint setup',
            description: 'Create the board structure and add rough project goals for the team backlog.',
            labels: ['ops'],
            assignee: 'Alex',
            done: true
          }
        ]
      }
    ],
    archive: []
  };
}

export function normalizeBoard(board) {
  if (!board || !Array.isArray(board.columns)) {
    return createDefaultBoard();
  }

  const normalizedColumns = board.columns.map((column) => ({
    id: column.id || makeId('column'),
    title: column.title || 'Untitled',
    cards: Array.isArray(column.cards)
      ? column.cards.map((card) => ({
          id: card.id || makeId('card'),
          title: card.title || 'Untitled task',
          description: card.description || '',
          labels: Array.isArray(card.labels) ? card.labels.filter(Boolean) : [],
          assignee: card.assignee || '',
          done: Boolean(card.done)
        }))
      : []
  }));

  return {
    columns: normalizedColumns,
    archive: Array.isArray(board.archive) ? board.archive : []
  };
}
