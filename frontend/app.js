/* ═══════════════════════════════════════════════════
   LibraryMan — Frontend App Logic
   Connects to Flask backend at http://localhost:5000
   ═══════════════════════════════════════════════════ */

// Relative path works because Flask serves both frontend + API
const API = "/api";

// ── State ────────────────────────────────────────────
let token       = localStorage.getItem("lm_token") || null;
let allBooks    = [];
let issueFilter = "active";

// ── Helpers ──────────────────────────────────────────
const $ = id => document.getElementById(id);

async function apiFetch(path, options = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { headers, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

function showToast(msg, type = "success") {
  const t = $("toast");
  t.textContent = msg;
  t.className = `toast toast-${type}`;
  t.classList.remove("hidden");
  setTimeout(() => t.classList.add("hidden"), 3500);
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

function isOverdue(dueDate, returnedAt) {
  if (returnedAt) return false;
  return new Date(dueDate) < new Date();
}

// ══════════════════════════════════════════════════════
// AUTH
// ══════════════════════════════════════════════════════
function showPage(id) {
  ["login-page", "app-page"].forEach(p => $( p)?.classList.add("hidden"));
  $(id)?.classList.remove("hidden");
}

function showContentPage(name) {
  ["page-dashboard", "page-books", "page-issues"].forEach(p => {
    $(p)?.classList.add("hidden");
  });
  $(`page-${name}`)?.classList.remove("hidden");
  // Update nav
  document.querySelectorAll(".nav-item").forEach(a => {
    a.classList.toggle("active", a.dataset.page === name);
  });
}

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  const errEl  = $("login-error");
  const btn    = $("login-btn");
  const spinner= $("login-spinner");
  const text   = $("login-btn-text");

  errEl.classList.add("hidden");
  text.textContent = "Signing in…";
  spinner.classList.remove("hidden");
  btn.disabled = true;

  try {
    const res = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        username: $("login-username").value.trim(),
        password: $("login-password").value,
      }),
    });
    token = res.token;
    localStorage.setItem("lm_token", token);
    $("admin-name-display").textContent = res.username;
    showPage("app-page");
    loadDashboard();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  } finally {
    text.textContent = "Sign In";
    spinner.classList.add("hidden");
    btn.disabled = false;
  }
});

$("logout-btn").addEventListener("click", () => {
  token = null;
  localStorage.removeItem("lm_token");
  showPage("login-page");
  $("login-password").value = "";
});

// ── Nav ──────────────────────────────────────────────
document.querySelectorAll(".nav-item").forEach(link => {
  link.addEventListener("click", e => {
    e.preventDefault();
    const page = link.dataset.page;
    showContentPage(page);
    if (page === "dashboard") loadDashboard();
    if (page === "books")     loadBooks();
    if (page === "issues")    loadIssues();
  });
});

// ══════════════════════════════════════════════════════
// DASHBOARD
// ══════════════════════════════════════════════════════
async function loadDashboard() {
  try {
    const stats = await apiFetch("/issues/stats");
    $("sv-total-books").textContent  = stats.total_books;
    $("sv-total-copies").textContent = stats.total_copies;
    $("sv-available").textContent    = stats.available;
    $("sv-issued").textContent       = stats.active_issues;
    $("sv-overdue").textContent      = stats.overdue;
    $("sv-total-issues").textContent = stats.total_issues;

    // Recent active issues
    const issues = await apiFetch("/issues/active");
    const container = $("recent-issues-container");
    if (issues.length === 0) {
      container.innerHTML = `<div class="empty-state"><div class="empty-icon">📚</div><p>No active issues right now</p></div>`;
      return;
    }
    const rows = issues.slice(0, 8).map(i => {
      const over = isOverdue(i.due_date, i.returned_at);
      return `<tr>
        <td><strong>${escHtml(i.book_title)}</strong><div class="cell-secondary">${escHtml(i.book_author)}</div></td>
        <td>${escHtml(i.student_name)}<div class="cell-secondary">${escHtml(i.student_id)}</div></td>
        <td>${formatDate(i.issued_at)}</td>
        <td>${formatDate(i.due_date)}</td>
        <td>${over
          ? `<span class="badge badge-red badge-dot">Overdue</span>`
          : `<span class="badge badge-amber badge-dot">Issued</span>`
        }</td>
      </tr>`;
    }).join("");

    container.innerHTML = `
      <table class="data-table">
        <thead><tr>
          <th>Book</th><th>Student</th><th>Issued On</th><th>Due Date</th><th>Status</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`;
  } catch (err) {
    showToast("Failed to load dashboard: " + err.message, "error");
  }
}

