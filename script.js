var STORAGE_KEY = 'my-tasks-todos';
var FILTER_KEY = 'my-tasks-filter';
var THEME_KEY = 'my-tasks-theme';

var CATEGORIES = { work: '업무', personal: '개인', study: '공부' };
var CAT_KEYS = ['work', 'personal', 'study'];

var todoInput = document.getElementById('todo-input');
var categorySelect = document.getElementById('category-select');
var addBtn = document.getElementById('add-btn');
var todoList = document.getElementById('todo-list');
var filterBtns = document.querySelectorAll('.filter-btn');
var progressBar = document.getElementById('progress-bar');
var progressText = document.getElementById('progress-text');
var todayCount = document.getElementById('today-count');
var categoryStats = document.getElementById('category-stats');
var themeToggle = document.getElementById('theme-toggle');
var searchInput = document.getElementById('search-input');
var clearCompletedBtn = document.getElementById('clear-completed');
var remainingBadge = document.getElementById('remaining-badge');

var editingId = null;
var searchQuery = '';

function loadTodos() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch (e) { return []; }
}

function saveTodos(todos) { localStorage.setItem(STORAGE_KEY, JSON.stringify(todos)); }
function loadFilter() { return localStorage.getItem(FILTER_KEY) || 'all'; }
function saveFilter(filter) { localStorage.setItem(FILTER_KEY, filter); }
function loadTheme() { return localStorage.getItem(THEME_KEY) || 'light'; }
function saveTheme(theme) { localStorage.setItem(THEME_KEY, theme); }

function applyTheme(theme) {
  if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
  else document.documentElement.removeAttribute('data-theme');
}

function toggleTheme() {
  var next = loadTheme() === 'dark' ? 'light' : 'dark';
  saveTheme(next); applyTheme(next);
  showToast(next === 'dark' ? '다크 모드 켜짐' : '라이트 모드 켜짐');
}

var toastTimer = null;

function showToast(message) {
  var existing = document.querySelector('.toast');
  if (existing) existing.remove();
  var toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(function () { toast.classList.add('show'); });
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
    setTimeout(function () { toast.remove(); }, 300);
  }, 1800);
}

function showUndoToast(message, undoFn) {
  var existing = document.querySelector('.toast');
  if (existing) existing.remove();
  if (toastTimer) clearTimeout(toastTimer);
  var toast = document.createElement('div');
  toast.className = 'toast toast-undo';
  var msgSpan = document.createElement('span');
  msgSpan.textContent = message;
  var undoBtn = document.createElement('button');
  undoBtn.className = 'toast-undo-btn';
  undoBtn.textContent = '실행취소';
  undoBtn.addEventListener('click', function () {
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    setTimeout(function () { toast.remove(); }, 300);
    undoFn();
  });
  toast.appendChild(msgSpan);
  toast.appendChild(undoBtn);
  document.body.appendChild(toast);
  requestAnimationFrame(function () { toast.classList.add('show'); });
  toastTimer = setTimeout(function () {
    toast.classList.remove('show');
    setTimeout(function () { toast.remove(); }, 300);
  }, 5000);
}

function timeAgo(dateString) {
  var diff = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (diff < 60) return '방금 전';
  if (diff < 3600) return Math.floor(diff / 60) + '분 전';
  if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
  if (diff < 2592000) return Math.floor(diff / 86400) + '일 전';
  return new Date(dateString).toLocaleDateString('ko-KR');
}

