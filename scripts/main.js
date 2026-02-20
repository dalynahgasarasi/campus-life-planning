import { State } from './state.js';
import { UI } from './ui.js';
import { validators, validateImportData } from './validators.js';
import { testRegexPattern } from './search.js';

const state = new State();
const ui = new UI(state);


document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', e => ui.showPage(e.target.dataset.page));
});


document.getElementById('task-form').addEventListener('submit', e => {
  e.preventDefault();
  ui.clearFieldErrors();

  const formData = {
    title: document.getElementById('task-title').value,
    date: document.getElementById('task-date').value,
    duration: document.getElementById('task-duration').value,
    tag: document.getElementById('task-tag').value,
    notes: document.getElementById('task-notes').value
  };

  const { valid, errors } = validators.validateAll(formData);
  if (!valid) {
    Object.entries(errors).forEach(([field, msg]) => ui.showFieldError(field, msg));
    ui.announceToScreenReader('Form has errors', 'assertive');
    return;
  }

  const taskId = document.getElementById('task-id').value;
  taskId ? state.updateTask(taskId, formData) : state.addTask(formData);
  ui.showFormStatus(taskId ? 'Task updated!' : 'Task added!', 'success');
  ui.resetForm();
  setTimeout(() => ui.showPage('tasks'), 1000);
});

document.getElementById('cancel-button').addEventListener('click', () => {
  ui.resetForm();
  ui.showPage('tasks');
});

// ── SEARCH ──
let searchTimeout;
const doSearch = () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    const pattern = document.getElementById('search-input').value.trim();
    const caseSensitive = document.getElementById('search-case').checked;

    if (!pattern) { state.filterTasks(''); ui.renderTasks(); ui.showSearchStatus(''); return; }

    const test = testRegexPattern(pattern, caseSensitive);
    if (!test.valid) { ui.showSearchStatus(`Invalid regex: ${test.error}`, 'error'); return; }

    const result = state.filterTasks(pattern, caseSensitive);
    if (result.success) {
      state.sortTasks(state.sortBy);
      ui.renderTasks();
      ui.showSearchStatus(`Found ${result.count} task(s)`, 'success');
    }
  }, 300);
};

document.getElementById('search-input').addEventListener('input', doSearch);
document.getElementById('search-case').addEventListener('change', doSearch);

document.getElementById('sort-select').addEventListener('change', e => {
  state.sortTasks(e.target.value);
  ui.renderTasks();
});

document.getElementById('export-button').addEventListener('click', () => {
  const blob = new Blob([state.exportTasks()], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `campus-planner-${new Date().toISOString().split('T')[0]}.json` });
  a.click();
  URL.revokeObjectURL(a.href);
  ui.showSettingsStatus('Exported!', 'success');
});

document.getElementById('import-input').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result);
      const { valid, message } = validateImportData(data);
      if (!valid) { ui.showSettingsStatus(`Import failed: ${message}`, 'error'); return; }
      state.importTasks(data);
      ui.renderTasks();
      ui.renderStats();
      ui.showSettingsStatus(`Imported ${data.length} tasks!`, 'success');
    } catch { ui.showSettingsStatus('Invalid JSON file', 'error'); }
    e.target.value = '';
  };
  reader.readAsText(file);
});

document.getElementById('reset-button').addEventListener('click', () => {
  if (!confirm('Delete ALL data? This cannot be undone.')) return;
  state.clearAllData();
  ui.renderTasks();
  ui.renderStats();
  ui.showSettingsStatus('All data cleared', 'success');
});

['tasks-tbody', 'mobile-cards'].forEach(id => {
  document.getElementById(id).addEventListener('click', e => {
    const taskId = e.target.dataset.id;
    if (!taskId) return;
    if (e.target.classList.contains('edit')) {
      ui.populateForm(state.getTask(taskId));
      ui.showPage('add');
    }
    if (e.target.classList.contains('delete') && confirm('Delete this task?')) {
      state.deleteTask(taskId);
      ui.renderTasks();
      ui.renderStats();
    }
  });
});


document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { ui.resetForm(); ui.showPage('tasks'); }
});


ui.updateSettingsUI();
ui.showPage('dashboard');