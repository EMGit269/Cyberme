const state = {
  conversations: [],
  quickPrompts: [],
  activeConversationId: null,
  activeView: "chat",
  messages: [],
  currentStatus: "",
  currentLabel: "",
  currentFriendId: "",
  currentUpdatedAt: "",
  isSending: false
};

const messageList = document.getElementById("messageList");
const messageInput = document.getElementById("messageInput");
const composerForm = document.getElementById("composerForm");
const historyList = document.getElementById("historyList");
const quickActions = document.getElementById("quickActions");
const conversationSubtitle = document.getElementById("conversationSubtitle");
const conversationTitle = document.getElementById("conversationTitle");
const errorBanner = document.getElementById("errorBanner");
const createConversationButton = document.getElementById("createConversationButton");
const chatTabButton = document.getElementById("chatTabButton");
const friendsTabButton = document.getElementById("friendsTabButton");
const friendModal = document.getElementById("friendModal");
const friendModalBackdrop = document.getElementById("friendModalBackdrop");
const closeFriendModalButton = document.getElementById("closeFriendModalButton");
const cancelFriendButton = document.getElementById("cancelFriendButton");
const friendForm = document.getElementById("friendForm");
const friendIdInput = document.getElementById("friendIdInput");
const openMapPageLink = document.getElementById("openMapPageLink");
const chatView = document.getElementById("chatView");
const friendInfoView = document.getElementById("friendInfoView");
const friendInfoAvatar = document.getElementById("friendInfoAvatar");
const friendInfoName = document.getElementById("friendInfoName");
const friendInfoStatus = document.getElementById("friendInfoStatus");
const friendInfoId = document.getElementById("friendInfoId");
const friendInfoUpdatedAt = document.getElementById("friendInfoUpdatedAt");
const friendInfoLabel = document.getElementById("friendInfoLabel");
const friendInfoSummary = document.getElementById("friendInfoSummary");

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json"
    },
    ...options
  });

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    let message = `Request failed: ${response.status}`;
    if (payload && typeof payload === "object") {
      message = payload.error || message;
    } else if (text) {
      message = text;
    }
    throw new Error(message);
  }

  return payload;
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.hidden = false;
}

function clearError() {
  errorBanner.hidden = true;
  errorBanner.textContent = "";
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatClock(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function formatMessageTimestamp(timestamp) {
  if (!timestamp) return "";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTargetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayDiff = Math.floor((startOfToday - startOfTargetDay) / 86400000);
  const timeText = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);

  if (dayDiff === 0) {
    return timeText;
  }

  if (dayDiff === 1) {
    return `昨天 ${timeText}`;
  }

  if (dayDiff > 1 && dayDiff < 7) {
    const weekdayText = new Intl.DateTimeFormat("zh-CN", {
      weekday: "long"
    }).format(date);
    return `${weekdayText} ${timeText}`;
  }

  if (date.getFullYear() === now.getFullYear()) {
    const monthDayText = new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit"
    }).format(date);
    return `${monthDayText} ${timeText}`;
  }

  const fullDateText = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
  return `${fullDateText} ${timeText}`;
}

