/* TimeFlow Deadline Scheduler Calendar Component */
import { DB } from '../db.js';

export const Calendar = {
  currentDate: new Date(),
  selectedDate: new Date(),
  openTaskModal: null,

  init(openTaskModalCallback) {
    this.openTaskModal = openTaskModalCallback;
    this.setupEventListeners();
  },

  setupEventListeners() {
    const prevBtn = document.getElementById('cal-prev-month-btn');
    const nextBtn = document.getElementById('cal-next-month-btn');
    const addBtn = document.getElementById('calendar-add-task-btn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        this.currentDate.setMonth(this.currentDate.getMonth() - 1);
        this.render();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        this.currentDate.setMonth(this.currentDate.getMonth() + 1);
        this.render();
      });
    }

    if (addBtn) {
      addBtn.addEventListener('click', () => {
        const formattedDate = this.selectedDate.toISOString().split('T')[0];
        this.openTaskModal({ dueDate: formattedDate });
      });
    }
  },

  render() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();

    // Set Month Year title text
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const titleEl = document.getElementById('cal-month-year-title');
    if (titleEl) {
      titleEl.textContent = `${monthNames[month]} ${year}`;
    }

    const gridCells = document.getElementById('calendar-cells-grid');
    if (!gridCells) return;
    gridCells.innerHTML = '';

    // Get first day of the month and total days
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const totalDays = new Date(year, month + 1, 0).getDate();
    const prevMonthTotalDays = new Date(year, month, 0).getDate();

    const tasks = DB.getTasks();

    // Render cells for padding days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthTotalDays - i;
      const cellDate = new Date(year, month - 1, dayNum);
      const cell = this.createCell(cellDate, false, tasks);
      gridCells.appendChild(cell);
    }

    // Render current month days
    for (let day = 1; day <= totalDays; day++) {
      const cellDate = new Date(year, month, day);
      const cell = this.createCell(cellDate, true, tasks);
      gridCells.appendChild(cell);
    }

    // Render padding days for next month to fill grid (6 rows of 7 = 42 cells)
    const currentCellsCount = gridCells.children.length;
    const remainingCells = 42 - currentCellsCount;
    for (let day = 1; day <= remainingCells; day++) {
      const cellDate = new Date(year, month + 1, day);
      const cell = this.createCell(cellDate, false, tasks);
      gridCells.appendChild(cell);
    }

    // Update selected date sidebar details
    this.updateSelectedDateSidebar();
  },

  createCell(date, isCurrentMonth, tasks) {
    const cell = document.createElement('div');
    cell.className = 'calendar-cell';
    
    if (!isCurrentMonth) {
      cell.classList.add('different-month');
    }

    const today = new Date();
    const isToday = date.getDate() === today.getDate() && 
                    date.getMonth() === today.getMonth() && 
                    date.getFullYear() === today.getFullYear();

    if (isToday) {
      cell.classList.add('today');
    }

    const isSelected = date.getDate() === this.selectedDate.getDate() && 
                       date.getMonth() === this.selectedDate.getMonth() && 
                       date.getFullYear() === this.selectedDate.getFullYear();

    if (isSelected) {
      cell.classList.add('selected');
    }

    // Day number
    const dayNumLabel = document.createElement('span');
    dayNumLabel.className = 'cell-day-num';
    dayNumLabel.textContent = date.getDate();
    cell.appendChild(dayNumLabel);

    // Filter tasks due on this date
    const dateStr = date.toISOString().split('T')[0];
    const tasksDue = tasks.filter(t => t.dueDate === dateStr);

    if (tasksDue.length > 0) {
      const dotsContainer = document.createElement('div');
      dotsContainer.className = 'cell-indicator-dots';

      // Add up to 3 colored dots
      tasksDue.slice(0, 3).forEach(task => {
        const dot = document.createElement('span');
        dot.className = 'dot-indicator';
        
        let colorClass = 'color-grey';
        if (task.importance === 'important' && task.urgency === 'urgent') colorClass = 'color-red';
        else if (task.importance === 'important') colorClass = 'color-orange';
        else if (task.urgency === 'urgent') colorClass = 'color-blue';
        
        // If completed, make it soft green
        if (task.status === 'completed') colorClass = 'color-green';

        dot.style.backgroundColor = `var(--${colorClass})`;
        dotsContainer.appendChild(dot);
      });

      // Show '+' indicator if there are more than 3 tasks
      if (tasksDue.length > 3) {
        const plusIndicator = document.createElement('span');
        plusIndicator.style.fontSize = '9px';
        plusIndicator.style.fontWeight = '700';
        plusIndicator.style.color = 'var(--text-muted)';
        plusIndicator.textContent = `+${tasksDue.length - 3}`;
        dotsContainer.appendChild(plusIndicator);
      }

      cell.appendChild(dotsContainer);
    }

    // Cell click handler
    cell.addEventListener('click', () => {
      // Only select if it's current month or let it navigate if desired
      this.selectedDate = new Date(date);
      this.currentDate = new Date(date); // sync calendar views
      this.render();
    });

    return cell;
  },

  updateSelectedDateSidebar() {
    const formattedDate = this.selectedDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const dateLabel = document.getElementById('calendar-selected-date-label');
    if (dateLabel) {
      dateLabel.textContent = formattedDate;
    }

    const tasksContainer = document.getElementById('calendar-day-tasks');
    const addBtn = document.getElementById('calendar-add-task-btn');

    if (addBtn) {
      addBtn.removeAttribute('disabled');
    }

    if (!tasksContainer) return;
    tasksContainer.innerHTML = '';

    const dateStr = this.selectedDate.toISOString().split('T')[0];
    const allTasks = DB.getTasks();
    const dayTasks = allTasks.filter(t => t.dueDate === dateStr);

    if (dayTasks.length === 0) {
      tasksContainer.innerHTML = `
        <p class="text-muted text-center py-4" style="font-size:13px;">No tasks due or scheduled on this date.</p>
      `;
      return;
    }

    dayTasks.forEach(task => {
      const item = document.createElement('div');
      item.className = `task-item ${task.status === 'completed' ? 'completed' : ''}`;
      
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
            <input type="checkbox" ${task.status === 'completed' ? 'checked' : ''} class="task-status-chk">
            <span class="checkmark"></span>
          </label>
          <div class="task-details">
            <span class="task-title-text">${escapeHTML(task.title)}</span>
            <div class="task-meta-info">
              <span class="task-badge-priority ${priorityBadgeClass}">${priorityText}</span>
              ${task.dueTime ? `<span><i data-lucide="clock" style="width:10px;height:10px;display:inline;vertical-align:middle;margin-right:2px;"></i>${task.dueTime}</span>` : ''}
              <span class="task-pomo-count"><i data-lucide="timer" style="width:10px;height:10px;"></i>${task.actual}/${task.estimate}</span>
            </div>
          </div>
        </div>
        <div class="task-item-right">
          <button class="btn-icon edit-task-item-btn">
            <i data-lucide="edit-3" style="width:12px;height:12px;"></i>
          </button>
        </div>
      `;

      item.querySelector('.task-status-chk').addEventListener('change', (e) => {
        const isChecked = e.target.checked;
        task.status = isChecked ? 'completed' : 'todo';
        DB.updateTask(task);
      });

      item.querySelector('.edit-task-item-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        this.openTaskModal(task);
      });

      tasksContainer.appendChild(item);
    });

    if (window.lucide) {
      window.lucide.createIcons();
    }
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
