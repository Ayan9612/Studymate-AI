// StudyMate AI — front-end interactivity only.
// Sends the user's message to your backend and renders whatever comes back.
// All actual AI / retrieval logic belongs in app.py and your ai/ folder —
// this file just talks to that backend over one endpoint.

const CHAT_API_ENDPOINT = "/api/chat"; // implement this route in app.py

// ---------- dom refs ----------

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const chatList = document.getElementById("chatList");
const quickTopics = document.getElementById("quickTopics");

const emptyState = document.getElementById("emptyState");
const chatView = document.getElementById("chatView");
const messagesEl = document.getElementById("messages");
const topbarTitle = document.getElementById("topbarTitle");

const heroInput = document.getElementById("heroInput");
const heroSendBtn = document.getElementById("heroSendBtn");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");

const newChatBtn = document.getElementById("newChatBtn");
const openSidebarBtn = document.getElementById("openSidebar");
const closeSidebarBtn = document.getElementById("closeSidebar");
const brandHome = document.getElementById("brandHome");


let sending = false;
let currentChatId = null;

function goToNewChat() {
  clearCurrentChat();
  heroInput.value = "";
  chatInput.value = "";
  heroInput.style.height = "auto";
  chatInput.style.height = "auto";
  messagesEl.innerHTML = "";
  toggleSendButtons();
  showEmptyState();
  // Remove active state from sidebar chats
  setActiveChatItem(null);
  closeSidebarMobile();
}

brandHome.addEventListener("click", goToNewChat);
brandHome.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    goToNewChat();
  }
});

// ---------- chat persistence ----------

function saveCurrentChat(chatId) {
  if (!chatId) return;

  currentChatId = String(chatId);

  // Remember the chat in the browser
  localStorage.setItem(
    "studymate_current_chat_id",
    String(chatId)
  );

  // Also put the chat ID in the URL
  const url = new URL(window.location.href);
  url.searchParams.set("chat_id", String(chatId));

  window.history.replaceState(
    {},
    "",
    url.toString()
  );
}


function getSavedChatId() {
  // First preference: chat ID in URL
  const url = new URL(window.location.href);
  const urlChatId = url.searchParams.get("chat_id");

  if (urlChatId) {
    return urlChatId;
  }

  // Second preference: localStorage
  return localStorage.getItem("studymate_current_chat_id");
}


function clearCurrentChat() {
  currentChatId = null;

  localStorage.removeItem(
    "studymate_current_chat_id"
  );

  const url = new URL(window.location.href);
  url.searchParams.delete("chat_id");

  window.history.replaceState(
    {},
    "",
    url.pathname + url.search + url.hash
  );
}

// ---------- view switching ----------

function showChatView(title) {
  emptyState.classList.add("hide");
  chatView.classList.add("show");
  if (title) topbarTitle.textContent = title;
}

function showEmptyState() {
  emptyState.classList.remove("hide");
  chatView.classList.remove("show");
  topbarTitle.textContent = "StudyMate AI";
  setActiveChatItem(null);
}

function setActiveChatItem(el) {
  document.querySelectorAll(".chat-item").forEach((btn) => btn.classList.remove("active"));
  if (el) el.classList.add("active");
}

// ---------- sidebar (mobile) ----------

function openSidebarMobile() {
  sidebar.classList.add("open");
  overlay.classList.add("show");
}
function closeSidebarMobile() {
  sidebar.classList.remove("open");
  overlay.classList.remove("show");
}

openSidebarBtn.addEventListener("click", openSidebarMobile);
closeSidebarBtn.addEventListener("click", closeSidebarMobile);
overlay.addEventListener("click", closeSidebarMobile);

// ---------- sidebar chat items ----------

chatList.addEventListener("click", async (e) => {
  const item = e.target.closest(".chat-item");
  if (!item) return;
  const chatId = item.dataset.chatId;
  if (!chatId) return;
  setActiveChatItem(item);
  await loadChat(chatId);
  closeSidebarMobile();
});