function formatDateTime(timestamp) {
  if (!timestamp) return "-";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function getVisibleConversations() {
  if (state.activeView === "friends") {
    return [...state.conversations].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  return state.conversations
    .filter((conversation) => Boolean(conversation.lastMessage))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function getConversationPreview(conversation) {
  if (conversation.lastMessage) return conversation.lastMessage;
  if (conversation.friendId) return `ID ${conversation.friendId}`;
  return conversation.statusText || "暂无消息";
}

function getFriendCardMeta(conversation) {
  return conversation.friendId ? `ID ${conversation.friendId}` : "未绑定 ID";
}

function getFriendCardPreview(conversation) {
  if (conversation.statusText) return conversation.statusText;
  if (conversation.friendId) return `好友编号 ${conversation.friendId}`;
  return "暂无好友信息";
}

function renderSidebarTabs() {
  const isChat = state.activeView === "chat";
  chatTabButton.classList.toggle("is-active", isChat);
  friendsTabButton.classList.toggle("is-active", !isChat);
  chatTabButton.setAttribute("aria-selected", String(isChat));
  friendsTabButton.setAttribute("aria-selected", String(!isChat));
}

function renderMainView() {
  const isChat = state.activeView === "chat";
  chatView.hidden = !isChat;
  friendInfoView.hidden = isChat;
}

function renderFriendInfo() {
  friendInfoAvatar.textContent = (state.currentLabel || "E").slice(0, 1).toUpperCase();
  friendInfoName.textContent = state.currentLabel || "暂无好友";
  friendInfoStatus.textContent = state.currentStatus || "请选择一个好友查看信息";
  friendInfoId.textContent = state.currentFriendId || "-";
  friendInfoUpdatedAt.textContent = formatDateTime(state.currentUpdatedAt);
  friendInfoLabel.textContent = state.currentLabel || "-";
  friendInfoSummary.textContent = state.currentStatus || "暂无状态信息";
}

function updateMapPageLink() {
  if (!state.activeConversationId) {
    openMapPageLink.href = "./map.html";
    openMapPageLink.classList.add("is-disabled");
    openMapPageLink.setAttribute("aria-disabled", "true");
    return;
  }

  const url = new URL("./map.html", window.location.href);
  url.searchParams.set("conversationId", state.activeConversationId);
  if (state.currentFriendId) {
    url.searchParams.set("friendId", state.currentFriendId);
  }

  openMapPageLink.href = url.pathname + url.search;
  openMapPageLink.classList.remove("is-disabled");
  openMapPageLink.setAttribute("aria-disabled", "false");
}

function renderHistory() {
  renderSidebarTabs();
  const conversations = getVisibleConversations();

  if (!conversations.length) {
    historyList.innerHTML = state.activeView === "chat"
      ? '<div class="history-empty">还没有聊天记录，先新增一个好友开始对话。</div>'
      : '<div class="history-empty">还没有好友，点击右上角“新增好友”。</div>';
    return;
  }

  historyList.innerHTML = conversations.map((conversation) => `
    <button class="history-item ${conversation.id === state.activeConversationId ? "is-active" : ""}" data-topic="${escapeHtml(conversation.id)}" type="button">
      <span class="history-item-avatar">${escapeHtml(conversation.avatar || "E")}</span>
      <span class="history-item-body">
        <span class="history-item-head">
          <span class="history-item-title">${escapeHtml(conversation.name || conversation.label)}</span>
          <span class="history-item-meta">${escapeHtml(state.activeView === "friends" ? getFriendCardMeta(conversation) : formatClock(conversation.updatedAt))}</span>
        </span>
        <span class="history-item-foot">
          <span class="history-item-preview">${escapeHtml(state.activeView === "friends" ? getFriendCardPreview(conversation) : getConversationPreview(conversation))}</span>
          <span class="history-item-actions">
            <span class="history-item-action" data-action="rename" data-id="${escapeHtml(conversation.id)}" role="button" tabindex="0" aria-label="重命名">✎</span>
            <span class="history-item-action is-danger" data-action="delete" data-id="${escapeHtml(conversation.id)}" role="button" tabindex="0" aria-label="删除">×</span>
          </span>
        </span>
      </span>
    </button>
  `).join("");

  Array.from(historyList.querySelectorAll(".history-item")).forEach((button) => {
    button.addEventListener("click", () => {
      const { topic } = button.dataset;
      if (topic && topic !== state.activeConversationId) {
        loadConversation(topic);
      }
    });
  });

  Array.from(historyList.querySelectorAll(".history-item-action")).forEach((control) => {
    const run = async () => {
      const id = control.dataset.id;
      const action = control.dataset.action;
      if (!id || !action) return;
      if (action === "rename") await handleRenameConversation(id);
      if (action === "delete") await handleDeleteConversation(id);
    };

    control.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      run();
    });

    control.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        run();
      }
    });
  });
}

