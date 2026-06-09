/* TimeFlow Core Application Coordinator & Orchestrator */
import { DB } from './db.js';
import { Kanban } from './components/kanban.js';
import { Matrix } from './components/matrix.js';
import { Calendar } from './components/calendar.js';
import { Pomodoro } from './components/pomodoro.js';
import { Analytics } from './components/analytics.js';

// Application State
let currentActiveView = 'dashboard';

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initRouter();
  initGlobalComponents();
  initNotificationWatcher();
  
  // Render initial page elements
  renderApp();

  // Listen for database changes to re-trigger global render
  window.addEventListener('timeflow_db_updated', () => {
    renderApp();
  });
  
  // Listen for notifications update
  window.addEventListener('timeflow_notifications_updated', () => {
    renderNotificationsDropdown();
  });
});

// --- Theme Settings ---
function initTheme() {
  const settings = DB.getSettings();
  const themeToggle = document.getElementById('theme-toggle-btn');
  const themeText = document.getElementById('theme-text');
  
  // Apply saved theme
  document.documentElement.setAttribute('data-theme', settings.theme);
  if (themeText) themeText.textContent = settings.theme === 'dark' ? 'Light Mode' : 'Dark Mode';

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme');
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      
      document.documentElement.setAttribute('data-theme', newTheme);
      if (themeText) themeText.textContent = newTheme === 'dark' ? 'Light Mode' : 'Dark Mode';
      
      // Save theme setting
      settings.theme = newTheme;
      DB.saveSettings(settings);
      
      // Re-render analytics as charts need styling shifts on theme change
      if (currentActiveView === 'analytics') {
        Analytics.render();
      }
    });
  }
}

// --- View Router ---
function initRouter() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetView = item.dataset.view;
      if (targetView) {
        navigateTo(targetView);
      }
    });
  });

  // Enable navigation links inside preview cards (e.g. Matrix preview card)
  document.querySelectorAll('[data-go-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetView = btn.dataset.goView;
      if (targetView) {
        navigateTo(targetView);
      }
    });
  });

  // Mobile drawer handling
  const menuBtn = document.getElementById('mobile-menu-toggle');
  const sidebar = document.getElementById('app-sidebar');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      sidebar.classList.toggle('active');
    });

    document.addEventListener('click', (e) => {
      if (sidebar.classList.contains('active') && !sidebar.contains(e.target) && e.target !== menuBtn) {
        sidebar.classList.remove('active');
      }
    });
  }
}