// async function loadChat(chatId) {
//   try {
//     const res = await fetch(`/api/chats/${chatId}`);
//     if (!res.ok) {
//       throw new Error("Failed to load chat");
//     }
//     const data = await res.json();
//     if (!data.success) {
//       throw new Error(data.error || "Failed to load chat");
//     }
//     const chat = data.chat;
//     currentChatId = chat.id;
//     topbarTitle.textContent = chat.title;
//     emptyState.classList.add("hide");
//     chatView.classList.add("show");
//     messagesEl.innerHTML = "";
//     chat.messages.forEach((message) => {
//       if (message.role === "user") {
//         appendUserMessage(message.content);
//       } else if (message.role === "assistant") {
//         appendAssistantMessage(message.content, []);
//       }
//     });
//     scrollMessagesToBottom();
//   } catch (err) {
//     console.error("Could not load chat:", err);
//   }
// }

// ---------- new chat ----------

newChatBtn.addEventListener("click", () => {
  clearCurrentChat();
  heroInput.value = "";
  chatInput.value = "";
  heroInput.style.height = "auto";
  chatInput.style.height = "auto";
  messagesEl.innerHTML = "";
  toggleSendButtons();
  showEmptyState();
  closeSidebarMobile();
});

// ---------- quick topic pills ----------

quickTopics.addEventListener("click", (e) => {
  const pill = e.target.closest(".topic-pill");
  if (!pill) return;
  sendMessage(pill.dataset.prompt);
});

// ---------- input state ----------

function toggleSendButtons() {
  heroSendBtn.disabled = heroInput.value.trim().length === 0;
  chatSendBtn.disabled = chatInput.value.trim().length === 0 || sending;
}

function autoGrow(el) {
  el.style.height = "auto";
  const newHeight = Math.min(el.scrollHeight, 200);
  el.style.height = newHeight + "px";

  const composer = el.closest(".composer");
  if (composer) {
    composer.classList.toggle("multiline", newHeight > 44);
  }
}

heroInput.addEventListener("input", () => { toggleSendButtons(); autoGrow(heroInput); });
chatInput.addEventListener("input", () => { toggleSendButtons(); autoGrow(chatInput); });

heroInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});
chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
});

heroSendBtn.addEventListener("click", () => sendMessage());
chatSendBtn.addEventListener("click", () => sendMessage());

// ---------- rendering messages ----------

function sparkSvg() {
  return '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L14.2 9.2L21 12L14.2 14.8L12 22L9.8 14.8L3 12L9.8 9.2L12 2Z"/></svg>';
}

function appendUserMessage(text) {
  const row = document.createElement("div");
  row.className = "msg-row user";
  const bubble = document.createElement("div");
  bubble.className = "bubble-user";
  bubble.textContent = text;
  row.appendChild(bubble);
  messagesEl.appendChild(row);
  scrollMessagesToBottom();
}

function appendAssistantMessage(text, sources) {
  const row = document.createElement("div");
  row.className = "msg-row assistant";

  const block = document.createElement("div");
  block.className = "assistant-block";

  const label = document.createElement("div");
  label.className = "assistant-label";
  label.innerHTML = `${sparkSvg()}<span>StudyMate</span>`;

  const bubble = document.createElement("div");
  bubble.className = "bubble-assistant";

  if (typeof marked !== "undefined" && typeof DOMPurify !== "undefined") {
    const rawHtml = marked.parse(text);
    bubble.innerHTML = DOMPurify.sanitize(rawHtml);
  } else {
    console.error("marked or DOMPurify failed to load — falling back to plain text.");
    bubble.textContent = text;
  }
    block.appendChild(label);
    block.appendChild(bubble);

  if (sources && sources.length) {
  const src = document.createElement("div");
  src.className = "sources";

  const label = document.createElement("span");
  label.className = "sources-label";
  label.textContent = "Sources:";
  src.appendChild(label);

  sources.forEach((source) => {
    if (!source || !source.url) return;

    const chip = document.createElement("a");

    chip.className = "source-chip";
    chip.href = source.url;
    chip.target = "_blank";
    chip.rel = "noopener noreferrer";

    chip.textContent = source.title || source.url;

    src.appendChild(chip);
  });

  block.appendChild(src);
}

  row.appendChild(block);
  messagesEl.appendChild(row);
  scrollMessagesToBottom();
}

function showTypingIndicator() {
  const row = document.createElement("div");
  row.className = "msg-row assistant";
  row.id = "typingRow";
  row.innerHTML = `
    <div class="assistant-block">
      <div class="assistant-label">${sparkSvg()}<span>StudyMate</span></div>
      <div class="typing-dots"><span></span><span></span><span></span></div>
    </div>`;
  messagesEl.appendChild(row);
  scrollMessagesToBottom();
}

function removeTypingIndicator() {
  const row = document.getElementById("typingRow");
  if (row) row.remove();
}