function renderQuickActions() {
  quickActions.innerHTML = state.quickPrompts.map((prompt) => `
    <button class="quick-action" type="button" data-prompt="${escapeHtml(prompt)}">
      ${escapeHtml(prompt)}
    </button>
  `).join("");

  Array.from(quickActions.querySelectorAll(".quick-action")).forEach((button) => {
    button.addEventListener("click", () => {
      messageInput.value = button.dataset.prompt || "";
      messageInput.focus();
    });
  });
}

function renderMessages() {
  const pieces = [];
  let lastShownTime = null;

  state.messages.forEach((item) => {
    const currentTime = item.createdAt ? new Date(item.createdAt).getTime() : null;
    const shouldShowTime = currentTime && (!lastShownTime || currentTime - lastShownTime >= 15 * 60 * 1000);

    if (shouldShowTime) {
      pieces.push(`<div class="dialog-time">${escapeHtml(formatMessageTimestamp(item.createdAt))}</div>`);
      lastShownTime = currentTime;
    }

    pieces.push(`
      <div class="message-row ${item.role === "user" ? "is-user" : "is-agent"}">
        ${item.role === "agent" ? `<div class="message-avatar">${escapeHtml((state.currentLabel || "E").slice(0, 1))}</div>` : ""}
        <div class="message-bubble">${escapeHtml(item.text)}</div>
      </div>
    `);
  });

  messageList.innerHTML = pieces.join("");
  messageList.scrollTop = messageList.scrollHeight;
}

function clearConversationState() {
  state.activeConversationId = null;
  state.messages = [];
  state.currentStatus = "";
  state.currentLabel = "";
  state.currentFriendId = "";
  state.currentUpdatedAt = "";
  conversationTitle.textContent = "暂无好友";
  conversationSubtitle.textContent = "先新增一个好友开始体验";
  renderHistory();
  renderMessages();
  renderFriendInfo();
  renderMainView();
  updateMapPageLink();
  setSending(false);
}

function syncConversationSummary(summary) {
  const index = state.conversations.findIndex((item) => item.id === summary.id);
  if (index === -1) {
    state.conversations.unshift(summary);
  } else {
    state.conversations[index] = summary;
  }
  state.conversations.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

function setConversationState(payload) {
  if (!payload || !payload.conversation) {
    clearConversationState();
    return;
  }

  state.activeConversationId = payload.conversation.id;
  state.messages = payload.conversation.messages || [];
  state.currentStatus = payload.conversation.statusText || "";
  state.currentLabel = payload.conversation.name || payload.conversation.label || "";
  state.currentFriendId = payload.conversation.friendId || "";
  state.currentUpdatedAt = payload.conversation.updatedAt || "";

  conversationTitle.textContent = state.currentLabel || "未命名好友";
  conversationSubtitle.textContent = state.currentStatus || "可开始对话";

  if (payload.summary) {
    syncConversationSummary(payload.summary);
  }

  renderHistory();
  renderMessages();
  renderFriendInfo();
  renderMainView();
  updateMapPageLink();
}

async function bootstrap() {
  clearError();
  const payload = await request("/api/bootstrap");
  state.conversations = payload.conversations || [];
  state.quickPrompts = payload.quickPrompts || [];
  renderQuickActions();
  if (payload.conversation) {
    setConversationState(payload);
  } else {
    clearConversationState();
  }
}

async function loadConversation(conversationId) {
  clearError();
  const payload = await request(`/api/conversations/${encodeURIComponent(conversationId)}`);
  setConversationState(payload);
}

function appendLocalMessage(role, text) {
  state.messages = [...state.messages, { role, text, createdAt: new Date().toISOString() }];
  renderMessages();
}

function setSending(isSending) {
  state.isSending = isSending;
  messageInput.disabled = isSending || !state.activeConversationId || state.activeView !== "chat";
  composerForm.querySelector(".send-button").disabled = isSending || !state.activeConversationId || state.activeView !== "chat";
}

function openFriendModal() {
  friendModal.hidden = false;
  friendIdInput.value = "";
  friendIdInput.focus();
}

function closeFriendModal() {
  friendModal.hidden = true;
}

async function handleSubmit(event) {
  event.preventDefault();
  if (state.activeView !== "chat") return;

  const text = messageInput.value.trim();
  if (!text || !state.activeConversationId) return;

  clearError();
  appendLocalMessage("user", text);
  messageInput.value = "";
  setSending(true);
  conversationSubtitle.textContent = "对方正在输入中...";

  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(state.activeConversationId)}/messages`, {
      method: "POST",
      body: JSON.stringify({ text })
    });
    setConversationState(payload);
  } catch (error) {
    showError(`发送失败：${error.message}`);
    state.messages = state.messages.slice(0, -1);
    renderMessages();
    conversationSubtitle.textContent = state.currentStatus || "可开始对话";
  } finally {
    setSending(false);
    messageInput.focus();
  }
}

async function handleCreateConversation(friendId) {
  clearError();
  try {
    const payload = await request("/api/conversations", {
      method: "POST",
      body: JSON.stringify({ friendId })
    });
    state.activeView = "friends";
    closeFriendModal();
    setConversationState(payload);
    setSending(false);
  } catch (error) {
    showError(`新增好友失败：${error.message}`);
  }
}

async function handleRenameConversation(conversationId) {
  const target = state.conversations.find((item) => item.id === conversationId);
  if (!target) return;

  const nextLabel = window.prompt("输入好友名称", target.name || target.label);
  if (!nextLabel) return;

  clearError();
  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(conversationId)}`, {
      method: "PATCH",
      body: JSON.stringify({ label: nextLabel })
    });

    if (conversationId === state.activeConversationId) {
      setConversationState(payload);
    } else if (payload.summary) {
      syncConversationSummary(payload.summary);
      renderHistory();
      renderFriendInfo();
    }
  } catch (error) {
    showError(`重命名失败：${error.message}`);
  }
}

