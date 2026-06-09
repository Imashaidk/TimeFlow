/* TimeFlow Kanban Board Component */
import { DB } from '../db.js';

export const Kanban = {
  init(openTaskModalCallback) {
    this.openTaskModal = openTaskModalCallback;
    this.setupDragAndDrop();
    this.setupColumnAddButtons();
  },

  render() {
    const tasks = DB.getTasks();
    const columns = {
      'todo': document.getElementById('kanban-todo-list'),
      'in-progress': document.getElementById('kanban-progress-list'),
      'review': document.getElementById('kanban-review-list'),
      'completed': document.getElementById('kanban-completed-list')
    };

    // Update counts
    document.getElementById('count-kanban-todo').textContent = tasks.filter(t => t.status === 'todo').length;
    document.getElementById('count-kanban-progress').textContent = tasks.filter(t => t.status === 'in-progress').length;
    document.getElementById('count-kanban-review').textContent = tasks.filter(t => t.status === 'review').length;
    document.getElementById('count-kanban-completed').textContent = tasks.filter(t => t.status === 'completed').length;

    // Clear columns
    Object.values(columns).forEach(col => {
      if (col) col.innerHTML = '';
    });

    if (tasks.length === 0) {
      Object.values(columns).forEach(col => {
        if (col) {
          col.innerHTML = `
            <div class="empty-state py-2">
              <p>No tasks</p>
            </div>
          `;
        }
      });
      return;
    }

    // Populate columns
    tasks.forEach(task => {
      const colContainer = columns[task.status];
      if (!colContainer) return;

      const card = this.createCardHTML(task);
      colContainer.appendChild(card);
    });

    // Add empty states to columns that have no tasks
    Object.keys(columns).forEach(status => {
      const container = columns[status];
      if (container && container.children.length === 0) {
        container.innerHTML = `
          <div class="empty-state py-4">
            <p>Drop tasks here</p>
          </div>
        `;
      }
    });

    // Reinitialize Lucide Icons for dynamic content
    if (window.lucide) {
      window.lucide.createIcons();
    }
  },

  createCardHTML(task) {
    const card = document.createElement('div');
    card.className = `kanban-card ${task.status === 'completed' ? 'completed' : ''}`;
    card.setAttribute('draggable', 'true');
    card.dataset.id = task.id;

    // Determine priority badge and deadline status
    let priorityBadgeClass = 'badge-grey';
    if (task.importance === 'important' && task.urgency === 'urgent') priorityBadgeClass = 'badge-red';
    else if (task.importance === 'important') priorityBadgeClass = 'badge-orange';
    else if (task.urgency === 'urgent') priorityBadgeClass = 'badge-blue';

    const priorityText = task.importance === 'important' && task.urgency === 'urgent' ? 'Do First' : 
                         task.importance === 'important' ? 'Schedule' : 
                         task.urgency === 'urgent' ? 'Delegate' : 'Eliminate';

    // Due date display
    let dueDateHTML = '';
    if (task.dueDate) {
      const isOverdue = new Date(`${task.dueDate}T${task.dueTime || '23:59'}:00`).getTime() < Date.now() && task.status !== 'completed';
      const indicatorClass = isOverdue ? 'overdue' : '';
      dueDateHTML = `
        <span class="task-due-indicator ${indicatorClass}">
          <i data-lucide="calendar"></i>
          <span>${task.dueDate.slice(5)} ${task.dueTime || ''}</span>
        </span>
      `;
    }

    card.innerHTML = `
      <div class="kanban-card-title">${escapeHTML(task.title)}</div>
      <div class="kanban-card-meta">
        <span class="task-badge-priority ${priorityBadgeClass}">${priorityText}</span>
        <span class="task-pomo-count">
          <i data-lucide="timer"></i>
          <span>${task.actual}/${task.estimate}</span>
        </span>
      </div>
      <div class="kanban-card-footer">
        ${dueDateHTML}
        <div class="kanban-card-actions">
          ${task.status !== 'completed' ? `
            <button class="btn-icon pomo-play-task-btn" title="Focus on this task" data-id="${task.id}">
              <i data-lucide="play" style="width:12px;height:12px;color:var(--cyan);"></i>
            </button>
          ` : ''}
          <button class="btn-icon edit-task-card-btn" title="Edit details" data-id="${task.id}">
            <i data-lucide="edit-3" style="width:12px;height:12px;"></i>
          </button>
        </div>
      </div>
    `;

    // Drag events
    card.addEventListener('dragstart', (e) => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', task.id);
    });

    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
    });

    // Edit button click
    card.querySelector('.edit-task-card-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openTaskModal(task);
    });

    // Pomo play click
    const playBtn = card.querySelector('.pomo-play-task-btn');
    if (playBtn) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const event = new CustomEvent('timeflow_start_task_timer', { detail: { taskId: task.id } });
        window.dispatchEvent(event);
      });
    }

    // Card edit on double click
    card.addEventListener('dblclick', () => {
      this.openTaskModal(task);
    });

    return card;
  },

  setupDragAndDrop() {
    const containers = document.querySelectorAll('.kanban-cards-container');

    containers.forEach(container => {
      container.addEventListener('dragover', (e) => {
        e.preventDefault();
        container.classList.add('drag-over');
      });

      container.addEventListener('dragleave', () => {
        container.classList.remove('drag-over');
      });

      container.addEventListener('drop', (e) => {
        e.preventDefault();
        container.classList.remove('drag-over');
        const taskId = e.dataTransfer.getData('text/plain');
        const column = container.closest('.kanban-column');
        const status = column.dataset.status;

        if (taskId && status) {
          const tasks = DB.getTasks();
          const task = tasks.find(t => t.id === taskId);
          if (task && task.status !== status) {
            task.status = status;
            DB.updateTask(task);
            // Re-render handled by local event listener on app.js
          }
        }
      });
    });
  },

  setupColumnAddButtons() {
    const addButtons = document.querySelectorAll('.add-task-column-btn');
    addButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const status = btn.dataset.status;
        this.openTaskModal({ status });
      });
    });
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