function isToday(dateString) {
  var d = new Date(dateString), now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function highlightText(text, query) {
  if (!query) return document.createTextNode(text);
  var fragment = document.createDocumentFragment();
  var lower = text.toLowerCase(), lowerQ = query.toLowerCase();
  var lastIndex = 0, index = lower.indexOf(lowerQ);
  while (index !== -1) {
    if (index > lastIndex) fragment.appendChild(document.createTextNode(text.slice(lastIndex, index)));
    var mark = document.createElement('span');
    mark.className = 'highlight';
    mark.textContent = text.slice(index, index + query.length);
    fragment.appendChild(mark);
    lastIndex = index + query.length;
    index = lower.indexOf(lowerQ, lastIndex);
  }
  if (lastIndex < text.length) fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
  return fragment;
}

function renderDashboard(todos) {
  var total = todos.length;
  var completed = todos.filter(function (t) { return t.completed; }).length;
  var percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  progressText.textContent = completed + '/' + total + ' 완료 (' + percent + '%)';
  progressBar.style.width = percent + '%';
  remainingBadge.textContent = total - completed;
  todayCount.textContent = '오늘 ' + todos.filter(function (t) { return isToday(t.createdAt); }).length + '개 추가';
  clearCompletedBtn.disabled = completed === 0;
  var html = '';
  CAT_KEYS.forEach(function (key) {
    var catTodos = todos.filter(function (t) { return t.category === key; });
    var catDone = catTodos.filter(function (t) { return t.completed; }).length;
    var catPercent = catTodos.length > 0 ? Math.round((catDone / catTodos.length) * 100) : 0;
    html += '<div class="cat-stat"><div class="cat-stat-label ' + key + '">' + CATEGORIES[key] + '</div>' +
      '<div class="cat-stat-value">' + catDone + '/' + catTodos.length + '</div>' +
      '<div class="cat-stat-bar-track"><div class="cat-stat-bar-fill ' + key + '" style="width:' + catPercent + '%"></div></div></div>';
  });
  categoryStats.innerHTML = html;
}

function startEdit(li, todo) {
  if (editingId) return;
  editingId = todo.id;
  var content = li.querySelector('.todo-content');
  content.innerHTML = '';
  var editInput = document.createElement('input');
  editInput.type = 'text'; editInput.className = 'edit-input'; editInput.value = todo.text;
  var meta = document.createElement('div');
  meta.className = 'todo-meta'; meta.style.marginTop = '6px';
  var editSelect = document.createElement('select');
  editSelect.className = 'edit-select';
  CAT_KEYS.forEach(function (key) {
    var opt = document.createElement('option');
    opt.value = key; opt.textContent = CATEGORIES[key];
    if (key === todo.category) opt.selected = true;
    editSelect.appendChild(opt);
  });
  var hint = document.createElement('span');
  hint.className = 'edit-hint'; hint.textContent = 'Enter 저장 / Esc 취소';
  meta.appendChild(editSelect); meta.appendChild(hint);
  content.appendChild(editInput); content.appendChild(meta);
  editInput.focus(); editInput.select();
  function saveEdit() {
    var newText = editInput.value.trim();
    if (!newText) { cancelEdit(); return; }
    var todos = loadTodos();
    var t = todos.find(function (item) { return item.id === todo.id; });
    if (t) { t.text = newText; t.category = editSelect.value; saveTodos(todos); }
    editingId = null; render(); showToast('수정 완료');
  }
  function cancelEdit() { editingId = null; render(); }
  editInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); saveEdit(); }
    else if (e.key === 'Escape') cancelEdit();
  });
  function blurHandler() {
    setTimeout(function () {
      if (editingId === todo.id && !content.contains(document.activeElement)) saveEdit();
    }, 100);
  }
  editInput.addEventListener('blur', blurHandler);
  editSelect.addEventListener('blur', blurHandler);
}

function render() {
  var todos = loadTodos();
  var currentFilter = loadFilter();
  todoList.innerHTML = '';
  renderDashboard(todos);
  filterBtns.forEach(function (btn) {
    btn.classList.toggle('active', btn.dataset.filter === currentFilter);
  });
  var filtered = currentFilter !== 'all'
    ? todos.filter(function (t) { return t.category === currentFilter; })
    : todos.slice();
  if (searchQuery) {
    var q = searchQuery.toLowerCase();
    filtered = filtered.filter(function (t) { return t.text.toLowerCase().indexOf(q) !== -1; });
  }
  filtered.sort(function (a, b) {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return new Date(a.createdAt) - new Date(b.createdAt);
  });
  if (filtered.length === 0) {
    var msg = searchQuery ? '"' + searchQuery + '" 검색 결과가 없습니다'
      : todos.length === 0 ? '할 일이 없습니다. 추가해보세요!'
      : CATEGORIES[currentFilter] + ' 카테고리에 할 일이 없습니다';
    todoList.innerHTML = '<li class="empty-message">' + msg + '</li>';
    return;
  }
  filtered.forEach(function (todo) {
    var li = document.createElement('li');
    li.className = 'todo-item' + (todo.completed ? ' completed' : '');
    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox'; checkbox.checked = todo.completed;
    checkbox.setAttribute('aria-label', todo.text + (todo.completed ? ' 완료 취소' : ' 완료로 표시'));
    checkbox.addEventListener('change', function () {
      li.classList.add('checking');
      setTimeout(function () { toggleTodo(todo.id); }, 200);
    });
    var content = document.createElement('div');
    content.className = 'todo-content';
    var textEl = document.createElement('div');
    textEl.className = 'todo-text';
    textEl.appendChild(highlightText(todo.text, searchQuery));
    textEl.addEventListener('dblclick', function () { startEdit(li, todo); });
    var meta = document.createElement('div');
    meta.className = 'todo-meta';
    var tag = document.createElement('span');
    tag.className = 'category-tag ' + todo.category;
    tag.textContent = CATEGORIES[todo.category] || todo.category;
    var time = document.createElement('span');
    time.className = 'todo-time'; time.textContent = timeAgo(todo.createdAt);
    meta.appendChild(tag); meta.appendChild(time);
    content.appendChild(textEl); content.appendChild(meta);
    var editBtn = document.createElement('button');
    editBtn.className = 'edit-icon-btn'; editBtn.textContent = '✎';
    editBtn.setAttribute('aria-label', todo.text + ' 수정');
    editBtn.setAttribute('title', '클릭하거나 더블클릭으로 수정');
    editBtn.addEventListener('click', function () { startEdit(li, todo); });
    var deleteBtn = document.createElement('button');
    deleteBtn.className = 'delete-btn'; deleteBtn.textContent = '\u00D7';
    deleteBtn.setAttribute('aria-label', '삭제');
    deleteBtn.addEventListener('click', function () { deleteTodo(todo.id, li); });
    li.appendChild(checkbox); li.appendChild(content);
    li.appendChild(editBtn); li.appendChild(deleteBtn);
    todoList.appendChild(li);
  });
}

