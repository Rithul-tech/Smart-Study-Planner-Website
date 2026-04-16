const authShell = document.querySelector('.auth-shell');
const appShell = document.querySelector('.app-shell');
const authForm = document.getElementById('authForm');
const authUsername = document.getElementById('authUsername');
const authPassword = document.getElementById('authPassword');
const authMessage = document.getElementById('authMessage');
const signInTab = document.getElementById('signInTab');
const signUpTab = document.getElementById('signUpTab');
const authSubmit = document.getElementById('authSubmit');
const logoutBtn = document.getElementById('logoutBtn');
const currentUserEl = document.getElementById('currentUser');
const taskForm = document.getElementById('taskForm');
const subjectInput = document.getElementById('subjectInput');
const durationInput = document.getElementById('durationInput');
const taskList = document.getElementById('taskList');
const completedCount = document.getElementById('completedCount');
const totalCount = document.getElementById('totalCount');
const progressBar = document.getElementById('progressBar');
const themeToggle = document.getElementById('themeToggle');
const clearAllBtn = document.getElementById('clearAll');
const xpAmount = document.getElementById('xpAmount');
const levelName = document.getElementById('levelName');
const streakCount = document.getElementById('streakCount');
const rewardMessage = document.getElementById('rewardMessage');
const timerDisplay = document.getElementById('timerDisplay');
const timerTaskName = document.getElementById('timerTaskName');
const timerStatus = document.getElementById('timerStatus');
const timerNote = document.getElementById('timerNote');
const timerStartBtn = document.getElementById('timerStart');
const timerPauseBtn = document.getElementById('timerPause');
const timerResetBtn = document.getElementById('timerReset');

const USER_KEY = 'smart-study-planner-users';
const TASK_STORE_KEY = 'smart-study-planner-user-tasks';
const USER_STATS_KEY = 'smart-study-planner-user-stats';
const SESSION_KEY = 'smart-study-planner-session';
const TIMER_STORE_KEY = 'smart-study-planner-user-timer';
const THEME_KEY = 'smart-study-planner-theme';

let currentUser = null;
let authMode = 'signin';
let tasks = [];
let timerInterval;
let timerState = {
  activeTaskId: null,
  remainingSeconds: 0,
  originalSeconds: 0,
  running: false,
};