function scrollMessagesToBottom() {
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ---------- sending ----------

async function sendMessage(overrideText) {
  const fromHero = !emptyState.classList.contains("hide");
  const source = fromHero ? heroInput : chatInput;
  const text = (overrideText ?? source.value).trim();

  if (!text || sending) return;

  // Declare title outside the if block
  let title = null;

  if (fromHero) {
    title = truncateTitle(text);
    showChatView(title);
  }

  appendUserMessage(text);

  heroInput.value = "";
  chatInput.value = "";

  heroInput.style.height = "auto";
  chatInput.style.height = "auto";

  toggleSendButtons();

  sending = true;
  chatSendBtn.disabled = true;

  showTypingIndicator();

  try {
    const res = await fetch(CHAT_API_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: text,
        chat_id: currentChatId
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.error || data.answer || `Request failed: ${res.status}`
      );
    }

    removeTypingIndicator();

if (!data.success) {
    throw new Error(
        data.error || "Chat request failed."
    );
}

if (!data.chat_id) {
    throw new Error(
        "Server did not return a chat ID."
    );
}

if (!data.answer) {
    throw new Error(
        "Server did not return an answer."
    );
}

// Save chat ONLY after the server successfully
// generated the answer and committed the chat.
saveCurrentChat(data.chat_id);

console.log(
    "Current chat saved:",
    data.chat_id
);

// Add new chat to sidebar
if (fromHero) {
    addSidebarChatItem(
        title,
        data.chat_id
    );
}

// Finally display Gemini's answer
appendAssistantMessage(
    data.answer,
    data.sources || []
);

  } catch (err) {
    removeTypingIndicator();
    console.error("CHAT ERROR:", err);
    console.error("CHAT ERROR MESSAGE:", err.message);
    console.error("CHAT ERROR STACK:", err.stack);
    appendAssistantMessage(
        "Something went wrong reaching the server. Please try again.",
        []
    );
    console.error("Chat request error:", err);
  } finally {
    sending = false;
    toggleSendButtons();
  }
}

// ---------- profile popup ----------

const profileTrigger = document.getElementById("profileTrigger");
const profileMenu = document.getElementById("profileMenu");

profileTrigger.addEventListener("click", (e) => {
  e.stopPropagation();
  profileMenu.classList.toggle("show");
});

document.addEventListener("click", (e) => {
  if (!profileMenu.contains(e.target) && !profileTrigger.contains(e.target)) {
    profileMenu.classList.remove("show");
  }
});

// ---------- chat overflow menu ----------

const chatMenuBtn = document.getElementById("chatMenuBtn");
const chatMenuDropdown = document.getElementById("chatMenuDropdown");
const pinChatBtn = document.getElementById("pinChatBtn");
const pinChatText = document.getElementById("pinChatText");
const renameChatBtn = document.getElementById("renameChatBtn");
const deleteChatBtn = document.getElementById("deleteChatBtn");
const pinnedSection = document.getElementById("pinnedSection");
const pinnedChatList = document.getElementById("pinnedChatList");

chatMenuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  chatMenuDropdown.classList.toggle("show");
});

document.addEventListener("click", (e) => {
  if (!chatMenuDropdown.contains(e.target) && !chatMenuBtn.contains(e.target)) {
    chatMenuDropdown.classList.remove("show");
  }
});

// ---------- topbar profile popup ----------

const topbarAvatarBtn = document.getElementById("topbarAvatarBtn");
const topbarProfilePopup = document.getElementById("topbarProfilePopup");
const profilePopupGrid = document.getElementById("profilePopupGrid");
const popupName = document.getElementById("popupName");
const popupCountry = document.getElementById("popupCountry");
const popupAvatar = document.getElementById("popupAvatar");

let profileLoaded = false;

topbarAvatarBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const opening = !topbarProfilePopup.classList.contains("show");
  topbarProfilePopup.classList.toggle("show");
  if (opening && !profileLoaded) loadProfilePopup();
});

document.addEventListener("click", (e) => {
  if (!topbarProfilePopup.contains(e.target) && !topbarAvatarBtn.contains(e.target)) {
    topbarProfilePopup.classList.remove("show");
  }
});