// ══════════════════════════════════════════════════════
// BOOKS
// ══════════════════════════════════════════════════════
async function loadBooks() {
  const container = $("books-table-container");
  container.innerHTML = `<div class="loading-state"><div class="spinner"></div><span>Loading books…</span></div>`;
  try {
    allBooks = await apiFetch("/books/");
    renderBooksTable(allBooks);
  } catch (err) {
    showToast("Failed to load books: " + err.message, "error");
  }
}

function renderBooksTable(books) {
  const container = $("books-table-container");
  if (books.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📖</div><p>No books found. Add your first book!</p></div>`;
    return;
  }
  const rows = books.map(b => {
    const avail = b.available_copies;
    const total = b.total_copies;
    const issued = total - avail;
    let badge;
    if (avail === 0)          badge = `<span class="badge badge-red badge-dot">Unavailable</span>`;
    else if (avail < total)   badge = `<span class="badge badge-amber badge-dot">${avail}/${total} Available</span>`;
    else                      badge = `<span class="badge badge-green badge-dot">${avail}/${total} Available</span>`;

    return `<tr>
      <td><strong>${escHtml(b.title)}</strong></td>
      <td>${escHtml(b.author)}</td>
      <td><span class="cell-secondary">${escHtml(b.isbn || "—")}</span></td>
      <td>${escHtml(b.genre || "—")}</td>
      <td>${badge}</td>
      <td>
        <div class="actions-cell">
          <button class="btn btn-secondary btn-sm" onclick="openEditBook(${b.id})">Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteBook(${b.id}, '${escHtml(b.title)}')">Delete</button>
        </div>
      </td>
    </tr>`;
  }).join("");

  container.innerHTML = `
    <table class="data-table">
      <thead><tr>
        <th>Title</th><th>Author</th><th>ISBN</th><th>Genre</th><th>Availability</th><th>Actions</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// Search
$("book-search").addEventListener("input", e => {
  const q = e.target.value.toLowerCase();
  const filtered = allBooks.filter(b =>
    b.title.toLowerCase().includes(q) ||
    b.author.toLowerCase().includes(q) ||
    (b.genre || "").toLowerCase().includes(q)
  );
  renderBooksTable(filtered);
});

// Add book button
$("add-book-btn").addEventListener("click", () => openBookModal(null));

function openBookModal(book) {
  const editing = !!book;
  openModal(editing ? "Edit Book" : "Add New Book", `
    <div class="form-group">
      <label for="bm-title">Title *</label>
      <input id="bm-title" type="text" placeholder="Book title" value="${escHtml(book?.title || '')}" required />
    </div>
    <div class="form-group">
      <label for="bm-author">Author *</label>
      <input id="bm-author" type="text" placeholder="Author name" value="${escHtml(book?.author || '')}" required />
    </div>
    <div class="form-group">
      <label for="bm-isbn">ISBN</label>
      <input id="bm-isbn" type="text" placeholder="978-XXXXXXXXXX" value="${escHtml(book?.isbn || '')}" />
    </div>
    <div class="form-group">
      <label for="bm-genre">Genre</label>
      <input id="bm-genre" type="text" placeholder="e.g. Technology, Fiction" value="${escHtml(book?.genre || '')}" />
    </div>
    <div class="form-group">
      <label for="bm-copies">Total Copies</label>
      <input id="bm-copies" type="number" min="1" value="${book?.total_copies || 1}" />
    </div>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="bm-save-btn" onclick="saveBook(${book?.id || 'null'})">
        ${editing ? "Save Changes" : "Add Book"}
      </button>
    </div>
  `);
}

async function saveBook(id) {
  const payload = {
    title:        $("bm-title").value.trim(),
    author:       $("bm-author").value.trim(),
    isbn:         $("bm-isbn").value.trim() || null,
    genre:        $("bm-genre").value.trim() || null,
    total_copies: parseInt($("bm-copies").value) || 1,
  };
  if (!payload.title || !payload.author) {
    showToast("Title and Author are required", "error");
    return;
  }
  const btn = $("bm-save-btn");
  btn.textContent = "Saving…";
  btn.disabled = true;
  try {
    if (id) {
      await apiFetch(`/books/${id}`, { method: "PUT", body: JSON.stringify(payload) });
      showToast("Book updated successfully!");
    } else {
      await apiFetch("/books/", { method: "POST", body: JSON.stringify(payload) });
      showToast("Book added successfully!");
    }
    closeModal();
    loadBooks();
  } catch (err) {
    showToast(err.message, "error");
    btn.textContent = id ? "Save Changes" : "Add Book";
    btn.disabled = false;
  }
}

async function openEditBook(id) {
  const book = allBooks.find(b => b.id === id);
  if (book) openBookModal(book);
}

async function deleteBook(id, title) {
  openModal("Delete Book", `
    <p style="color:var(--text-2);margin-bottom:24px;">
      Are you sure you want to delete <strong style="color:var(--text-1)">"${escHtml(title)}"</strong>?
      This action cannot be undone.
    </p>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" id="confirm-delete-btn" onclick="confirmDeleteBook(${id})">Delete Book</button>
    </div>
  `);
}

async function confirmDeleteBook(id) {
  const btn = $("confirm-delete-btn");
  btn.textContent = "Deleting…";
  btn.disabled = true;
  try {
    await apiFetch(`/books/${id}`, { method: "DELETE" });
    showToast("Book deleted");
    closeModal();
    loadBooks();
    if ($("page-dashboard") && !$("page-dashboard").classList.contains("hidden")) loadDashboard();
  } catch (err) {
    showToast(err.message, "error");
    btn.textContent = "Delete Book";
    btn.disabled = false;
  }
}

// ══════════════════════════════════════════════════════
// ISSUES
// ══════════════════════════════════════════════════════
async function loadIssues() {
  const container = $("issues-table-container");
  container.innerHTML = `<div class="loading-state"><div class="spinner"></div><span>Loading…</span></div>`;
  try {
    const endpoint = issueFilter === "active" ? "/issues/active" : "/issues/";
    const issues = await apiFetch(endpoint);
    renderIssuesTable(issues);
  } catch (err) {
    showToast("Failed to load issues: " + err.message, "error");
  }
}

function renderIssuesTable(issues) {
  const container = $("issues-table-container");
  if (issues.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><p>No ${issueFilter === 'active' ? 'active issues' : 'records'} found</p></div>`;
    return;
  }
  const rows = issues.map(i => {
    const returned = !!i.returned_at;
    const over = isOverdue(i.due_date, i.returned_at);
    let badge;
    if (returned)   badge = `<span class="badge badge-blue badge-dot">Returned</span>`;
    else if (over)  badge = `<span class="badge badge-red badge-dot">Overdue</span>`;
    else            badge = `<span class="badge badge-amber badge-dot">Issued</span>`;

    const returnBtn = !returned
      ? `<button class="btn btn-success btn-sm" onclick="returnBook(${i.id}, '${escHtml(i.book_title)}')">Return</button>`
      : `<span class="cell-secondary" style="font-size:0.78rem">${formatDate(i.returned_at)}</span>`;

    return `<tr>
      <td><strong>${escHtml(i.book_title)}</strong><div class="cell-secondary">${escHtml(i.book_author)}</div></td>
      <td>${escHtml(i.student_name)}<div class="cell-secondary">${escHtml(i.student_id)}</div></td>
      <td>${formatDate(i.issued_at)}</td>
      <td>${formatDate(i.due_date)}</td>
      <td>${badge}</td>
      <td>${returnBtn}</td>
    </tr>`;
  }).join("");

  const returnedHeader = issueFilter === "all"
    ? "<th>Returned On</th>"
    : "<th>Action</th>";

  container.innerHTML = `
    <table class="data-table">
      <thead><tr>
        <th>Book</th><th>Student</th><th>Issued On</th><th>Due Date</th><th>Status</th>${returnedHeader}
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// Tab switching
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    issueFilter = btn.dataset.filter;
    loadIssues();
  });
});

