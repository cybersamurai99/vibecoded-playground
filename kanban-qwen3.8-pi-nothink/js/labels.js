/**
 * Built-in label definitions. Labels are stored on cards by id.
 * Colour pairs are chosen for readability in both light and dark themes.
 */
export const LABELS = [
  { id: 'priority-high', name: 'High Priority', fg: '#c0392b', bg: 'rgba(192,57,43,0.14)' },
  { id: 'priority-medium', name: 'Medium Priority', fg: '#b9770e', bg: 'rgba(185,119,14,0.14)' },
  { id: 'priority-low', name: 'Low Priority', fg: '#2f9e63', bg: 'rgba(47,158,99,0.14)' },
  { id: 'bug', name: 'Bug', fg: '#b83280', bg: 'rgba(184,50,128,0.13)' },
  { id: 'feature', name: 'Feature', fg: '#4f6df5', bg: 'rgba(79,109,245,0.13)' },
  { id: 'idea', name: 'Idea', fg: '#0e8a8a', bg: 'rgba(14,138,138,0.13)' },
  { id: 'waiting', name: 'Waiting', fg: '#6b7185', bg: 'rgba(107,113,133,0.14)' },
];

const byId = new Map(LABELS.map((l) => [l.id, l]));

/** @returns {{id:string,name:string,fg:string,bg:string}|undefined} */
export function getLabel(id) {
  return byId.get(id);
}

/** All label ids in definition order. */
export function allLabelIds() {
  return LABELS.map((l) => l.id);
}
