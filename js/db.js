/* TimeFlow LocalStorage Database Interface Layer */

const LOCAL_STORAGE_KEYS = {
  TASKS: 'timeflow_tasks',
  SESSIONS: 'timeflow_focus_sessions',
  SETTINGS: 'timeflow_settings',
  NOTIFICATIONS: 'timeflow_notifications'
};

// Seed Mock Data Helper
function seedMockData() {
  const tasksExist = localStorage.getItem(LOCAL_STORAGE_KEYS.TASKS);
  if (tasksExist) return;

  const now = new Date();
  
  // Helper to get relative date
  const relativeDate = (daysOffset, hours = 12, minutes = 0) => {
    const d = new Date();
    d.setDate(now.getDate() + daysOffset);
    d.setHours(hours, minutes, 0, 0);
    return d;
  };

  const initialTasks = [
    {
      id: 'task-1',
      title: 'Prepare Project Presentation Slides',
      desc: 'Create high-fidelity visual slides highlighting core milestones and system architecture design.',
      dueDate: relativeDate(0, now.getHours() + 2, 0).toISOString().split('T')[0],
      dueTime: relativeDate(0, now.getHours() + 2, 0).toTimeString().split(' ')[0].slice(0, 5),
      importance: 'important',
      urgency: 'urgent',
      status: 'in-progress',
      estimate: 3,
      actual: 1,
      created: relativeDate(-1, 9, 0).toISOString(),
      completed: null
    },
    {
      id: 'task-2',
      title: 'Plan Weekly Team Dinner Agenda',
      desc: 'Book a table and finalize the discussion themes for the upcoming casual team dinner.',
      dueDate: relativeDate(3, 19, 0).toISOString().split('T')[0],
      dueTime: '19:00',
      importance: 'important',
      urgency: 'not-urgent',
      status: 'todo',
      estimate: 1,
      actual: 0,
      created: relativeDate(-2, 10, 0).toISOString(),
      completed: null
    },
    {
      id: 'task-3',
      title: 'Review Pending Code Pull Requests',
      desc: 'Verify frontend integration logs and complete peer review comments on Git branch.',
      dueDate: relativeDate(0, now.getHours() + 6, 0).toISOString().split('T')[0],
      dueTime: relativeDate(0, now.getHours() + 6, 0).toTimeString().split(' ')[0].slice(0, 5),
      importance: 'not-important',
      urgency: 'urgent',
      status: 'review',
      estimate: 2,
      actual: 1,
      created: relativeDate(-1, 14, 0).toISOString(),
      completed: null
    },
    {
      id: 'task-4',
      title: 'Brainstorm App UI Animations',
      desc: 'Look for modern hover effect transitions and micro-interactions on Dribbble/Codepen.',
      dueDate: relativeDate(5, 17, 30).toISOString().split('T')[0],
      dueTime: '17:30',
      importance: 'not-important',
      urgency: 'not-urgent',
      status: 'todo',
      estimate: 2,
      actual: 0,
      created: relativeDate(0, 8, 0).toISOString(),
      completed: null
    },
    {
      id: 'task-5',
      title: 'Initialize Git & GitHub Repository',
      desc: 'Create local files, check SSH key verification, and link git repository origin.',
      dueDate: relativeDate(-1, 15, 0).toISOString().split('T')[0],
      dueTime: '15:00',
      importance: 'important',
      urgency: 'urgent',
      status: 'completed',
      estimate: 1,
      actual: 1,
      created: relativeDate(-2, 11, 0).toISOString(),
      completed: relativeDate(-1, 14, 30).toISOString()
    },
    {
      id: 'task-6',
      title: 'Submit Weekly Timesheet Log',
      desc: 'Record hours completed for clients and report to coordinator.',
      dueDate: relativeDate(-2, 18, 0).toISOString().split('T')[0],
      dueTime: '18:00',
      importance: 'important',
      urgency: 'urgent',
      status: 'completed',
      estimate: 1,
      actual: 1,
      created: relativeDate(-3, 9, 0).toISOString(),
      completed: relativeDate(-2, 17, 45).toISOString() // completed just before deadline
    }
  ];

  // Seed Focus Sessions (7-day history)
  const initialSessions = [];
  const focusMinutesPerDay = [150, 90, 180, 45, 120, 200, 75]; // Last 7 days, index 6 = today
  
  for (let i = 0; i < 7; i++) {
    const dayDate = relativeDate(-6 + i, 14, 0);
    const mins = focusMinutesPerDay[i];
    
    // Split into ~25 min intervals
    let remainingMins = mins;
    let sessIdx = 1;
    while (remainingMins > 0) {
      const sessDuration = Math.min(25, remainingMins);
      initialSessions.push({
        id: `session-${i}-${sessIdx}`,
        taskId: i % 2 === 0 ? 'task-1' : 'task-3',
        startTime: new Date(dayDate.getTime() - (remainingMins * 60 * 1000)).toISOString(),
        duration: sessDuration,
        completed: true
      });
      remainingMins -= sessDuration;
      sessIdx++;
    }
  }

  // Seed notifications
  const initialNotifications = [
    {
      id: 'notif-1',
      title: 'Procrastination Warning',
      desc: '"Prepare Project Presentation Slides" is due in less than 2 hours!',
      type: 'warning',
      timestamp: new Date().toISOString(),
      read: false
    }
  ];

  const initialSettings = {
    theme: 'dark',
    pomodoroTime: 25,
    shortBreakTime: 5,
    longBreakTime: 15,
    longBreakInterval: 4,
    desktopNotifications: false
  };

  localStorage.setItem(LOCAL_STORAGE_KEYS.TASKS, JSON.stringify(initialTasks));
  localStorage.setItem(LOCAL_STORAGE_KEYS.SESSIONS, JSON.stringify(initialSessions));
  localStorage.setItem(LOCAL_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(initialNotifications));
  localStorage.setItem(LOCAL_STORAGE_KEYS.SETTINGS, JSON.stringify(initialSettings));
}

