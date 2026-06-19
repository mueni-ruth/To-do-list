(function() {
    // ----- state -----
    let currentPin = localStorage.getItem('dailyfocus_pin') || '';
    let tasksByDate = JSON.parse(localStorage.getItem('dailyfocus_tasks')) || {};
    let darkMode = localStorage.getItem('dailyfocus_dark') !== 'light'; // default dark
    let pinEntry = '';
    let currentDate = new Date().toISOString().slice(0, 10);

    // DOM refs
    const pinScreen = document.getElementById('pinScreen');
    const dashScreen = document.getElementById('dashScreen');
    const noteScreen = document.getElementById('noteScreen');
    const pinDots = document.querySelectorAll('.pin-dot');
    const pinError = document.getElementById('pinError');
    const greetingText = document.getElementById('greetingText');
    const todayDateEl = document.getElementById('todayDate');
    const searchInput = document.getElementById('searchInput');
    const taskList = document.getElementById('taskList');
    const historyGrid = document.getElementById('historyGrid');
    const progressFill = document.getElementById('progressFill');
    const progressPercent = document.getElementById('progressPercent');
    const streakBadge = document.getElementById('streakBadge');
    const themeToggle = document.getElementById('themeToggle');
    const signOutBtn = document.getElementById('signOutBtn');
    const fabButton = document.getElementById('fabButton');
    const noteTextarea = document.getElementById('noteTextarea');
    const noteCancel = document.getElementById('noteCancel');
    const noteSave = document.getElementById('noteSave');

    // helpers
    function formatDate(dateStr) {
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }

    function getTodayTasks() {
        return tasksByDate[currentDate] || [];
    }

    function setTodayTasks(arr) {
        tasksByDate[currentDate] = arr;
        saveTasks();
    }

    function saveTasks() {
        localStorage.setItem('dailyfocus_tasks', JSON.stringify(tasksByDate));
    }

    function updateUI() {
        renderTasks();
        renderHistory();
        updateProgress();
        updateStreak();
        todayDateEl.textContent = formatDate(currentDate);
    }

    // ----- streak -----
    function updateStreak() {
        const dates = Object.keys(tasksByDate).sort();
        if (!dates.length) {
            streakBadge.textContent = '🔥 0 day streak';
            return;
        }
        let streak = 0;
        const today = new Date();
        for (let i = 0; i < 365; i++) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = d.toISOString().slice(0, 10);
            if (tasksByDate[key] && tasksByDate[key].some(t => t.done)) {
                streak++;
            } else if (i > 0) break;
        }
        streakBadge.textContent = `🔥 ${streak} day streak`;
    }

    // ----- progress -----
    function updateProgress() {
        const tasks = getTodayTasks();
        const total = tasks.length;
        const done = tasks.filter(t => t.done).length;
        const pct = total === 0 ? 0 : Math.round((done / total) * 100);
        progressFill.style.width = pct + '%';
        progressPercent.textContent = pct + '%';
    }

    // ----- render tasks (with search) -----
    function renderTasks() {
        const query = searchInput.value.toLowerCase().trim();
        let tasks = getTodayTasks();
        if (query) tasks = tasks.filter(t => t.text.toLowerCase().includes(query));
        if (!tasks.length) {
            taskList.innerHTML = `<div class="empty-state">${query ? 'No matching tasks' : '✨ Nothing planned today'}</div>`;
            return;
        }
        taskList.innerHTML = tasks.map((t, idx) => {
            const checked = t.done ? 'checked' : '';
            const doneClass = t.done ? 'done' : '';
            return `<div class="task-item ${doneClass}">
              <div class="task-check ${checked}" data-index="${idx}"></div>
              <span class="task-text">${escapeHtml(t.text)}</span>
              <div class="task-actions">
                <button data-index="${idx}" data-action="edit">✎</button>
                <button data-index="${idx}" data-action="delete">✕</button>
              </div>
            </div>`;
        }).join('');

        // event listeners
        taskList.querySelectorAll('.task-check').forEach(el => {
            el.addEventListener('click', function(e) {
                const idx = parseInt(this.dataset.index);
                toggleTask(idx);
            });
        });
        taskList.querySelectorAll('[data-action="edit"]').forEach(el => {
            el.addEventListener('click', function(e) {
                e.stopPropagation();
                const idx = parseInt(this.dataset.index);
                editTask(idx);
            });
        });
        taskList.querySelectorAll('[data-action="delete"]').forEach(el => {
            el.addEventListener('click', function(e) {
                e.stopPropagation();
                const idx = parseInt(this.dataset.index);
                deleteTask(idx);
            });
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ----- task CRUD -----
    function toggleTask(idx) {
        const tasks = getTodayTasks();
        if (!tasks[idx]) return;
        tasks[idx].done = !tasks[idx].done;
        setTodayTasks(tasks);
        updateUI();
    }

    function editTask(idx) {
        const tasks = getTodayTasks();
        if (!tasks[idx]) return;
        const newText = prompt('Edit task:', tasks[idx].text);
        if (newText !== null && newText.trim()) {
            tasks[idx].text = newText.trim();
            setTodayTasks(tasks);
            updateUI();
        }
    }

    function deleteTask(idx) {
        if (!confirm('Delete this task?')) return;
        const tasks = getTodayTasks();
        tasks.splice(idx, 1);
        setTodayTasks(tasks);
        updateUI();
    }

    // ----- history -----
    function renderHistory() {
        const sorted = Object.keys(tasksByDate).sort().reverse();
        let html = '';
        let count = 0;
        for (const date of sorted) {
            if (date === currentDate) continue;
            const tasks = tasksByDate[date] || [];
            const done = tasks.filter(t => t.done).length;
            const total = tasks.length;
            if (total === 0) continue;
            const preview = tasks.slice(0, 3).map(t => t.text).join(' · ');
            html += `<div class="history-card">
              <div class="history-date">${formatDate(date)} · ${done}/${total} done</div>
              <div class="history-preview">${escapeHtml(preview)}${total > 3 ? ' …' : ''}</div>
            </div>`;
            count++;
            if (count >= 6) break;
        }
        historyGrid.innerHTML = html || '<div class="empty-state">No previous records</div>';
    }

    // ----- save tasks from note editor -----
    function saveNoteTasks() {
        const text = noteTextarea.value;
        const lines = text.split('\n').map(s => s.trim()).filter(s => s.length > 0);
        const tasks = lines.map(line => ({ text: line, done: false }));
        if (tasks.length) {
            setTodayTasks(tasks);
        } else {
            // if empty, clear today tasks
            tasksByDate[currentDate] = [];
            saveTasks();
        }
        updateUI();
        showScreen('dash');
    }

    // ----- screen navigation -----
    function showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        if (screenId === 'pin') {
            pinScreen.classList.add('active');
            fabButton.style.display = 'none'; // Hide FAB on PIN screen
        } else if (screenId === 'dash') {
            dashScreen.classList.add('active');
            fabButton.style.display = 'flex'; // Show FAB on dashboard
        } else if (screenId === 'note') {
            noteScreen.classList.add('active');
            fabButton.style.display = 'none'; // Hide FAB on note editor
        }
    }

    // ----- PIN logic -----
    function handlePinInput(num) {
        if (num === 'clear') {
            pinEntry = pinEntry.slice(0, -1);
        } else if (num === 'ok') {
            verifyPin();
            return;
        } else if (pinEntry.length < 4) {
            pinEntry += num;
        }
        updatePinDots();
        pinError.textContent = '';
    }

    function updatePinDots() {
        pinDots.forEach((dot, i) => dot.classList.toggle('filled', i < pinEntry.length));
    }

    function verifyPin() {
        if (pinEntry.length !== 4) {
            pinError.textContent = 'Enter 4 digits';
            return;
        }
        if (!currentPin) {
            // first time: set pin
            currentPin = pinEntry;
            localStorage.setItem('dailyfocus_pin', currentPin);
            pinEntry = '';
            updatePinDots();
            showScreen('dash');
            updateUI();
            return;
        }
        if (pinEntry === currentPin) {
            pinEntry = '';
            updatePinDots();
            pinError.textContent = '';
            showScreen('dash');
            updateUI();
        } else {
            pinError.textContent = '❌ Incorrect PIN';
            pinEntry = '';
            updatePinDots();
        }
    }

    // ----- Sign Out -----
    function signOut() {
        if (confirm('Are you sure you want to sign out?')) {
            pinEntry = '';
            updatePinDots();
            pinError.textContent = 'Enter PIN';
            showScreen('pin');
        }
    }

    // ----- dark mode -----
    function applyTheme(dark) {
        document.body.classList.toggle('light', !dark);
        themeToggle.textContent = dark ? '☀️' : '🌙';
        localStorage.setItem('dailyfocus_dark', dark ? 'dark' : 'light');
    }

    // ----- init -----
    function init() {
        // apply dark mode
        const stored = localStorage.getItem('dailyfocus_dark');
        if (stored === 'light') darkMode = false;
        else darkMode = true;
        applyTheme(darkMode);

        // check pin
        if (!currentPin) {
            // first time: show pin screen with helper text
            pinError.textContent = 'Set your 4-digit PIN';
        } else {
            pinError.textContent = 'Enter PIN';
        }
        showScreen('pin');

        // update greeting
        const hour = new Date().getHours();
        let greet = 'Good morning';
        if (hour >= 12 && hour < 17) greet = 'Good afternoon';
        else if (hour >= 17) greet = 'Good evening';
        greetingText.textContent = `👋 ${greet}`;

        // event listeners
        document.querySelectorAll('.pin-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const val = this.dataset.num;
                handlePinInput(val);
            });
        });

        themeToggle.addEventListener('click', function() {
            darkMode = !darkMode;
            applyTheme(darkMode);
        });

        signOutBtn.addEventListener('click', signOut);

        fabButton.addEventListener('click', function() {
            // open note editor with current tasks
            const tasks = getTodayTasks();
            noteTextarea.value = tasks.map(t => t.text).join('\n');
            showScreen('note');
        });

        noteCancel.addEventListener('click', function() {
            showScreen('dash');
        });

        noteSave.addEventListener('click', function() {
            saveNoteTasks();
        });

        searchInput.addEventListener('input', renderTasks);

        // if dash is shown, update
        updateUI();
    }

    init();
})();