function addTodo() {
  var text = todoInput.value.trim();
  if (!text) { todoInput.focus(); return; }
  var todos = loadTodos();
  todos.push({ id: crypto.randomUUID(), text: text, category: categorySelect.value, completed: false, createdAt: new Date().toISOString() });
  saveTodos(todos); todoInput.value = ''; todoInput.focus(); render(); showToast('할 일 추가됨');
}

function toggleTodo(id) {
  var todos = loadTodos();
  var todo = todos.find(function (t) { return t.id === id; });
  if (todo) { todo.completed = !todo.completed; saveTodos(todos); render(); }
}

function deleteTodo(id, li) {
  var todos = loadTodos();
  var deletedTodo = todos.find(function (t) { return t.id === id; });
  if (!deletedTodo) return;
  if (li) {
    li.classList.add('removing');
    setTimeout(function () {
      saveTodos(loadTodos().filter(function (t) { return t.id !== id; }));
      render();
      showUndoToast('삭제됨', function () {
        var current = loadTodos(); current.push(deletedTodo); saveTodos(current); render();
      });
    }, 250);
  } else {
    saveTodos(todos.filter(function (t) { return t.id !== id; })); render();
    showUndoToast('삭제됨', function () {
      var current = loadTodos(); current.push(deletedTodo); saveTodos(current); render();
    });
  }
}

function clearCompleted() {
  var todos = loadTodos();
  var completedTodos = todos.filter(function (t) { return t.completed; });
  if (completedTodos.length === 0) return;
  saveTodos(todos.filter(function (t) { return !t.completed; })); render();
  showUndoToast(completedTodos.length + '개 항목 삭제됨', function () {
    saveTodos(loadTodos().concat(completedTodos)); render();
  });
}

addBtn.addEventListener('click', addTodo);
todoInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') addTodo(); });
filterBtns.forEach(function (btn) {
  btn.addEventListener('click', function () { saveFilter(btn.dataset.filter); render(); });
});
themeToggle.addEventListener('click', toggleTheme);
searchInput.addEventListener('input', function () { searchQuery = searchInput.value.trim(); render(); });
clearCompletedBtn.addEventListener('click', clearCompleted);

document.addEventListener('keydown', function (e) {
  if (editingId) return;
  if (document.activeElement === searchInput) {
    if (e.key === 'Escape') { searchInput.value = ''; searchQuery = ''; searchInput.blur(); render(); }
    return;
  }
  if (!e.altKey) return;
  var filterKeys = ['all', 'work', 'personal', 'study'];
  var filterNames = ['전체', '업무', '개인', '공부'];
  switch (e.key.toLowerCase()) {
    case 'n': e.preventDefault(); todoInput.focus(); break;
    case 'd': e.preventDefault(); toggleTheme(); break;
    case '1': case '2': case '3': case '4':
      var idx = parseInt(e.key) - 1;
      e.preventDefault(); saveFilter(filterKeys[idx]); render(); showToast('필터: ' + filterNames[idx]); break;
  }
});

applyTheme(loadTheme());
render();