function getStoredObject(key) {
  const raw = localStorage.getItem(key);
  if (!raw) return {};

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveStoredObject(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizeUsername(username) {
  return username.trim().toLowerCase();
}

function loadSettings() {
  const sessionData = getStoredObject(SESSION_KEY);
  if (sessionData.username) {
    currentUser = sessionData.username;
  }

  const storedTheme = localStorage.getItem(THEME_KEY);
  if (storedTheme === 'dark') {
    document.body.classList.add('dark');
    themeToggle.textContent = '☀️';
  }

  if (currentUser) {
    showAppScreen();
    loadUserTasks();
    loadTimerState();
    loadStats();
  } else {
    showAuthScreen();
  }
}

function saveSession() {
  if (currentUser) {
    saveStoredObject(SESSION_KEY, { username: currentUser });
  }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

function getUserAccounts() {
  return getStoredObject(USER_KEY);
}

function saveUserAccounts(accounts) {
  saveStoredObject(USER_KEY, accounts);
}

function getTaskStore() {
  return getStoredObject(TASK_STORE_KEY);
}

function saveTaskStore(store) {
  saveStoredObject(TASK_STORE_KEY, store);
}

function getUserStatsStore() {
  return getStoredObject(USER_STATS_KEY);
}

function saveUserStatsStore(store) {
  saveStoredObject(USER_STATS_KEY, store);
}

function getTimerStore() {
  return getStoredObject(TIMER_STORE_KEY);
}

function saveTimerStore(store) {
  saveStoredObject(TIMER_STORE_KEY, store);
}

function saveTasks() {
  if (!currentUser) return;
  const store = getTaskStore();
  store[currentUser] = tasks;
  saveTaskStore(store);
}

function getUserStats() {
  const store = getUserStatsStore();
  return store[currentUser] || {
    xp: 0,
    streakDays: 0,
    lastCompletedDate: null,
    badges: [],
  };
}

function saveUserStats(stats) {
  if (!currentUser) return;
  const store = getUserStatsStore();
  store[currentUser] = stats;
  saveUserStatsStore(store);
}

function loadUserTasks() {
  const store = getTaskStore();
  tasks = store[currentUser] || [];
  renderTasks();
}

function updateCurrentUser() {
  const users = getUserAccounts();
  const displayName = currentUser && users[currentUser] ? users[currentUser].displayName || currentUser : currentUser;
  currentUserEl.textContent = displayName || 'Guest';
}

function getLevelForXp(xp) {
  const level = Math.max(1, Math.floor(xp / 100) + 1);
  const tierNames = {
    1: 'Beginner',
    2: 'Committed',
    3: 'Focus Seeker',
    4: 'Study Pro',
    5: 'Focus Master',
    6: 'Elite Scholar',
  };
  return tierNames[level] || `Level ${level}`;
}

function showRewardMessage(message) {
  rewardMessage.textContent = message;
  rewardMessage.classList.remove('hidden');
  clearTimeout(window._rewardMessageTimeout);
  window._rewardMessageTimeout = setTimeout(() => {
    rewardMessage.classList.add('hidden');
  }, 4500);
}

function updateUserStatsUI() {
  const stats = getUserStats();
  xpAmount.textContent = stats.xp;
  streakCount.textContent = stats.streakDays;
  levelName.textContent = getLevelForXp(stats.xp);
}

function updateUserStatsOnCompletion(task) {
  const stats = getUserStats();
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const updated = { ...stats };
  updated.xp += 10;

  if (stats.lastCompletedDate === yesterday) {
    updated.streakDays += 1;
  } else if (stats.lastCompletedDate !== today) {
    updated.streakDays = 1;
  }
  updated.lastCompletedDate = today;

  const badgeThresholds = [50, 100, 200];
  const badgeNames = {
    50: 'Rising Star',
    100: 'Study Warrior',
    200: 'Focus Legend',
  };
  const unlockedBadges = badgeThresholds.filter(threshold => stats.xp < threshold && updated.xp >= threshold);

  if (unlockedBadges.length) {
    unlockedBadges.forEach(threshold => {
      const badge = badgeNames[threshold];
      if (!updated.badges.includes(badge)) {
        updated.badges.push(badge);
      }
    });
    const names = unlockedBadges.map(threshold => badgeNames[threshold]).join(', ');
    showRewardMessage(`Unlocked badge: ${names}! +10 XP and streak kept going 🔥`);
  } else {
    showRewardMessage(`+10 XP! Keep the streak alive.`);
  }

  saveUserStats(updated);
  updateUserStatsUI();
}

function loadStats() {
  updateUserStatsUI();
}

function showAuthScreen() {
  authShell.classList.remove('hidden');
  authShell.style.display = 'grid';
  appShell.classList.add('hidden');
  appShell.style.display = 'none';
  authMessage.textContent = '';
  authForm.reset();
  authMode = 'signin';
  updateAuthModeUI();
  authUsername.focus();
}

function showAppScreen() {
  authShell.classList.add('hidden');
  authShell.style.display = 'none';
  appShell.classList.remove('hidden');
  appShell.style.display = 'block';
  updateCurrentUser();
}

function setAuthMessage(message, color = 'var(--danger)') {
  authMessage.textContent = message;
  authMessage.style.color = color;
}

function updateAuthModeUI() {
  if (authMode === 'signin') {
    signInTab.classList.add('active');
    signUpTab.classList.remove('active');
    authSubmit.textContent = 'Sign in';
  } else {
    signUpTab.classList.add('active');
    signInTab.classList.remove('active');
    authSubmit.textContent = 'Create account';
  }
}

function signInUser(username, password) {
  const users = getUserAccounts();
  if (!users[username]) {
    setAuthMessage('No account found. Please sign up first.');
    return;
  }

  if (users[username].password !== password) {
    setAuthMessage('Incorrect password.');
    return;
  }

  currentUser = username;
  saveSession();
  loadUserTasks();
  loadTimerState();
  loadStats();
  showAppScreen();
  setAuthMessage('Signed in successfully.', 'var(--accent)');
}

function signUpUser(username, password, displayName) {
  const users = getUserAccounts();
  if (users[username]) {
    setAuthMessage('Username already exists. Choose another.');
    return;
  }

  users[username] = {
    password,
    displayName,
    createdAt: new Date().toISOString(),
  };
  saveUserAccounts(users);
  currentUser = username;
  saveSession();
  loadUserTasks();
  loadTimerState();
  loadStats();
  showAppScreen();
  setAuthMessage('Account created. Welcome!', 'var(--accent)');
}

function handleAuthSubmit(event) {
  event.preventDefault();
  const rawUsername = authUsername.value.trim();
  const password = authPassword.value.trim();
  const username = normalizeUsername(rawUsername);

  if (!username || !password) {
    setAuthMessage('Please enter both username and password.');
    return;
  }

  if (authMode === 'signin') {
    signInUser(username, password);
  } else {
    signUpUser(username, password, rawUsername);
  }
}

function handleLogout() {
  if (timerInterval) {
    clearInterval(timerInterval);
  }
  saveTimerState();
  currentUser = null;
  clearSession();
  resetTimerState();
  showAuthScreen();
}

function loadTimerState() {
  if (!currentUser) {
    resetTimerState();
    return;
  }

  const store = getTimerStore();
  const saved = store[currentUser];
  if (saved && typeof saved === 'object') {
    timerState = { ...timerState, ...saved };
  } else {
    timerState = {
      activeTaskId: null,
      remainingSeconds: 0,
      originalSeconds: 0,
      running: false,
    };
  }

  if (timerState.activeTaskId && !getActiveTask()) {
    timerState.activeTaskId = null;
    timerState.remainingSeconds = 0;
    timerState.originalSeconds = 0;
    timerState.running = false;
  }

  if (timerState.running) {
    startTimerInterval();
  }

  updateTimerUI();
}

function saveTimerState() {
  if (!currentUser) return;
  const store = getTimerStore();
  store[currentUser] = timerState;
  saveTimerStore(store);
}

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function getActiveTask() {
  return tasks.find(task => task.id === timerState.activeTaskId);
}

function updateTimerControls() {
  timerStartBtn.disabled = !timerState.activeTaskId || timerState.running;
  timerPauseBtn.disabled = !timerState.activeTaskId || !timerState.running;
  timerResetBtn.disabled = !timerState.activeTaskId;
}

function updateTimerUI() {
  const activeTask = getActiveTask();
  timerTaskName.textContent = activeTask ? activeTask.subject : 'No active task';
  timerStatus.textContent = activeTask
    ? timerState.running
      ? 'Running'
      : 'Paused'
    : 'Ready';
  const displaySeconds = timerState.remainingSeconds || (activeTask ? activeTask.duration * 60 : 0);
  timerDisplay.textContent = formatTime(displaySeconds);
  updateTimerControls();
}

function startTimerInterval() {
  if (timerInterval) {
    clearInterval(timerInterval);
  }

  timerInterval = setInterval(() => {
    if (timerState.remainingSeconds <= 0) {
      completeActiveTask();
      return;
    }

    timerState.remainingSeconds -= 1;
    saveTimerState();
    updateTimerUI();

    if (timerState.remainingSeconds <= 0) {
      completeActiveTask();
    }
  }, 1000);
}

function resetTimerState() {
  timerState = {
    activeTaskId: null,
    remainingSeconds: 0,
    originalSeconds: 0,
    running: false,
  };

  if (timerInterval) {
    clearInterval(timerInterval);
  }

  saveTimerState();
  updateTimerUI();
}

function renderTasks() {
  taskList.innerHTML = '';

  if (tasks.length === 0) {
    const emptyState = document.createElement('p');
    emptyState.textContent = 'No tasks yet. Add a subject and study time to begin.';
    emptyState.className = 'task-empty';
    taskList.appendChild(emptyState);
  }

  tasks.forEach(task => {
    const item = document.createElement('li');
    item.className = 'task-item';

    const details = document.createElement('div');
    details.className = 'task-details';

    const title = document.createElement('p');
    title.className = 'task-title';
    title.textContent = task.subject;

    const meta = document.createElement('p');
    meta.className = 'task-meta';
    meta.textContent = `${task.duration} min • ${task.completed ? 'Done' : 'Pending'}`;

    details.appendChild(title);
    details.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const startButton = document.createElement('button');
    startButton.className = 'task-action';
    startButton.type = 'button';
    startButton.textContent = '▶';
    startButton.title = task.completed ? 'Task completed' : 'Start timer';
    startButton.disabled = task.completed;
    startButton.addEventListener('click', () => selectTask(task.id));

    const completeButton = document.createElement('button');
    completeButton.className = 'task-action complete';
    completeButton.type = 'button';
    completeButton.textContent = task.completed ? '✓' : '○';
    completeButton.title = task.completed ? 'Mark as pending' : 'Mark as done';
    completeButton.addEventListener('click', () => toggleComplete(task.id));

    const deleteButton = document.createElement('button');
    deleteButton.className = 'task-action';
    deleteButton.type = 'button';
    deleteButton.textContent = '🗑';
    deleteButton.title = 'Delete task';
    deleteButton.addEventListener('click', () => deleteTask(task.id));

    actions.appendChild(startButton);
    actions.appendChild(completeButton);
    actions.appendChild(deleteButton);

    item.appendChild(details);
    item.appendChild(actions);

    if (task.id === timerState.activeTaskId) {
      item.classList.add('active');
    }

    taskList.appendChild(item);
  });

  updateProgress();
  updateTimerUI();
}

function selectTask(taskId) {
  const task = tasks.find(item => item.id === taskId);
  if (!task || task.completed) return;

  timerState.activeTaskId = taskId;
  timerState.originalSeconds = task.duration * 60;
  timerState.remainingSeconds = task.duration * 60;
  timerState.running = false;
  saveTimerState();

  timerNote.textContent = `Ready to focus on “${task.subject}”.`;
  updateTimerUI();
  renderTasks();
}

function startTimer() {
  if (!timerState.activeTaskId) return;

  if (timerState.remainingSeconds <= 0) {
    const task = getActiveTask();
    timerState.remainingSeconds = task ? task.duration * 60 : 0;
  }

  if (!timerState.running) {
    timerState.running = true;
    saveTimerState();
    startTimerInterval();
    timerNote.textContent = 'Keep going — you are in focus mode.';
    updateTimerUI();
  }
}

function pauseTimer() {
  if (!timerState.running) return;

  timerState.running = false;
  clearInterval(timerInterval);
  saveTimerState();
  timerNote.textContent = 'Paused. Ready when you are.';
  updateTimerUI();
}

function resetTimer() {
  const task = getActiveTask();
  timerState.remainingSeconds = task ? task.duration * 60 : 0;
  timerState.running = false;
  clearInterval(timerInterval);
  saveTimerState();
  timerNote.textContent = 'Timer reset. Select start to resume.';
  updateTimerUI();
}

function playAlarmSound() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const context = new AudioContext();
    const gain = context.createGain();
    gain.gain.value = 0.15;
    gain.connect(context.destination);

    const melody = [
      { freq: 523.25, duration: 0.25 },
      { freq: 659.25, duration: 0.25 },
      { freq: 783.99, duration: 0.25 },
      { freq: 1046.5, duration: 0.4 },
      { freq: 783.99, duration: 0.25 },
      { freq: 659.25, duration: 0.25 },
      { freq: 523.25, duration: 0.5 },
    ];

    let time = context.currentTime;
    melody.forEach(note => {
      const oscillator = context.createOscillator();
      oscillator.type = 'triangle';
      oscillator.frequency.value = note.freq;
      oscillator.connect(gain);
      oscillator.start(time);
      oscillator.stop(time + note.duration);
      time += note.duration;
    });

    const totalTime = melody.reduce((sum, note) => sum + note.duration, 0);
    setTimeout(() => context.close(), (totalTime + 0.1) * 1000);
  } catch (error) {
    console.warn('Alarm sound could not be played.', error);
  }
}

function completeActiveTask() {
  clearInterval(timerInterval);
  timerState.running = false;
  timerState.remainingSeconds = 0;

  const activeTask = getActiveTask();
  if (activeTask) {
    activeTask.completed = true;
    saveTasks();
    updateUserStatsOnCompletion(activeTask);
  }

  saveTimerState();
  playAlarmSound();
  timerNote.textContent = activeTask
    ? `Task “${activeTask.subject}” completed! Great focus.`
    : 'Session complete.';
  renderTasks();
  updateTimerUI();
}

function updateProgress() {
  const total = tasks.length;
  const done = tasks.filter(task => task.completed).length;

  completedCount.textContent = done;
  totalCount.textContent = total;

  const progressValue = total === 0 ? 0 : Math.round((done / total) * 100);
  progressBar.style.width = `${progressValue}%`;
}

function addTask(subject, duration) {
  tasks.push({
    id: Date.now().toString(),
    subject,
    duration,
    completed: false,
  });
  saveTasks();
  renderTasks();
}

function deleteTask(taskId) {
  tasks = tasks.filter(task => task.id !== taskId);
  if (timerState.activeTaskId === taskId) {
    timerState.activeTaskId = null;
    timerState.running = false;
    timerState.remainingSeconds = 0;
    saveTimerState();
  }
  saveTasks();
  renderTasks();
}

function toggleComplete(taskId) {
  tasks = tasks.map(task => {
    if (task.id === taskId) {
      const updated = { ...task, completed: !task.completed };
      if (!task.completed && updated.completed) {
        updateUserStatsOnCompletion(updated);
      }
      return updated;
    }
    return task;
  });

  if (timerState.activeTaskId === taskId) {
    timerState.activeTaskId = null;
    timerState.running = false;
    timerState.remainingSeconds = 0;
    saveTimerState();
  }

  saveTasks();
  renderTasks();
}

function clearAllTasks() {
  if (!tasks.length) return;

  const confirmed = confirm('Delete all tasks? This cannot be undone.');
  if (!confirmed) return;

  tasks = [];
  timerState.activeTaskId = null;
  timerState.running = false;
  timerState.remainingSeconds = 0;
  saveTasks();
  saveTimerState();
  renderTasks();
}

taskForm.addEventListener('submit', event => {
  event.preventDefault();
  const subject = subjectInput.value.trim();
  const duration = Number(durationInput.value.trim());

  if (!subject || duration <= 0) {
    alert('Please enter a valid subject and study time.');
    return;
  }

  addTask(subject, duration);
  taskForm.reset();
  subjectInput.focus();
});

signInTab.addEventListener('click', () => {
  authMode = 'signin';
  updateAuthModeUI();
});

signUpTab.addEventListener('click', () => {
  authMode = 'signup';
  updateAuthModeUI();
});

authForm.addEventListener('submit', handleAuthSubmit);
logoutBtn.addEventListener('click', handleLogout);
themeToggle.addEventListener('click', () => {
  const isDark = document.body.classList.toggle('dark');
  themeToggle.textContent = isDark ? '☀️' : '🌙';
  localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
});

timerStartBtn.addEventListener('click', startTimer);
timerPauseBtn.addEventListener('click', pauseTimer);
timerResetBtn.addEventListener('click', resetTimer);
clearAllBtn.addEventListener('click', clearAllTasks);

loadSettings();