async function loadProfilePopup() {
  profilePopupGrid.innerHTML = `<div class="profile-popup-empty">Loading...</div>`;
  try {
    const res = await fetch("/api/profile");
    if (!res.ok) throw new Error("Failed to load profile");
    const data = await res.json();

    if (!data.success || !data.profile) {
      profilePopupGrid.innerHTML = `<div class="profile-popup-empty">No profile yet. <a href="/profile">Create one</a> to get personalized answers</div>`;
      return;
    }

    const p = data.profile;
    profileLoaded = true;

    popupName.textContent = p.name || document.getElementById("topbarAvatarBtn").textContent;
    popupCountry.textContent = p.country || "—";

    const initials = (p.name || "?").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
    popupAvatar.textContent = initials;

    const rows = [
      ["Education", p.education_level],
      ["Field of Study", p.field_of_study],
      ["Target Degree", p.target_degree],
      ["Percentage", p.academic_percentage != null ? p.academic_percentage + "%" : null],
      ["Intake Year", p.intake_year],
      ["English Test", p.english_test],
      ["English Score", p.english_score],
      ["Preferred Countries", p.preferred_countries],
      ["Preferred Fields", p.preferred_fields],
      ["Budget", p.budget != null ? "$" + p.budget : null],
      ["Funding", p.funding_preference],
      ["Work Preference", p.work_preference === true ? "Yes" : p.work_preference === false ? "No" : null],
    ];

    profilePopupGrid.innerHTML = rows
      .filter(([, val]) => val !== null && val !== undefined && val !== "")
      .map(([label, val]) => `<div class="profile-popup-row"><span class="profile-popup-label">${label}</span><span class="profile-popup-value">${val}</span></div>`)
      .join("");
  } catch (err) {
    profilePopupGrid.innerHTML = `<div class="profile-popup-empty">Could not load profile.</div>`;
    console.error(err);
  }
}

function truncateTitle(text, maxWords = 6) {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text.trim();
  return words.slice(0, maxWords).join(" ") + "...";
}

function addSidebarChatItem(title, chatId) {
  // Remove active state from existing chats
  document.querySelectorAll(".chat-item").forEach((btn) => {
    btn.classList.remove("active");
  });
  // Prevent duplicate sidebar entries
  const existing = chatList.querySelector(
    `.chat-item[data-chat-id="${chatId}"]`
  );
  if (existing) {
    existing.classList.add("active");
    return;
  }
  const btn = document.createElement("button");
  btn.className = "chat-item dynamic-chat active";
  btn.textContent = title || "New Chat";
  btn.dataset.chatId = String(chatId);
  chatList.prepend(btn);
}

async function loadChat(chatId) {
  if (!chatId) {
    console.error("loadChat called without chat ID");
    return false;
  }

  try {
    console.log("Loading chat:", chatId);
    const res = await fetch(`/api/chats/${chatId}`);
    console.log("Load chat HTTP status:", res.status);
    if (!res.ok) {
      const errorText = await res.text();
      console.error("Load chat server response:", errorText);
      throw new Error(
        `Failed to load chat. HTTP ${res.status}`
      );
    }
    const data = await res.json();
    console.log("Loaded chat data:", data);
    if (!data.success || !data.chat) {
      throw new Error(
        data.error || "Chat data was not returned."
      );
    }
    const chat = data.chat;
    // IMPORTANT:
    // Save this chat as the current chat again.
    saveCurrentChat(chat.id);
    // Show chat interface
    emptyState.classList.add("hide");
    chatView.classList.add("show");
    // Set title
    topbarTitle.textContent =
      chat.title || "StudyMate AI";
    // Clear old messages
    messagesEl.innerHTML = "";
    // Rebuild conversation
    if (Array.isArray(chat.messages)) {
      chat.messages.forEach((message) => {
        if (message.role === "user") {
          appendUserMessage(
            message.content
          );
        } else if (message.role === "assistant") {
          appendAssistantMessage(
            message.content,
            message.sources || []
          );
        }
      });
    }
    scrollMessagesToBottom();
    console.log(
      "Chat successfully restored:",
      chat.id
    );
    return true;
  } catch (err) {
    console.error(
      "Could not load chat:",
      err
    );
    return false;
  }
}

// ---------- load all chats ----------

