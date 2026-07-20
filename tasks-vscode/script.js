const taskInput = document.getElementById('taskInput');
const addTaskButton = document.getElementById('addTaskButton');
const taskArea = document.getElementById('taskArea');
const vibeToggle = document.getElementById('vibeToggle');
const appShell = document.body;
const STORAGE_KEY = 'vibecheck.tasks';
const VIBE_KEY = 'vibecheck.mode';

let tasks = [];
let isPanic = false;

function loadState() {
  const savedTasks = localStorage.getItem(STORAGE_KEY);
  const savedVibe = localStorage.getItem(VIBE_KEY);
  tasks = savedTasks ? JSON.parse(savedTasks) : [];
  isPanic = savedVibe === 'panic';
  if (isPanic) {
    appShell.classList.add('panic');
    vibeToggle.checked = true;
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  localStorage.setItem(VIBE_KEY, isPanic ? 'panic' : 'blue');
}

function createTaskElement(task) {
  const card = document.createElement('article');
  card.className = 'task-card';
  if (task.highStress) card.classList.add('high-stress');

  const title = document.createElement('h2');
  title.className = 'task-title';
  title.textContent = task.text;

  const stressTag = document.createElement('span');
  stressTag.className = 'stress-label';
  stressTag.textContent = 'High Stress';
  stressTag.style.display = task.highStress ? 'inline-flex' : 'none';

  const toggleLabel = document.createElement('label');
  toggleLabel.className = 'stress-toggle';
  toggleLabel.textContent = task.highStress ? 'Chill it' : 'High Stress';
  toggleLabel.title = 'Toggle stress mode';

  const toggleCheckbox = document.createElement('input');
  toggleCheckbox.type = 'checkbox';
  toggleCheckbox.checked = task.highStress;
  toggleCheckbox.style.display = 'none';

  toggleLabel.insertBefore(toggleCheckbox, toggleLabel.firstChild);
  toggleLabel.addEventListener('click', (event) => {
    event.preventDefault();
    task.highStress = !task.highStress;
    saveState();
    renderTasks();
  });

  const shredButton = document.createElement('button');
  shredButton.className = 'shred';
  shredButton.textContent = 'Shred';
  shredButton.addEventListener('click', () => shredTask(task.id));

  const meta = document.createElement('div');
  meta.className = 'task-meta';
  meta.append(toggleLabel, stressTag, shredButton);

  card.append(title, meta);
  return card;
}

function renderTasks() {
  taskArea.innerHTML = '';
  if (tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'task-card';
    empty.innerHTML = '<p class="task-title">No tasks yet. Make the chaos useful.</p>';
    taskArea.append(empty);
    return;
  }
  tasks.forEach(task => {
    const card = createTaskElement(task);
    taskArea.append(card);
  });
}

function addTask(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  tasks.unshift({
    id: Date.now().toString(),
    text: trimmed,
    highStress: false,
  });
  taskInput.value = '';
  saveState();
  renderTasks();
}

function shredTask(taskId) {
  const index = tasks.findIndex(task => task.id === taskId);
  if (index === -1) return;
  playCrunchSound();
  const taskCard = taskArea.children[index];
  triggerConfetti(taskCard || document.body);
  tasks.splice(index, 1);
  saveState();
  setTimeout(renderTasks, 220);
}

function playCrunchSound() {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = 'square';
  oscillator.frequency.setValueAtTime(220, audioCtx.currentTime);
  gain.gain.setValueAtTime(0.24, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.24);
}

function triggerConfetti(originElement) {
  const layer = document.getElementById('confettiLayer');
  const rect = originElement.getBoundingClientRect();
  const count = 18;
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'confetti';
    const hue = 180 + Math.random() * 80;
    piece.style.background = `hsl(${hue}, 95%, 60%)`;
    piece.style.left = `${rect.left + Math.random() * rect.width}px`;
    piece.style.top = `${rect.top + Math.random() * rect.height}px`;
    piece.style.width = `${6 + Math.random() * 6}px`;
    piece.style.height = `${12 + Math.random() * 18}px`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    piece.style.animationDuration = `${0.9 + Math.random() * 0.8}s`;
    piece.style.animationDelay = `${Math.random() * 0.15}s`;
    layer.append(piece);
    piece.addEventListener('animationend', () => piece.remove());
  }
}

addTaskButton.addEventListener('click', () => addTask(taskInput.value));

taskInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    addTask(taskInput.value);
  }
});

vibeToggle.addEventListener('change', () => {
  isPanic = vibeToggle.checked;
  appShell.classList.toggle('panic', isPanic);
  saveState();
});

loadState();
renderTasks();