function navigateTo(viewName) {
  currentActiveView = viewName;
  
  // Update Active Side Panel buttons
  document.querySelectorAll('.nav-item').forEach(btn => {
    if (btn.dataset.view === viewName) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Toggle View Panes
  document.querySelectorAll('.view-pane').forEach(pane => {
    if (pane.id === `view-${viewName}`) {
      pane.classList.add('active');
    } else {
      pane.classList.remove('active');
    }
  });

  // Close mobile sidebar if open
  const sidebar = document.getElementById('app-sidebar');
  if (sidebar) sidebar.classList.remove('active');

  // Trigger subcomponent render
  renderCurrentView();
}

function renderCurrentView() {
  switch (currentActiveView) {
    case 'dashboard':
      renderDashboard();
      break;
    case 'kanban':
      Kanban.render();
      break;
    case 'matrix':
      Matrix.render();
      break;
    case 'calendar':
      Calendar.render();
      break;
    case 'analytics':
      Analytics.render();
      break;
  }
}

// --- Global Modals, Captures & Notifications ---
function initGlobalComponents() {
  // Initialize subcomponents
  Kanban.init(openTaskModal);
  Matrix.init(openTaskModal);
  Calendar.init(openTaskModal);
  Pomodoro.init();
  Analytics.init();

  // Header quick capture task creator
  const quickInput = document.getElementById('quick-capture-input');
  if (quickInput) {
    quickInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && quickInput.value.trim() !== '') {
        const title = quickInput.value.trim();
        
        // Default task settings for quick capture
        DB.addTask({
          title,
          desc: 'Captured via Quick Add.',
          importance: 'important',
          urgency: 'urgent', // default Q1
          status: 'todo'
        });

        quickInput.value = '';
        playAudioNotification('audio-click');
      }
    });
  }

  // Global "Add Task" button header click
  const globalAddBtn = document.getElementById('global-add-task-btn');
  if (globalAddBtn) {
    globalAddBtn.addEventListener('click', () => {
      openTaskModal({});
    });
  }

  // Task Modal CRUD setup
  const taskModal = document.getElementById('task-modal');
  const taskForm = document.getElementById('task-form');
  const closeBtn = document.getElementById('modal-close-btn');
  const cancelBtn = document.getElementById('task-cancel-btn');
  const deleteBtn = document.getElementById('task-delete-btn');

  function closeModal() {
    if (taskModal) taskModal.classList.remove('active');
    taskForm.reset();
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);
  
  if (taskModal) {
    taskModal.addEventListener('click', (e) => {
      if (e.target === taskModal) closeModal();
    });
  }

  if (taskForm) {
    taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const id = document.getElementById('task-form-id').value;
      const title = document.getElementById('task-title').value.trim();
      const desc = document.getElementById('task-desc').value.trim();
      const dueDate = document.getElementById('task-due-date').value;
      const dueTime = document.getElementById('task-due-time').value;
      const importance = document.getElementById('task-importance').value;
      const urgency = document.getElementById('task-urgency').value;
      const status = document.getElementById('task-status').value;
      const estimate = parseInt(document.getElementById('task-estimate').value) || 1;

      const taskData = { title, desc, dueDate, dueTime, importance, urgency, status, estimate };

      if (id) {
        // Edit Mode
        taskData.id = id;
        
        // Maintain existing stats logs on merge
        const existingTasks = DB.getTasks();
        const existing = existingTasks.find(t => t.id === id);
        if (existing) {
          taskData.actual = existing.actual;
          taskData.created = existing.created;
          taskData.completed = existing.completed;
        }

        DB.updateTask(taskData);
      } else {
        // Create Mode
        DB.addTask(taskData);
      }

      closeModal();
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener('click', () => {
      const id = document.getElementById('task-form-id').value;
      if (id && confirm('Are you sure you want to delete this task?')) {
        DB.deleteTask(id);
        closeModal();
      }
    });
  }

  // Keyboard shortcut keys: Alt + N to add task
  document.addEventListener('keydown', (e) => {
    if (e.altKey && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      openTaskModal({});
    }
  });

  // Notification panel dropdown toggle
  const bellBtn = document.getElementById('notifications-bell-btn');
  const bellMenu = document.getElementById('notifications-dropdown-menu');
  const clearNotifBtn = document.getElementById('clear-notifications-btn');

  if (bellBtn && bellMenu) {
    bellBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bellMenu.classList.toggle('active');
      
      if (bellMenu.classList.contains('active')) {
        DB.markNotificationsAsRead();
        renderNotificationsDropdown();
      }
    });

    document.addEventListener('click', (e) => {
      if (bellMenu.classList.contains('active') && !bellMenu.contains(e.target) && e.target !== bellBtn) {
        bellMenu.classList.remove('active');
      }
    });
  }

  if (clearNotifBtn) {
    clearNotifBtn.addEventListener('click', () => {
      DB.clearNotifications();
    });
  }
}

// Modal Form Trigger
function openTaskModal(prefilledData = {}) {
  const modal = document.getElementById('task-modal');
  const form = document.getElementById('task-form');
  const titleEl = document.getElementById('modal-title');
  const submitBtn = document.getElementById('task-submit-btn');
  const deleteBtn = document.getElementById('task-delete-btn');

  if (!modal || !form) return;

  // Reset fields
  form.reset();
  
  const idField = document.getElementById('task-form-id');
  const titleField = document.getElementById('task-title');
  const descField = document.getElementById('task-desc');
  const dueDateField = document.getElementById('task-due-date');
  const dueTimeField = document.getElementById('task-due-time');
  const importanceField = document.getElementById('task-importance');
  const urgencyField = document.getElementById('task-urgency');
  const statusField = document.getElementById('task-status');
  const estimateField = document.getElementById('task-estimate');

  if (prefilledData.id) {
    // Edit Form
    titleEl.textContent = 'Edit Task Details';
    submitBtn.textContent = 'Update Task';
    if (deleteBtn) deleteBtn.style.display = 'block';

    idField.value = prefilledData.id;
    titleField.value = prefilledData.title || '';
    descField.value = prefilledData.desc || '';
    dueDateField.value = prefilledData.dueDate || '';
    dueTimeField.value = prefilledData.dueTime || '';
    importanceField.value = prefilledData.importance || 'important';
    urgencyField.value = prefilledData.urgency || 'urgent';
    statusField.value = prefilledData.status || 'todo';
    estimateField.value = prefilledData.estimate || 1;
  } else {
    // New Form
    titleEl.textContent = 'Create New Task';
    submitBtn.textContent = 'Create Task';
    if (deleteBtn) deleteBtn.style.display = 'none';

    idField.value = '';
    dueDateField.value = prefilledData.dueDate || '';
    dueTimeField.value = prefilledData.dueTime || '';
    statusField.value = prefilledData.status || 'todo';
    importanceField.value = prefilledData.importance || 'important';
    urgencyField.value = prefilledData.urgency || 'urgent';
    estimateField.value = 1;
  }

  modal.classList.add('active');
  titleField.focus();
}