async function loadChats() {
  try {
    console.log("Loading all saved chats...");
    const res = await fetch("/api/chats");
    console.log("Load chats HTTP status:", res.status);
    if (!res.ok) {
      const errorText = await res.text();
      console.error("Load chats server response:", errorText);
      throw new Error(`Failed to load chats. HTTP ${res.status}`);
    }
    const data = await res.json();
    console.log("Loaded chats:", data);
    if (!data.success) {
      throw new Error(data.error || "Failed to load chats.");
    }
    // Remove existing dynamically-created chat items.
    // This prevents duplicates when initializeChat() runs.
    chatList
      .querySelectorAll(".chat-item.dynamic-chat")
      .forEach((item) => item.remove());
    const chats = Array.isArray(data.chats) ? data.chats : [];
    chats.sort((a, b) => {
    return new Date(b.updated_at) - new Date(a.updated_at);
    });
    chats.forEach((chat) => {
      const btn = document.createElement("button");
      btn.className = "chat-item dynamic-chat";
      btn.textContent = chat.title || "New Chat";
      btn.dataset.chatId = String(chat.id);
      chatList.appendChild(btn);
    });
    console.log(`Loaded ${chats.length} saved chats.`);
    return true;
  } catch (err) {
    console.error("Could not load chats:", err);
    return false;
  }
}

async function loadPinnedChats() {
  const pinnedSection = document.getElementById("pinnedChatsSection");
  const pinnedList = document.getElementById("pinnedChatList");
  const separator = document.getElementById("pinnedSeparator");
  if (!pinnedSection || !pinnedList || !separator) {
    return;
  }
  try {
    const res = await fetch("/api/chats");
    if (!res.ok) {
      throw new Error("Failed to load pinned chats.");
    }
    const data = await res.json();
    if (!data.success) {
      throw new Error(
        data.error || "Failed to load pinned chats."
      );
    }
    const chats = Array.isArray(data.chats) ? data.chats: [];
    const pinnedChats = chats.filter(chat => chat.is_pinned);
    // Clear only the separate pinned container
    pinnedList.innerHTML = "";
    // No pinned chats
    if (pinnedChats.length === 0) {
      pinnedSection.style.display = "none";
      separator.style.display = "none";
      return;
    }
    // Show pinned section
    pinnedSection.style.display = "block";
    separator.style.display = "block";
    // Create pinned chats
    pinnedChats.forEach(chat => {
      const item = createSidebarChatItem(chat, true);
      item.classList.add("pinned-chat-item");
      pinnedList.appendChild(item);
    });
  } catch (error) {
    console.error(
      "Could not load pinned chats:",
      error
    );
  }
}

async function restoreCurrentChat() {
  const savedChatId = getSavedChatId();
  console.log(
    "Chat ID found during page load:",
    savedChatId
  );
  if (!savedChatId) {
    console.log(
      "No previous chat found. Showing empty state."
    );
    showEmptyState();
    return;
  }
  const restored = await loadChat(savedChatId);
  if (!restored) {
    console.warn(
      "Could not restore saved chat:",
      savedChatId
    );
    // The saved ID is no longer valid.
    clearCurrentChat();
    showEmptyState();
    return;
  }
  // Highlight the restored chat
  const restoredItem = document.querySelector(
    `.chat-item[data-chat-id="${savedChatId}"]`
  );
  if (restoredItem) {
    setActiveChatItem(restoredItem);
  }
  console.log(
    "Current chat restored successfully:",
    savedChatId
  );
}

async function togglePinChat() {
  if (!currentChatId) {
    console.warn("No current chat to pin.");
    return;
  }
  try {
    const res = await fetch(
      `/api/chats/${currentChatId}/pin`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(
        data.error || "Failed to pin chat."
      );
    }
    updatePinButton(data.is_pinned);
    chatMenuDropdown.classList.remove("show");
    // Reload sidebar so pinned ordering/status is reflected
    await loadChats();
  } catch (err) {
    console.error("Pin chat error:", err);
    alert(err.message);
  }
}
function updatePinButton(isPinned) {
  if (isPinned) {
    pinChatText.textContent = "Unpin chat";
  } else {
    pinChatText.textContent = "Pin chat";
  }
}
pinChatBtn.addEventListener(
  "click",
  togglePinChat
);

