(() => {
  "use strict";

  const STORAGE_KEY = "minimalist_todo_tasks";
  const STATUSES = ["todo", "process", "done"];
  const PRIORITY_ORDER = {
    high: 0,
    medium: 1,
    low: 2,
  };
  const PRIORITY_LABELS = {
    high: "High",
    medium: "Medium",
    low: "Low",
  };
  const CATEGORY_LABELS = {
    work: "工作",
    life: "生活",
  };

  /** @type {Array<{id: string, title: string, assignee: string, category: "work" | "life", priority: "high" | "medium" | "low", status: "todo" | "process" | "done", createdAt: number}>} */
  let tasks = loadTasks();
  let currentFilter = "all";
  let draggedTaskId = null;

  // DOM references
  const todayDateEl = document.getElementById("today-date");
  const remainingBadgeEl = document.getElementById("remaining-badge");
  const taskFormEl = document.getElementById("task-form");
  const taskInputEl = document.getElementById("task-input");
  const assigneeInputEl = document.getElementById("assignee-input");
  const categorySelectEl = document.getElementById("category-select");
  const prioritySelectEl = document.getElementById("priority-select");
  const filterTabEls = document.querySelectorAll(".filter-tab");
  const countAllEl = document.getElementById("count-all");
  const countWorkEl = document.getElementById("count-work");
  const countLifeEl = document.getElementById("count-life");
  const columnEls = document.querySelectorAll(".board-column");
  const columnListEls = {
    todo: document.getElementById("list-todo"),
    process: document.getElementById("list-process"),
    done: document.getElementById("list-done"),
  };
  const columnCountEls = {
    todo: document.getElementById("count-todo"),
    process: document.getElementById("count-process"),
    done: document.getElementById("count-done"),
  };
  const footerSummaryEl = document.getElementById("footer-summary");
  const clearCompletedBtn = document.getElementById("clear-completed");

  function isValidStatus(value) {
    return value === "todo" || value === "process" || value === "done";
  }

  function isValidPriority(value) {
    return value === "high" || value === "medium" || value === "low";
  }

  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.title === "string" &&
            (item.category === "work" || item.category === "life") &&
            typeof item.createdAt === "number"
        )
        .map((item) => {
          const status = isValidStatus(item.status)
            ? item.status
            : item.completed
            ? "done"
            : "todo";
          const priority = isValidPriority(item.priority)
            ? item.priority
            : "medium";
          return {
            id: item.id,
            title: item.title,
            assignee: typeof item.assignee === "string" ? item.assignee : "",
            category: item.category,
            priority,
            status,
            createdAt: item.createdAt,
          };
        });
    } catch {
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota or private mode errors gracefully
    }
  }

  function generateId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function addTask(title, category, assignee = "", priority = "medium") {
    const trimmed = title.trim();
    if (!trimmed) return;
    const validCategory = category === "life" ? "life" : "work";
    const validPriority = isValidPriority(priority) ? priority : "medium";
    const trimmedAssignee = assignee.trim();

    tasks.unshift({
      id: generateId(),
      title: trimmed,
      assignee: trimmedAssignee,
      category: validCategory,
      priority: validPriority,
      status: "todo",
      createdAt: Date.now(),
    });
    saveTasks();
    render();
  }

  function moveTask(id, targetStatus) {
    if (!isValidStatus(targetStatus)) return;
    const target = tasks.find((task) => task.id === id);
    if (!target || target.status === targetStatus) return;
    target.status = targetStatus;
    saveTasks();
    render();
  }

  function deleteTask(id) {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
    render();
  }

  function clearCompleted() {
    tasks = tasks.filter((task) => task.status !== "done");
    saveTasks();
    render();
  }

  function setFilter(filter) {
    if (filter !== "all" && filter !== "work" && filter !== "life") return;
    currentFilter = filter;
    render();
  }

  function getFilteredTasks() {
    if (currentFilter === "all") return tasks;
    return tasks.filter((task) => task.category === currentFilter);
  }

  function formatToday() {
    const now = new Date();
    return now.toLocaleDateString("zh-TW", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "short",
    });
  }

  function clearDragHighlights() {
    columnEls.forEach((col) => col.classList.remove("is-drag-over"));
  }

  function createTaskCard(task) {
    const card = document.createElement("article");
    card.className = `task-card${task.status === "done" ? " is-done" : ""}`;
    card.dataset.id = task.id;
    card.draggable = true;
    card.setAttribute("role", "listitem");

    card.addEventListener("dragstart", (event) => {
      draggedTaskId = task.id;
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
      }
      requestAnimationFrame(() => {
        card.classList.add("is-dragging");
      });
    });

    card.addEventListener("dragend", () => {
      draggedTaskId = null;
      card.classList.remove("is-dragging");
      clearDragHighlights();
    });

    const top = document.createElement("div");
    top.className = "card-top";

    const title = document.createElement("p");
    title.className = "task-title";
    title.textContent = task.title;

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-button";
    deleteBtn.textContent = "×";
    deleteBtn.setAttribute("aria-label", `刪除「${task.title}」`);
    deleteBtn.addEventListener("click", () => deleteTask(task.id));

    top.append(title, deleteBtn);

    const meta = document.createElement("div");
    meta.className = "card-meta";

    const priorityBadge = document.createElement("span");
    priorityBadge.className = `task-priority is-${task.priority}`;
    priorityBadge.textContent = PRIORITY_LABELS[task.priority];
    meta.append(priorityBadge);

    const categoryBadge = document.createElement("span");
    categoryBadge.className = `task-category is-${task.category}`;
    categoryBadge.textContent = CATEGORY_LABELS[task.category];
    meta.append(categoryBadge);

    if (task.assignee) {
      const assigneeBadge = document.createElement("span");
      assigneeBadge.className = "task-assignee";
      assigneeBadge.textContent = task.assignee;
      assigneeBadge.title = `負責人：${task.assignee}`;
      meta.append(assigneeBadge);
    }

    card.append(top, meta);
    return card;
  }

  function render() {
    const totalCount = tasks.length;
    const workCount = tasks.filter((t) => t.category === "work").length;
    const lifeCount = tasks.filter((t) => t.category === "life").length;
    const doneCount = tasks.filter((t) => t.status === "done").length;
    const activeCount = totalCount - doneCount;

    // Header & filter counts
    remainingBadgeEl.textContent = `${activeCount} 項進行中`;
    countAllEl.textContent = String(totalCount);
    countWorkEl.textContent = String(workCount);
    countLifeEl.textContent = String(lifeCount);

    filterTabEls.forEach((tab) => {
      const isActive = tab.dataset.filter === currentFilter;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-pressed", String(isActive));
    });

    // Columns
    const visibleTasks = getFilteredTasks();
    STATUSES.forEach((status) => {
      const listEl = columnListEls[status];
      const countEl = columnCountEls[status];
      const columnTasks = visibleTasks
        .filter((t) => t.status === status)
        .sort((a, b) => {
          const priorityDiff =
            PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
          if (priorityDiff !== 0) return priorityDiff;
          return b.createdAt - a.createdAt;
        });
      countEl.textContent = String(columnTasks.length);

      if (columnTasks.length === 0) {
        const empty = document.createElement("p");
        empty.className = "column-empty";
        empty.textContent = "拖曳任務卡片至此";
        listEl.replaceChildren(empty);
      } else {
        listEl.replaceChildren(...columnTasks.map(createTaskCard));
      }
    });

    // Footer
    if (totalCount === 0) {
      footerSummaryEl.textContent = "尚無任務";
    } else if (activeCount === 0) {
      footerSummaryEl.textContent = "太棒了，所有任務已完成";
    } else {
      const todoTotal = tasks.filter((t) => t.status === "todo").length;
      const processTotal = tasks.filter((t) => t.status === "process").length;
      footerSummaryEl.textContent = `To-do ${todoTotal} ・ process ${processTotal} ・ done ${doneCount}`;
    }

    clearCompletedBtn.hidden = doneCount === 0;
  }

  // Drag & drop events on columns
  columnEls.forEach((column) => {
    const targetStatus = column.dataset.status;

    column.addEventListener("dragover", (event) => {
      event.preventDefault();
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "move";
      }
      column.classList.add("is-drag-over");
    });

    column.addEventListener("dragleave", (event) => {
      if (!column.contains(event.relatedTarget)) {
        column.classList.remove("is-drag-over");
      }
    });

    column.addEventListener("drop", (event) => {
      event.preventDefault();
      clearDragHighlights();
      const transferId = event.dataTransfer
        ? event.dataTransfer.getData("text/plain")
        : "";
      const taskId = transferId || draggedTaskId;
      draggedTaskId = null;
      if (taskId) {
        moveTask(taskId, targetStatus);
      }
    });
  });

  // Event bindings
  taskFormEl.addEventListener("submit", (event) => {
    event.preventDefault();
    addTask(
      taskInputEl.value,
      categorySelectEl.value,
      assigneeInputEl.value,
      prioritySelectEl.value
    );
    taskInputEl.value = "";
    assigneeInputEl.value = "";
    prioritySelectEl.value = "medium";
    taskInputEl.focus();
  });

  filterTabEls.forEach((tab) => {
    tab.addEventListener("click", () => {
      setFilter(tab.dataset.filter);
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);

  // Initialize
  todayDateEl.textContent = formatToday();
  render();
})();