// --- Notification Bell Dropdown ---
function renderNotificationsDropdown() {
  const container = document.getElementById('notifications-list-container');
  const badge = document.getElementById('notification-badge');
  if (!container) return;

  const notifs = DB.getNotifications();
  const unreadCount = notifs.filter(n => !n.read).length;

  // Update badge UI
  if (badge) {
    if (unreadCount > 0) {
      badge.textContent = unreadCount;
      badge.style.display = 'flex';
    } else {
      badge.style.display = 'none';
    }
  }

  container.innerHTML = '';
  
  if (notifs.length === 0) {
    container.innerHTML = `
      <div class="empty-state">No new notifications. All clear!</div>
    `;
    return;
  }

  notifs.forEach(n => {
    const item = document.createElement('div');
    item.className = 'notification-item';
    
    let iconHTML = '<i data-lucide="info"></i>';
    let iconClass = 'info';
    if (n.type === 'warning') {
      iconHTML = '<i data-lucide="alert-triangle"></i>';
      iconClass = 'warning';
    } else if (n.type === 'alert') {
      iconHTML = '<i data-lucide="bell-ring"></i>';
      iconClass = 'alert';
    }

    const timeLabel = formatRelativeTime(new Date(n.timestamp));

    item.innerHTML = `
      <div class="notification-icon ${iconClass}">
        ${iconHTML}
      </div>
      <div class="notification-content">
        <span class="notification-title">${escapeHTML(n.title)}</span>
        <span class="notification-desc">${escapeHTML(n.desc)}</span>
        <span class="notification-time">${timeLabel}</span>
      </div>
    `;

    container.appendChild(item);
  });

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// --- Dashboard View Rendering ---
function renderDashboard() {
  // 1. Date Greeting
  const dateGreeting = document.getElementById('dashboard-date-greeting');
  if (dateGreeting) {
    const hour = new Date().getHours();
    let greeting = "Good evening";
    if (hour < 12) greeting = "Good morning";
    else if (hour < 17) greeting = "Good afternoon";

    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });
    dateGreeting.textContent = `${greeting}. Today is ${dateStr}.`;
  }

  // 2. Metrics Summaries
  const metrics = DB.calculateMetrics();
  
  const compEl = document.getElementById('mini-stat-completion');
  const nearDeadEl = document.getElementById('mini-stat-near-deadline');
  
  const totalCreatedEl = document.getElementById('stats-total-created');
  const totalCompEl = document.getElementById('stats-total-completed');
  const totalPendEl = document.getElementById('stats-total-pending');
  const focusMinsEl = document.getElementById('stats-focus-minutes');

  if (compEl) compEl.textContent = `${metrics.completionRate}%`;
  if (nearDeadEl) nearDeadEl.textContent = metrics.nearDeadlineCount;
  
  if (totalCreatedEl) totalCreatedEl.textContent = metrics.totalCreated;
  if (totalCompEl) totalCompEl.textContent = metrics.totalCompleted;
  if (totalPendEl) totalPendEl.textContent = metrics.totalPending;
  if (focusMinsEl) focusMinsEl.textContent = metrics.focusHoursFormatted;

  // 3. Matrix Preview Counts
  const tasks = DB.getTasks();
  let q1 = 0, q2 = 0, q3 = 0, q4 = 0;
  
  tasks.forEach(t => {
    if (t.status === 'completed') return;
    if (t.importance === 'important' && t.urgency === 'urgent') q1++;
    else if (t.importance === 'important') q2++;
    else if (t.urgency === 'urgent') q3++;
    else q4++;
  });

  const matrixCounts = {
    'matrix-count-q1': q1,
    'matrix-count-q2': q2,
    'matrix-count-q3': q3,
    'matrix-count-q4': q4
  };

  Object.entries(matrixCounts).forEach(([id, count]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  });

  // 4. Focus Tasks List (Dashboard Center List - Urgent & Important first)
  const focusListEl = document.getElementById('dashboard-focus-list');
  if (focusListEl) {
    focusListEl.innerHTML = '';
    
    // Sort tasks: Q1 first, then Q2, then Q3, only active
    const activeTasks = tasks.filter(t => t.status !== 'completed');
    activeTasks.sort((a, b) => {
      const score = (t) => {
        if (t.importance === 'important' && t.urgency === 'urgent') return 4;
        if (t.importance === 'important') return 3;
        if (t.urgency === 'urgent') return 2;
        return 1;
      };
      return score(b) - score(a);
    });

    const focusCountEl = document.getElementById('focus-completed-count');
    if (focusCountEl) {
      const totalCount = activeTasks.length + tasks.filter(t => t.status === 'completed').length;
      const completedCount = tasks.filter(t => t.status === 'completed').length;
      focusCountEl.textContent = `${completedCount}/${totalCount} Completed`;
    }

    if (activeTasks.length === 0) {
      focusListEl.innerHTML = `
        <div class="empty-state py-4">
          <i data-lucide="check-circle-2" class="empty-icon"></i>
          <p>Your path is clear! Add or schedule tasks to get started.</p>
        </div>
      `;
    } else {
      // Show top 4 key focus tasks
      activeTasks.slice(0, 4).forEach(task => {
        const item = document.createElement('div');
        item.className = 'task-item';

        let dateHTML = '';
        if (task.dueDate) {
          const isOverdue = new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime() < Date.now();
          const nowTime = new Date().getTime();
          const diffHrs = (new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime() - nowTime) / (1000 * 60 * 60);
          const isImminent = diffHrs > 0 && diffHrs <= 12;

          let badgeClass = '';
          if (isOverdue) badgeClass = 'overdue';
          else if (isImminent) badgeClass = 'imminent';

          dateHTML = `
            <span class="task-due-indicator ${badgeClass}">
              <i data-lucide="calendar"></i>
              <span>${task.dueDate.slice(5)} ${task.dueTime || ''}</span>
            </span>
          `;
        }

        let priorityBadgeClass = 'badge-grey';
        if (task.importance === 'important' && task.urgency === 'urgent') priorityBadgeClass = 'badge-red';
        else if (task.importance === 'important') priorityBadgeClass = 'badge-orange';
        else if (task.urgency === 'urgent') priorityBadgeClass = 'badge-blue';

        const priorityText = task.importance === 'important' && task.urgency === 'urgent' ? 'Q1' : 
                             task.importance === 'important' ? 'Q2' : 
                             task.urgency === 'urgent' ? 'Q3' : 'Q4';

        item.innerHTML = `
          <div class="task-item-left">
            <label class="task-checkbox-container">
              <input type="checkbox" class="task-status-chk">
              <span class="checkmark"></span>
            </label>
            <div class="task-details">
              <span class="task-title-text">${escapeHTML(task.title)}</span>
              <div class="task-meta-info">
                <span class="task-badge-priority ${priorityBadgeClass}">${priorityText}</span>
                ${dateHTML}
                <span class="task-pomo-count">
                  <i data-lucide="timer"></i>
                  <span>${task.actual}/${task.estimate}</span>
                </span>
              </div>
            </div>
          </div>
          <div class="task-item-right">
            <button class="btn-icon pomo-play-task-btn" title="Focus on task">
              <i data-lucide="play" style="width:12px;height:12px;color:var(--cyan);"></i>
            </button>
            <button class="btn-icon edit-task-item-btn" title="Edit details">
              <i data-lucide="edit-3" style="width:12px;height:12px;"></i>
            </button>
          </div>
        `;

        item.querySelector('.task-status-chk').addEventListener('change', () => {
          task.status = 'completed';
          DB.updateTask(task);
        });

        item.querySelector('.edit-task-item-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          openTaskModal(task);
        });

        item.querySelector('.pomo-play-task-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          const event = new CustomEvent('timeflow_start_task_timer', { detail: { taskId: task.id } });
          window.dispatchEvent(event);
        });

        focusListEl.appendChild(item);
      });
    }
  }

  // 5. Urgent Reminders Widget
  const remindersEl = document.getElementById('dashboard-reminders-list');
  if (remindersEl) {
    remindersEl.innerHTML = '';
    
    // Find active tasks due in the next 36 hours
    const urgentTasks = tasks.filter(t => {
      if (t.status === 'completed' || !t.dueDate) return false;
      const deadline = new Date(`${t.dueDate}T${t.dueTime || '23:59'}:00`).getTime();
      const diffMs = deadline - Date.now();
      const diffHrs = diffMs / (1000 * 60 * 60);
      return diffHrs >= -24 && diffHrs <= 36; // Show slightly overdue and upcoming tasks
    });

    // Sort by most urgent
    urgentTasks.sort((a, b) => {
      const tA = new Date(`${a.dueDate}T${a.dueTime || '23:59'}:00`).getTime();
      const tB = new Date(`${b.dueDate}T${b.dueTime || '23:59'}:00`).getTime();
      return tA - tB;
    });

    if (urgentTasks.length === 0) {
      remindersEl.innerHTML = `
        <div class="empty-state py-2">
          <p>No urgent deadlines approaching. Nice job staying ahead!</p>
        </div>
      `;
    } else {
      urgentTasks.slice(0, 3).forEach(task => {
        const deadline = new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`);
        const isOverdue = deadline.getTime() < Date.now();
        const diffHrs = (deadline.getTime() - Date.now()) / (1000 * 60 * 60);

        let timeLabel = '';
        if (isOverdue) {
          timeLabel = `Overdue by ${Math.abs(Math.round(diffHrs))} hrs`;
        } else if (diffHrs < 1) {
          timeLabel = `Due in ${Math.round(diffHrs * 60)} mins!`;
        } else {
          timeLabel = `Due in ${Math.round(diffHrs)} hrs`;
        }

        const alertBlock = document.createElement('div');
        alertBlock.className = 'procrastination-alert';
        alertBlock.innerHTML = `
          <i data-lucide="alert-triangle"></i>
          <div>
            <strong>${escapeHTML(task.title)}</strong>
            <div class="text-muted mt-1" style="font-size:10px;color:var(--color-red);font-weight:600;">${timeLabel}</div>
          </div>
        `;

        alertBlock.addEventListener('click', () => {
          openTaskModal(task);
        });

        remindersEl.appendChild(alertBlock);
      });
    }
  }

  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// --- Notification Checker Routine ---
function initNotificationWatcher() {
  // Ask for permission for desktop notifications on startup
  if ('Notification' in window && Notification.permission === 'default') {
    setTimeout(() => {
      Notification.requestPermission();
    }, 5000);
  }

  // Check deadlines every 60 seconds
  setInterval(checkDeadlines, 60000);
  // Also run immediately
  checkDeadlines();
}

const deadlineWarningsTriggered = new Set();

function checkDeadlines() {
  const tasks = DB.getTasks();
  const now = Date.now();

  tasks.forEach(task => {
    if (task.status !== 'completed' && task.dueDate) {
      const deadline = new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime();
      const diffMs = deadline - now;
      const diffHours = diffMs / (1000 * 60 * 60);

      // Warning when task is due in less than 2 hours
      if (diffHours > 0 && diffHours <= 2) {
        const warningKey = `${task.id}-2h-warning`;
        if (!deadlineWarningsTriggered.has(warningKey)) {
          deadlineWarningsTriggered.add(warningKey);
          
          const title = 'Last-Minute Warning!';
          const desc = `"${task.title}" is due in less than 2 hours. Start a focus flow!`;
          
          DB.addNotification(title, desc, 'warning');
          playAudioNotification('audio-alarm');
        }
      }
      
      // Warning when task is overdue
      if (diffHours < 0 && Math.abs(diffHours) < 1) { // within 1 hour after deadline
        const overdueKey = `${task.id}-overdue-warning`;
        if (!deadlineWarningsTriggered.has(overdueKey)) {
          deadlineWarningsTriggered.add(overdueKey);
          
          const title = 'Task Overdue!';
          const desc = `"${task.title}" has passed its scheduled deadline.`;
          
          DB.addNotification(title, desc, 'warning');
          playAudioNotification('audio-alarm');
        }
      }
    }
  });
}

function playAudioNotification(elementId) {
  const audio = document.getElementById(elementId);
  if (audio) {
    audio.play().catch(() => {});
  }
}

// --- General App Elements Rendering ---
function renderApp() {
  renderCurrentView();
  renderNotificationsDropdown();
}

// Format Relative Time Utility
function formatRelativeTime(date) {
  const diffMs = Date.now() - date.getTime();
  const diffSecs = Math.round(diffMs / 1000);
  const diffMins = Math.round(diffSecs / 60);
  const diffHours = Math.round(diffMins / 60);
  
  if (diffSecs < 60) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  
  return date.toLocaleDateString();
}

function escapeHTML(str) {
  if (!str) return '';
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}