async function renameCurrentChat() {
  if (!currentChatId) {
    console.warn("No current chat to rename.");
    return;
  }
  const sidebarItem = chatList.querySelector(
    `.chat-item[data-chat-id="${currentChatId}"]`
  );
  if (!sidebarItem) {
    console.warn("Current chat sidebar item not found.");
    return;
  }
  // Prevent creating multiple inputs
  if (sidebarItem.querySelector(".chat-rename-input")) {
    return;
  }
  const currentTitle = sidebarItem.textContent.trim();
  // Create input
  const input = document.createElement("input");
  input.type = "text";
  input.className = "chat-rename-input";
  input.value = currentTitle;
  input.maxLength = 200;
  // Replace title with input
  sidebarItem.textContent = "";
  sidebarItem.appendChild(input);
  input.focus();
  input.select();
  let finished = false;
  function cancelRename() {
    if (finished) return;
    finished = true;
    sidebarItem.textContent = currentTitle;
  }

  async function saveRename() {
    if (finished) return;
    const title = input.value.trim();
    // Empty title
    if (!title) {
      input.classList.add("error");
      setTimeout(() => {
        input.classList.remove("error");
      }, 300);
      input.focus();
      return;
    }
    // Same title
    if (title === currentTitle) {
      finished = true;
      sidebarItem.textContent = currentTitle;
      return;
    }
    input.disabled = true;
    try {
      const res = await fetch(
        `/api/chats/${currentChatId}/rename`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            title: title
          })
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.error || "Failed to rename chat."
        );
      }
      finished = true;
      // Update sidebar
      sidebarItem.textContent = data.chat.title;
      // Update topbar
      topbarTitle.textContent = data.chat.title;
      // Close menu
      chatMenuDropdown.classList.remove("show");
    } catch (err) {

      console.error("Rename chat error:", err);

      input.disabled = false;
      input.classList.add("error");

      setTimeout(() => {
        input.classList.remove("error");
      }, 400);

      input.focus();
    }
  }

  // Enter = save
  input.addEventListener("keydown", function(e) {

    if (e.key === "Enter") {
      e.preventDefault();
      saveRename();
    }

    if (e.key === "Escape") {
      e.preventDefault();
      cancelRename();
    }
  });

  // Click outside = save
  input.addEventListener("blur", function() {
    saveRename();
  });

  // Close dropdown
  chatMenuDropdown.classList.remove("show");
}

renameChatBtn.addEventListener(
  "click",
  renameCurrentChat
);

let chatPendingDeletion = null;


function openDeleteModal() {

  if (!currentChatId) {
    console.warn("No current chat to delete.");
    return;
  }

  chatPendingDeletion = currentChatId;

  deleteModal.classList.add("show");

  chatMenuDropdown.classList.remove("show");

  cancelDeleteBtn.focus();
}


function closeDeleteModal() {

  deleteModal.classList.remove("show");

  chatPendingDeletion = null;
}


async function confirmDeleteChat() {

  if (!chatPendingDeletion) {
    return;
  }

  const chatIdToDelete =
    chatPendingDeletion;

  confirmDeleteBtn.disabled = true;

  try {

    const res = await fetch(
      `/api/chats/${chatIdToDelete}`,
      {
        method: "DELETE"
      }
    );

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(
        data.error || "Failed to delete chat."
      );
    }

    // Remove sidebar item
    const sidebarItem =
      chatList.querySelector(
        `.chat-item[data-chat-id="${chatIdToDelete}"]`
      );

    if (sidebarItem) {
      sidebarItem.remove();
    }

    // If the deleted chat is still active
    if (currentChatId === chatIdToDelete) {

      clearCurrentChat();

      messagesEl.innerHTML = "";

      showEmptyState();
    }

    closeDeleteModal();

  } catch (err) {

    console.error("Delete chat error:", err);

    // Don't use browser alert.
    // Keep modal open so the user can try again.
    confirmBtnError(err.message);

  } finally {

    confirmDeleteBtn.disabled = false;
  }
}


function confirmBtnError(message) {

  const originalText =
    confirmDeleteBtn.textContent;

  confirmDeleteBtn.textContent =
    "Failed";

  setTimeout(() => {

    confirmDeleteBtn.textContent =
      originalText;

  }, 1500);
}


deleteChatBtn.addEventListener(
  "click",
  openDeleteModal
);


cancelDeleteBtn.addEventListener(
  "click",
  closeDeleteModal
);


confirmDeleteBtn.addEventListener(
  "click",
  confirmDeleteChat
);


// Clicking outside the modal closes it
deleteModal.addEventListener(
  "click",
  function(e) {

    if (e.target === deleteModal) {
      closeDeleteModal();
    }

  }
);


// Escape closes delete modal
document.addEventListener(
  "keydown",
  function(e) {

    if (
      e.key === "Escape" &&
      deleteModal.classList.contains("show")
    ) {
      closeDeleteModal();
    }

  }
);