// Issue book button
$("issue-book-btn").addEventListener("click", openIssueModal);

async function openIssueModal() {
  // Load available books for dropdown
  let books = allBooks.filter(b => b.available_copies > 0);
  if (books.length === 0) {
    try { 
      const all = await apiFetch("/books/");
      books = all.filter(b => b.available_copies > 0);
    } catch(e) {}
  }

  if (books.length === 0) {
    showToast("No books currently available to issue", "error");
    return;
  }

  const options = books.map(b =>
    `<option value="${b.id}">${escHtml(b.title)} — ${escHtml(b.author)} (${b.available_copies} left)</option>`
  ).join("");

  openModal("Issue a Book", `
    <div class="form-group">
      <label for="im-book">Select Book *</label>
      <select id="im-book" style="width:100%;padding:11px 14px;background:var(--bg-3);border:1px solid var(--border-2);border-radius:8px;color:var(--text-1);font-size:0.95rem;outline:none;">
        ${options}
      </select>
    </div>
    <div class="form-group">
      <label for="im-student-name">Student Name *</label>
      <input id="im-student-name" type="text" placeholder="Full name" />
    </div>
    <div class="form-group">
      <label for="im-student-id">Student ID / Roll No *</label>
      <input id="im-student-id" type="text" placeholder="e.g. CS2024001" />
    </div>
    <p style="font-size:0.8rem;color:var(--text-3);margin-bottom:20px;">📅 Due date is automatically set to 14 days from today.</p>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="im-issue-btn" onclick="confirmIssue()">Issue Book</button>
    </div>
  `);
}

