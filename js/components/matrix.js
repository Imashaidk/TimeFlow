/* TimeFlow Eisenhower Prioritization Matrix Component */
import { DB } from '../db.js';

export const Matrix = {
  init(openTaskModalCallback) {
    this.openTaskModal = openTaskModalCallback;
  },

  render() {
    const tasks = DB.getTasks();
    const quadrants = {
      q1: document.getElementById('matrix-q1-list'), // Urgent & Important
      q2: document.getElementById('matrix-q2-list'), // Important & Not Urgent
      q3: document.getElementById('matrix-q3-list'), // Urgent & Not Important
      q4: document.getElementById('matrix-q4-list')  // Not Urgent & Not Important
    };

    // Clear quadrants
    Object.values(quadrants).forEach(quad => {
      if (quad) quad.innerHTML = '';
    });

    // Sort/distribute tasks
    tasks.forEach(task => {
      let quadKey = null;

      if (task.importance === 'important' && task.urgency === 'urgent') {
        quadKey = 'q1';
      } else if (task.importance === 'important' && task.urgency === 'not-urgent') {
        quadKey = 'q2';
      } else if (task.importance === 'not-important' && task.urgency === 'urgent') {
        quadKey = 'q3';
      } else if (task.importance === 'not-important' && task.urgency === 'not-urgent') {
        quadKey = 'q4';
      }

      const container = quadrants[quadKey];
      if (!container) return;

      const item = this.createMatrixItemHTML(task);
      container.appendChild(item);
    });

    // Add empty states for empty quadrants
    const quadrantLabels = {
      q1: 'Do first. Urgent & Important tasks.',
      q2: 'Schedule. Important, not urgent tasks.',
      q3: 'Delegate or do quickly. Urgent but not important.',
      q4: 'Eliminate or do last. Not urgent, not important.'
    };

    Object.keys(quadrants).forEach(key => {
      const container = quadrants[key];
      if (container && container.children.length === 0) {
        container.innerHTML = `
          <div class="empty-state py-2">
            <p style="font-size:11px;opacity:0.75;">${quadrantLabels[key]}</p>
          </div>
        `;
      }
    });

    // Reinitialize Lucide Icons for dynamic content
    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  createMatrixItemHTML(task) {
    const item = document.createElement('div');
    item.className = `task-item ${task.status === 'completed' ? 'completed' : ''}`;
    item.dataset.id = task.id;

    // Time/Date alerts
    let dateHTML = '';
    if (task.dueDate) {
      const isOverdue = new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime() < Date.now() && task.status !== 'completed';
      const nowTime = new Date().getTime();
      const diffHrs = (new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime() - nowTime) / (1000 * 60 * 60);
      const isImminent = diffHrs > 0 && diffHrs <= 12 && task.status !== 'completed';
      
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

    item.innerHTML = `
      <div class="task-item-left">
        <label class="task-checkbox-container">
          <input type="checkbox" ${task.status === 'completed' ? 'checked' : ''} class="task-status-chk">
          <span class="checkmark"></span>
        </label>
        <div class="task-details">
          <span class="task-title-text">${escapeHTML(task.title)}</span>
          <div class="task-meta-info">
            ${dateHTML}
            <span class="task-pomo-count">
              <i data-lucide="timer"></i>
              <span>${task.actual}/${task.estimate}</span>
            </span>
          </div>
        </div>
      </div>
      <div class="task-item-right">
        ${task.status !== 'completed' ? `
          <button class="btn-icon pomo-play-task-btn" title="Focus on this task">
            <i data-lucide="play" style="width:12px;height:12px;color:var(--cyan);"></i>
          </button>
        ` : ''}
        <button class="btn-icon edit-task-item-btn" title="Edit task">
          <i data-lucide="edit-3" style="width:12px;height:12px;"></i>
        </button>
      </div>
    `;

    // Checkbox completion toggle
    item.querySelector('.task-status-chk').addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      task.status = isChecked ? 'completed' : 'todo';
      DB.updateTask(task);
    });

    // Edit button click
    item.querySelector('.edit-task-item-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openTaskModal(task);
    });

    // Pomo play click
    const playBtn = item.querySelector('.pomo-play-task-btn');
    if (playBtn) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const event = new CustomEvent('timeflow_start_task_timer', { detail: { taskId: task.id } });
        window.dispatchEvent(event);
      });
    }

    // Double click to edit
    item.addEventListener('dblclick', () => {
      this.openTaskModal(task);
    });

    return item;
  }
};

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
