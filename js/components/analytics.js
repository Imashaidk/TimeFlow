/* TimeFlow Productivity Analytics Component */
import { DB } from '../db.js';

export const Analytics = {
  charts: {},

  init() {
    // We will initialize/re-render when render is called
  },

  render() {
    const tasks = DB.getTasks();
    const sessions = DB.getSessions();
    const metrics = DB.calculateMetrics();

    // Destroy existing charts to prevent hover bugs
    Object.values(this.charts).forEach(chart => {
      if (chart) chart.destroy();
    });
    this.charts = {};

    this.renderFocusHoursChart(sessions);
    this.renderProcrastinationChart(metrics);
    this.renderImportanceChart(tasks);
    this.updateStatsDisplay(metrics);
  },

  renderFocusHoursChart(sessions) {
    const ctx = document.getElementById('chart-focus-hours');
    if (!ctx) return;

    // Get last 7 days labels (Sun, Mon, Tue, etc.)
    const labels = [];
    const focusMinutes = Array(7).fill(0);
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(now.getDate() - i);
      labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
      
      // Calculate focus mins on that date
      const dateStr = d.toISOString().split('T')[0];
      const daySessions = sessions.filter(s => s.startTime.startsWith(dateStr));
      const totalMins = daySessions.reduce((sum, s) => sum + (s.duration || 0), 0);
      focusMinutes[6 - i] = (totalMins / 60); // convert to hours
    }

    // Chart.js configuration
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
    const textColor = isDark ? 'hsl(215, 20%, 72%)' : 'hsl(215, 20%, 35%)';

    this.charts.focusHours = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels,
        datasets: [{
          label: 'Focus Hours',
          data: focusMinutes,
          backgroundColor: 'rgba(139, 92, 246, 0.65)',
          borderColor: 'hsl(263, 90%, 60%)',
          borderWidth: 1.5,
          borderRadius: 6,
          hoverBackgroundColor: 'rgba(139, 92, 246, 0.85)'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: textColor }
          },
          y: {
            grid: { color: gridColor },
            ticks: { 
              color: textColor,
              callback: (value) => value + 'h'
            },
            suggestedMax: 3
          }
        }
      }
    });
  },

  renderProcrastinationChart(metrics) {
    const ctx = document.getElementById('chart-procrastination-donut');
    if (!ctx) return;

    const lastMinuteIdx = metrics.procrastinationIndex;
    const earlyCompletedIdx = Math.max(0, 100 - lastMinuteIdx);

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const emptyColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
    
    // Draw donut
    const data = lastMinuteIdx === 0 && earlyCompletedIdx === 0 
      ? [0, 100] // Empty state
      : [lastMinuteIdx, earlyCompletedIdx];

    const bgColors = lastMinuteIdx === 0 && earlyCompletedIdx === 0 
      ? [emptyColor, emptyColor]
      : ['hsl(348, 85%, 55%)', 'rgba(16, 185, 129, 0.65)'];

    this.charts.procrastination = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Last-Minute (<12h)', 'On-Time / Early'],
        datasets: [{
          data: data,
          backgroundColor: bgColors,
          borderWidth: 0,
          cutout: '80%'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        }
      }
    });
  },

  renderImportanceChart(tasks) {
    const ctx = document.getElementById('chart-categories-pie');
    if (!ctx) return;

    // Count tasks in each matrix quadrant
    let q1 = 0, q2 = 0, q3 = 0, q4 = 0;

    tasks.forEach(t => {
      if (t.importance === 'important' && t.urgency === 'urgent') q1++;
      else if (t.importance === 'important' && t.urgency === 'not-urgent') q2++;
      else if (t.importance === 'not-important' && t.urgency === 'urgent') q3++;
      else if (t.importance === 'not-important' && t.urgency === 'not-urgent') q4++;
    });

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const emptyColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    const empty = q1 === 0 && q2 === 0 && q3 === 0 && q4 === 0;

    this.charts.importance = new Chart(ctx, {
      type: 'pie',
      data: {
        labels: ['Do First (Q1)', 'Schedule (Q2)', 'Delegate (Q3)', 'Eliminate (Q4)'],
        datasets: [{
          data: empty ? [100] : [q1, q2, q3, q4],
          backgroundColor: empty 
            ? [emptyColor] 
            : [
                'hsl(348, 85%, 55%)', // Red
                'hsl(24, 95%, 55%)',  // Orange
                'hsl(217, 91%, 60%)',  // Blue
                'hsl(215, 16%, 57%)'   // Grey
              ],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              padding: 12,
              color: isDark ? 'hsl(215, 20%, 72%)' : 'hsl(215, 20%, 35%)',
              font: { family: 'Inter', size: 11 }
            }
          }
        }
      }
    });
  },

  updateStatsDisplay(metrics) {
    const scoreDisplay = document.getElementById('procrastination-score-display');
    const descDisplay = document.getElementById('procrastination-desc-display');

    if (scoreDisplay) {
      scoreDisplay.textContent = `${metrics.procrastinationIndex}%`;
      
      // Update color coding based on level
      if (metrics.procrastinationIndex > 50) {
        scoreDisplay.style.color = 'var(--color-red)';
        if (descDisplay) descDisplay.textContent = 'High alert: Over 50% of tasks completed within 12 hours of deadline.';
      } else if (metrics.procrastinationIndex > 20) {
        scoreDisplay.style.color = 'var(--color-orange)';
        if (descDisplay) descDisplay.textContent = 'Notice: Some tasks are done near deadlines. Try planning earlier.';
      } else {
        scoreDisplay.style.color = 'var(--color-green)';
        if (descDisplay) descDisplay.textContent = 'Excellent! You complete tasks well in advance of deadlines.';
      }
    }
  }
};