async function confirmIssue() {
  const payload = {
    book_id:      parseInt($("im-book").value),
    student_name: $("im-student-name").value.trim(),
    student_id:   $("im-student-id").value.trim(),
  };
  if (!payload.student_name || !payload.student_id) {
    showToast("Student name and ID are required", "error");
    return;
  }
  const btn = $("im-issue-btn");
  btn.textContent = "Issuing…";
  btn.disabled = true;
  try {
    await apiFetch("/issues/issue", { method: "POST", body: JSON.stringify(payload) });
    showToast("Book issued successfully! Due in 14 days.");
    closeModal();
    loadIssues();
    // Refresh book list if open
    loadBooks();
  } catch (err) {
    showToast(err.message, "error");
    btn.textContent = "Issue Book";
    btn.disabled = false;
  }
}

async function returnBook(issueId, title) {
  openModal("Return Book", `
    <p style="color:var(--text-2);margin-bottom:24px;">
      Confirm return of <strong style="color:var(--text-1)">"${escHtml(title)}"</strong>?
    </p>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">Cancel</button>
      <button class="btn btn-success" id="confirm-return-btn" onclick="confirmReturn(${issueId})">Confirm Return</button>
    </div>
  `);
}

async function confirmReturn(issueId) {
  const btn = $("confirm-return-btn");
  btn.textContent = "Processing…";
  btn.disabled = true;
  try {
    await apiFetch(`/issues/return/${issueId}`, { method: "POST" });
    showToast("Book returned successfully!");
    closeModal();
    loadIssues();
    loadBooks();
  } catch (err) {
    showToast(err.message, "error");
    btn.textContent = "Confirm Return";
    btn.disabled = false;
  }
}

// ══════════════════════════════════════════════════════
// MODAL HELPERS
// ══════════════════════════════════════════════════════
function openModal(title, bodyHtml) {
  $("modal-title").textContent = title;
  $("modal-body").innerHTML = bodyHtml;
  $("modal-overlay").classList.remove("hidden");
}

function closeModal() {
  $("modal-overlay").classList.add("hidden");
}

$("modal-close-btn").addEventListener("click", closeModal);
$("modal-overlay").addEventListener("click", e => {
  if (e.target === $("modal-overlay")) closeModal();
});

// ══════════════════════════════════════════════════════
// SECURITY HELPER
// ══════════════════════════════════════════════════════
function escHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ══════════════════════════════════════════════════════
// INIT — Auto-login if token exists
// ══════════════════════════════════════════════════════
(async function init() {
  if (token) {
    try {
      // Verify token is still valid
      await apiFetch("/issues/stats");
      showPage("app-page");
      loadDashboard();
    } catch {
      token = null;
      localStorage.removeItem("lm_token");
      showPage("login-page");
    }
  } else {
    showPage("login-page");
  }
})();