// Perform seed operation
seedMockData();

// DB Methods Wrapper
export const DB = {
  // --- Tasks CRUD ---
  getTasks() {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.TASKS)) || [];
  },

  saveTasks(tasks) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.TASKS, JSON.stringify(tasks));
    window.dispatchEvent(new Event('timeflow_db_updated'));
  },

  addTask(taskData) {
    const tasks = this.getTasks();
    const newTask = {
      id: 'task-' + Date.now(),
      title: taskData.title,
      desc: taskData.desc || '',
      dueDate: taskData.dueDate || '',
      dueTime: taskData.dueTime || '',
      importance: taskData.importance || 'important',
      urgency: taskData.urgency || 'urgent',
      status: taskData.status || 'todo',
      estimate: parseInt(taskData.estimate) || 1,
      actual: parseInt(taskData.actual) || 0,
      created: new Date().toISOString(),
      completed: null
    };
    tasks.push(newTask);
    this.saveTasks(tasks);
    return newTask;
  },

  updateTask(updatedTask) {
    const tasks = this.getTasks();
    const index = tasks.findIndex(t => t.id === updatedTask.id);
    if (index !== -1) {
      // Set completed date if status is transition to completed
      if (updatedTask.status === 'completed' && tasks[index].status !== 'completed') {
        updatedTask.completed = new Date().toISOString();
      } else if (updatedTask.status !== 'completed') {
        updatedTask.completed = null;
      }
      
      tasks[index] = { ...tasks[index], ...updatedTask };
      this.saveTasks(tasks);
      return tasks[index];
    }
    return null;
  },

  deleteTask(taskId) {
    let tasks = this.getTasks();
    tasks = tasks.filter(t => t.id !== taskId);
    this.saveTasks(tasks);
  },

  // --- Focus Sessions ---
  getSessions() {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.SESSIONS)) || [];
  },

  saveSessions(sessions) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.SESSIONS, JSON.stringify(sessions));
    window.dispatchEvent(new Event('timeflow_db_updated'));
  },

  addFocusSession(taskId, durationMins) {
    const sessions = this.getSessions();
    const newSession = {
      id: 'session-' + Date.now(),
      taskId: taskId || null,
      startTime: new Date().toISOString(),
      duration: durationMins,
      completed: true
    };
    sessions.push(newSession);
    this.saveSessions(sessions);

    // Update actual Pomodoros on task if linked
    if (taskId) {
      const tasks = this.getTasks();
      const taskIndex = tasks.findIndex(t => t.id === taskId);
      if (taskIndex !== -1) {
        tasks[taskIndex].actual = (tasks[taskIndex].actual || 0) + 1;
        this.saveTasks(tasks);
      }
    }
    return newSession;
  },

  // --- Notifications ---
  getNotifications() {
    return JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.NOTIFICATIONS)) || [];
  },

  saveNotifications(notifs) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(notifs));
    window.dispatchEvent(new Event('timeflow_notifications_updated'));
  },

  addNotification(title, desc, type = 'warning') {
    const notifs = this.getNotifications();
    const newNotif = {
      id: 'notif-' + Date.now(),
      title,
      desc,
      type,
      timestamp: new Date().toISOString(),
      read: false
    };
    notifs.unshift(newNotif); // latest first
    this.saveNotifications(notifs);
    return newNotif;
  },

  markNotificationsAsRead() {
    const notifs = this.getNotifications();
    notifs.forEach(n => n.read = true);
    this.saveNotifications(notifs);
  },

  clearNotifications() {
    this.saveNotifications([]);
  },

  // --- Settings ---
  getSettings() {
    const defaults = {
      theme: 'dark',
      pomodoroTime: 25,
      shortBreakTime: 5,
      longBreakTime: 15,
      longBreakInterval: 4,
      desktopNotifications: false
    };
    const stored = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEYS.SETTINGS));
    return stored ? { ...defaults, ...stored } : defaults;
  },

  saveSettings(settings) {
    localStorage.setItem(LOCAL_STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  },

  // --- Analytics & Statistics Calculations ---
  calculateMetrics() {
    const tasks = this.getTasks();
    const sessions = this.getSessions();

    const totalCreated = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed');
    const totalCompleted = completedTasks.length;
    const totalPending = totalCreated - totalCompleted;
    
    // Completion rate
    const completionRate = totalCreated > 0 ? Math.round((totalCompleted / totalCreated) * 100) : 0;

    // Focus hours
    const totalFocusMinutes = sessions.reduce((acc, s) => acc + (s.duration || 0), 0);
    const focusHoursFormatted = (totalFocusMinutes / 60).toFixed(1) + 'h';

    // Calculate Last-minute Index (Procrastination Index)
    // Percentage of completed tasks that were finished within 12 hours of their deadline
    let completedWithDeadlinesCount = 0;
    let procrastinatedCompletionCount = 0;

    completedTasks.forEach(task => {
      if (task.dueDate) {
        completedWithDeadlinesCount++;
        const deadlineDateStr = `${task.dueDate}T${task.dueTime || '23:59'}:00`;
        const deadlineTime = new Date(deadlineDateStr).getTime();
        const completedTime = new Date(task.completed).getTime();

        // Calculate hours before deadline task was completed
        const diffMs = deadlineTime - completedTime;
        const diffHours = diffMs / (1000 * 60 * 60);

        // If completed in last 12 hours or completed after deadline (overdue completion)
        if (diffHours <= 12) {
          procrastinatedCompletionCount++;
        }
      }
    });

    const procrastinationIndex = completedWithDeadlinesCount > 0 
      ? Math.round((procrastinatedCompletionCount / completedWithDeadlinesCount) * 100) 
      : 0;

    // Near deadline count (tasks that are pending, have a deadline, and deadline is within next 24 hours)
    let nearDeadlineCount = 0;
    const nowTime = new Date().getTime();
    
    tasks.forEach(task => {
      if (task.status !== 'completed' && task.dueDate) {
        const deadlineDateStr = `${task.dueDate}T${task.dueTime || '23:59'}:00`;
        const deadlineTime = new Date(deadlineDateStr).getTime();
        
        const diffMs = deadlineTime - nowTime;
        const diffHours = diffMs / (1000 * 60 * 60);
        
        // Between 0 and 24 hours
        if (diffHours >= 0 && diffHours <= 24) {
          nearDeadlineCount++;
        }
      }
    });

    return {
      totalCreated,
      totalCompleted,
      totalPending,
      completionRate,
      totalFocusMinutes,
      focusHoursFormatted,
      procrastinationIndex,
      nearDeadlineCount
    };
  }
};