function createChatItem(chat) {
  const item =document.createElement("button");
  item.type = "button";
  item.className = "chat-item";
  item.dataset.chatId = chat.id;
  item.textContent = chat.title;
  if (chat.id === currentChatId) {
    item.classList.add("active");
  }
  item.addEventListener("click", () => {
    loadChat(chat.id);
  });
  return item;
}

function createSidebarChatItem(chat, isPinned = false) {
  const item = document.createElement("button");

  item.type = "button";
  item.className = "chat-item";
  item.dataset.chatId = chat.id;

  if (String(chat.id) === String(currentChatId)) {
    item.classList.add("active");
  }

  // Chat title
  const title = document.createElement("span");
  title.className = "chat-item-title";
  title.textContent = chat.title;

  item.appendChild(title);

  // Pin icon
 // Three-dot menu for pinned chats
if (isPinned) {
  const menuWrapper = document.createElement("div");
  menuWrapper.className = "pinned-chat-menu-wrapper";
  const menuButton = document.createElement("button");
  menuButton.type = "button";
  menuButton.className = "pinned-chat-menu-btn";
  menuButton.setAttribute("aria-label", "Chat options");
  menuButton.innerHTML = `
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="5" cy="12" r="1.5"></circle>
      <circle cx="12" cy="12" r="1.5"></circle>
      <circle cx="19" cy="12" r="1.5"></circle>
    </svg>
  `;
  const menu = document.createElement("div");
  menu.className = "pinned-chat-menu";
  menu.innerHTML = `
    <button
      type="button"
      class="pinned-chat-menu-item unpin-chat-btn"
    >
      Unpin chat
    </button>
  `;
  menuButton.addEventListener("click", (event) => {
    event.stopPropagation();
    // Close other pinned menus
    document
      .querySelectorAll(".pinned-chat-menu.show")
      .forEach((otherMenu) => {
        if (otherMenu !== menu) {
          otherMenu.classList.remove("show");
        }
      });
    menu.classList.toggle("show");
  });
  const unpinButton = menu.querySelector(".unpin-chat-btn");
  unpinButton.addEventListener("click", async (event) => {
    event.stopPropagation();
    menu.classList.remove("show");
    try {
      const res = await fetch(
        `/api/chats/${chat.id}/pin`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json"
          }
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          data.error || "Failed to unpin chat."
        );
      }
      // Refresh both sidebar sections
      await loadChats();
      await loadPinnedChats();
    } catch (err) {
      console.error(
        "Unpin chat error:",
        err
      );
    }
  });
  menuWrapper.appendChild(menuButton);
  menuWrapper.appendChild(menu);
  item.appendChild(menuWrapper);
}
  // Open chat
  item.addEventListener("click", () => {
    openChatFromSidebar(chat.id);
  });

  return item;
}
document.addEventListener("click", () => {

  document
    .querySelectorAll(".pinned-chat-menu.show")
    .forEach((menu) => {
      menu.classList.remove("show");
    });

});

function openChatFromSidebar(chatId) {
  window.location.href = `/?chat_id=${chatId}`;
}

// ---------- settings submenu toggle ----------

const settingsToggleBtn = document.getElementById("settingsToggleBtn");
const settingsSubmenu = document.getElementById("settingsSubmenu");
const settingsChevron = document.querySelector(".settings-chevron");

settingsToggleBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  settingsSubmenu.classList.toggle("open");
  settingsChevron.classList.toggle("open");
});

// ---------- gear icon settings popup ----------

const gearSettingsBtn = document.getElementById("gearSettingsBtn");
const gearSettingsPopup = document.getElementById("gearSettingsPopup");

gearSettingsBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  gearSettingsPopup.classList.toggle("show");
});

document.addEventListener("click", (e) => {
  if (!gearSettingsPopup.contains(e.target) && !gearSettingsBtn.contains(e.target)) {
    gearSettingsPopup.classList.remove("show");
  }
});

// ---------- init ----------

async function initializeChat() {
  console.log("=================================");
  console.log("StudyMate initialization started");
  console.log("=================================");

  toggleSendButtons();
  await loadChats();
  await restoreCurrentChat();
  await loadPinnedChats();

  console.log("=================================");
  console.log("StudyMate initialization complete");
  console.log("=================================");
}
initializeChat().catch((err) => {
  console.error(
    "FATAL INITIALIZATION ERROR:",
    err
  );
});