async function handleDeleteConversation(conversationId) {
  const target = state.conversations.find((item) => item.id === conversationId);
  if (!target) return;

  const confirmed = window.confirm(`删除好友“${target.name || target.label}”？`);
  if (!confirmed) return;

  clearError();
  try {
    const payload = await request(`/api/conversations/${encodeURIComponent(conversationId)}`, {
      method: "DELETE"
    });

    state.conversations = payload.conversations || [];

    if (conversationId === state.activeConversationId) {
      if (payload.conversation) {
        setConversationState(payload);
      } else {
        clearConversationState();
      }
    } else {
      renderHistory();
    }
  } catch (error) {
    showError(`删除失败：${error.message}`);
  }
}

function handleFriendFormSubmit(event) {
  event.preventDefault();
  const friendId = friendIdInput.value.trim();
  if (!/^\d{8}$/.test(friendId)) {
    showError("好友 ID 需要是 8 位数字。");
    friendIdInput.focus();
    return;
  }
  handleCreateConversation(friendId);
}

function handleViewSwitch(view) {
  state.activeView = view;
  renderHistory();
  renderMainView();
  setSending(false);
}

openMapPageLink.addEventListener("click", (event) => {
  if (!state.activeConversationId) {
    event.preventDefault();
  }
});

composerForm.addEventListener("submit", handleSubmit);
createConversationButton.addEventListener("click", openFriendModal);
chatTabButton.addEventListener("click", () => handleViewSwitch("chat"));
friendsTabButton.addEventListener("click", () => handleViewSwitch("friends"));
closeFriendModalButton.addEventListener("click", closeFriendModal);
cancelFriendButton.addEventListener("click", closeFriendModal);
friendModalBackdrop.addEventListener("click", closeFriendModal);
friendForm.addEventListener("submit", handleFriendFormSubmit);
friendIdInput.addEventListener("input", () => {
  friendIdInput.value = friendIdInput.value.replace(/\D+/g, "").slice(0, 8);
});

bootstrap().then(() => {
  renderMainView();
  setSending(false);
}).catch((error) => {
  showError(`初始化失败：${error.message}`);
});
