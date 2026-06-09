/* TimeFlow Pomodoro Focus Timer Component */
import { DB } from '../db.js';

export const Pomodoro = {
  // Timer States
  timerInterval: null,
  durationSeconds: 25 * 60,
  maxDurationSeconds: 25 * 60,
  isRunning: false,
  mode: 'work', // 'work' | 'break' | 'long-break'
  completedWorkSessions: 0,
  activeTaskId: null,

  // Audio References
  audioTicking: null,
  audioAlarm: null,

  init() {
    this.audioTicking = document.getElementById('audio-ticking');
    this.audioAlarm = document.getElementById('audio-alarm');

    // Preload audio and adjust volume
    if (this.audioTicking) this.audioTicking.volume = 0.08;
    if (this.audioAlarm) this.audioAlarm.volume = 0.35;

    this.loadSettings();
    this.setupEventListeners();
    this.updateDisplay();
  },

  loadSettings() {
    const settings = DB.getSettings();
    const workMinutes = settings.pomodoroTime || 25;
    
    if (this.mode === 'work') {
      this.durationSeconds = workMinutes * 60;
      this.maxDurationSeconds = workMinutes * 60;
    } else if (this.mode === 'break') {
      const breakMinutes = settings.shortBreakTime || 5;
      this.durationSeconds = breakMinutes * 60;
      this.maxDurationSeconds = breakMinutes * 60;
    } else {
      const longBreakMins = settings.longBreakTime || 15;
      this.durationSeconds = longBreakMins * 60;
      this.maxDurationSeconds = longBreakMins * 60;
    }
  },

  setupEventListeners() {
    const toggleBtn = document.getElementById('pomo-toggle-btn');
    const skipBtn = document.getElementById('pomo-skip-btn');
    const resetBtn = document.getElementById('pomo-reset-btn');

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggleTimer());
    }

    if (skipBtn) {
      skipBtn.addEventListener('click', () => this.skipSession());
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => this.resetTimer());
    }

    // Global listener to link a task
    window.addEventListener('timeflow_start_task_timer', (e) => {
      const { taskId } = e.detail;
      this.linkTask(taskId);
      
      // Auto-start timer if not already running
      if (!this.isRunning) {
        this.startTimer();
      }
      
      // Jump to dashboard where active task details are prominent
      const navDashboard = document.getElementById('nav-dashboard');
      if (navDashboard) navDashboard.click();
    });
    
    // Listen for database changes to update the active task details (e.g. if deleted or completed)
    window.addEventListener('timeflow_db_updated', () => {
      this.updateActiveTaskDisplay();
    });
  },

  toggleTimer() {
    if (this.isRunning) {
      this.pauseTimer();
    } else {
      this.startTimer();
    }
  },

  startTimer() {
    if (this.isRunning) return;

    this.isRunning = true;
    
    // Start ticking sound loop
    if (this.audioTicking && this.mode === 'work') {
      this.audioTicking.play().catch(() => {});
    }

    // Toggle button UI icon
    const playIcon = document.getElementById('pomo-play-icon');
    if (playIcon && window.lucide) {
      playIcon.setAttribute('data-lucide', 'pause');
      window.lucide.createIcons();
    }

    this.timerInterval = setInterval(() => {
      this.durationSeconds--;
      
      if (this.durationSeconds <= 0) {
        this.handleSessionComplete();
      } else {
        this.updateDisplay();
      }
    }, 1000);
  },

  pauseTimer() {
    if (!this.isRunning) return;

    this.isRunning = false;
    clearInterval(this.timerInterval);

    // Pause ticking sound
    if (this.audioTicking) {
      this.audioTicking.pause();
    }

    // Toggle button UI icon
    const playIcon = document.getElementById('pomo-play-icon');
    if (playIcon && window.lucide) {
      playIcon.setAttribute('data-lucide', 'play');
      window.lucide.createIcons();
    }
  },

  resetTimer() {
    this.pauseTimer();
    this.loadSettings();
    this.updateDisplay();
  },

  skipSession() {
    this.pauseTimer();
    this.transitionMode();
  },

  handleSessionComplete() {
    this.pauseTimer();
    
    // Play Alarm
    if (this.audioAlarm) {
      this.audioAlarm.play().catch(() => {});
    }

    // System Push Notification
    this.triggerNotification();

    // Log focus session if mode was 'work'
    if (this.mode === 'work') {
      const settings = DB.getSettings();
      const minutesCompleted = settings.pomodoroTime || 25;
      
      DB.addFocusSession(this.activeTaskId, minutesCompleted);
      this.completedWorkSessions++;
      
      // Notify database updated to recalculate insights
      window.dispatchEvent(new Event('timeflow_db_updated'));
    }

    // Transition Mode
    this.transitionMode();
  },

  transitionMode() {
    const settings = DB.getSettings();
    const intervalBeforeLongBreak = settings.longBreakInterval || 4;

    if (this.mode === 'work') {
      if (this.completedWorkSessions % intervalBeforeLongBreak === 0) {
        this.mode = 'long-break';
      } else {
        this.mode = 'break';
      }
    } else {
      this.mode = 'work';
    }

    this.loadSettings();
    this.updateDisplay();
    
    // Auto-start next session
    this.startTimer();
  },

  updateDisplay() {
    // Formatted time
    const mins = Math.floor(this.durationSeconds / 60);
    const secs = this.durationSeconds % 60;
    const timeString = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    const timerDisplay = document.getElementById('pomo-timer-display');
    if (timerDisplay) {
      timerDisplay.textContent = timeString;
    }

    // Progress bar width
    const progressEl = document.getElementById('pomo-timer-progress');
    if (progressEl) {
      const pct = (this.durationSeconds / this.maxDurationSeconds) * 100;
      progressEl.style.width = `${pct}%`;
    }

    // Mode label
    const modeBadge = document.getElementById('pomo-mode-badge');
    if (modeBadge) {
      modeBadge.textContent = this.mode === 'work' ? 'Work' : 
                               this.mode === 'break' ? 'Break' : 'Long Break';
      
      // Theme colors for badges
      modeBadge.style.backgroundColor = this.mode === 'work' ? 'rgba(139, 92, 246, 0.15)' : 'rgba(6, 182, 212, 0.15)';
      modeBadge.style.color = this.mode === 'work' ? 'var(--primary)' : 'var(--cyan)';
    }

    // Document title update to reflect timer progress
    document.title = `(${timeString}) TimeFlow`;

    this.updateActiveTaskDisplay();
  },

  linkTask(taskId) {
    this.activeTaskId = taskId;
    this.updateActiveTaskDisplay();
  },

  updateActiveTaskDisplay() {
    const activeTaskNameEl = document.getElementById('pomo-active-task-name');
    if (!activeTaskNameEl) return;

    if (!this.activeTaskId) {
      activeTaskNameEl.textContent = 'No active task';
      activeTaskNameEl.title = '';
      return;
    }

    const tasks = DB.getTasks();
    const task = tasks.find(t => t.id === this.activeTaskId);

    if (!task) {
      // Task was deleted
      this.activeTaskId = null;
      activeTaskNameEl.textContent = 'No active task';
      activeTaskNameEl.title = '';
    } else if (task.status === 'completed') {
      // Task was marked completed
      this.activeTaskId = null;
      activeTaskNameEl.textContent = 'No active task';
      activeTaskNameEl.title = '';
      
      // Stop timer if it was running
      if (this.isRunning) {
        this.pauseTimer();
      }
    } else {
      activeTaskNameEl.textContent = task.title;
      activeTaskNameEl.title = task.title;
    }
  },

  triggerNotification() {
    const title = this.mode === 'work' ? 'Work session complete!' : 'Break session complete!';
    const desc = this.mode === 'work' ? 'Great focus. Take a short rest.' : 'Ready to flow? Let\'s get back to work.';
    
    // In-app Notification
    DB.addNotification(title, desc, 'alert');

    // Desktop/Browser Push Notification
    const settings = DB.getSettings();
    if (settings.desktopNotifications && 'Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body: desc, icon: '/favicon.ico' });
    }
  }
};
