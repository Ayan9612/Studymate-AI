// ---------- shared sidebar behavior (mobile drawer + profile popup) ----------

// ---------- shared sidebar behavior (mobile drawer + profile popup) ----------

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const openSidebarBtn = document.getElementById("openSidebar");
const closeSidebarBtn = document.getElementById("closeSidebar");
const chatList = document.getElementById("chatList");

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

// ---------- tag inputs ----------

function setupTagInput(textId, listId, hiddenId, initialTags = []) {
  const textInput = document.getElementById(textId);
  const list = document.getElementById(listId);
  const hidden = document.getElementById(hiddenId);
  let tags = [...initialTags];

  function render() {
    list.innerHTML = "";
    tags.forEach((tag, i) => {
      const chip = document.createElement("span");
      chip.className = "tag-chip";
      const label = document.createElement("span");
      label.textContent = tag;
      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.textContent = "×";
      removeBtn.addEventListener("click", () => {
        tags.splice(i, 1);
        render();
      });
      chip.appendChild(label);
      chip.appendChild(removeBtn);
      list.appendChild(chip);
    });
    hidden.value = tags.join(", ");
  }

  textInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = textInput.value.trim().replace(/,$/, "");
      if (val && !tags.includes(val)) {
        tags.push(val);
        textInput.value = "";
        render();
      }
    } else if (e.key === "Backspace" && textInput.value === "" && tags.length) {
      tags.pop();
      render();
    }
  });

  render();
}

setupTagInput("countriesTagText", "countriesTagList", "preferredCountries", ["South Korea", "Japan"]);
setupTagInput("fieldsTagText", "fieldsTagList", "preferredFields", []);

// ---------- submit ----------

const form = document.getElementById("profileForm");
const saveBtn = document.getElementById("saveBtn");
const status = document.getElementById("formStatus");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  status.textContent = "";
  status.className = "form-status";

  const fd = new FormData(form);
  const payload = {
    name: fd.get("name") || null,
    age: fd.get("age") ? Number(fd.get("age")) : null,
    country: fd.get("country") || null,
    education_level: fd.get("education_level") || null,
    field_of_study: fd.get("field_of_study") || null,
    target_degree: fd.get("target_degree") || null,
    academic_percentage: fd.get("academic_percentage") ? Number(fd.get("academic_percentage")) : null,
    intake_year: fd.get("intake_year") ? Number(fd.get("intake_year")) : null,
    english_test: fd.get("english_test") || null,
    english_score: fd.get("english_score") ? Number(fd.get("english_score")) : null,
    other_language: fd.get("other_language") || null,
    other_language_score: fd.get("other_language_score") || null,
    preferred_countries: fd.get("preferred_countries") || null,
    preferred_fields: fd.get("preferred_fields") || null,
    budget: fd.get("budget") ? Number(fd.get("budget")) : null,
    funding_preference: fd.get("funding_preference") || null,
    work_preference: fd.get("work_preference") === "on",
  };

  saveBtn.disabled = true;
  saveBtn.textContent = "Saving...";

  try {
    const res = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Save failed: " + res.status);
    status.textContent = "Profile saved successfully.";
    status.classList.add("success");
  } catch (err) {
    status.textContent = "Couldn't save your profile. Please try again.";
    status.classList.add("error");
    console.error(err);
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = 'Save My Profile <span>→</span>';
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
      profilePopupGrid.innerHTML = `<div class="profile-popup-empty">No profile yet. <a href="/profile">Create one</a></div>`;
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

// ---------- sidebar chats ----------

async function loadChats() {
  try {
    const res = await fetch("/api/chats");
    if (!res.ok) {
      throw new Error(`Failed to load chats. HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!data.success) {
      throw new Error(data.error || "Failed to load chats.");
    }
    // Clear existing chats
    chatList.innerHTML = "";
    const chats = Array.isArray(data.chats)
      ? data.chats
      : [];
      chats.sort((a, b) => {
      return new Date(b.updated_at) - new Date(a.updated_at);
      });
    chats.forEach((chat) => {
      const btn = document.createElement("button");
      btn.className = "chat-item";
      btn.textContent = chat.title || "New Chat";
      btn.dataset.chatId = String(chat.id);
      chatList.appendChild(btn);
    });
  } catch (err) {
    console.error("Could not load chats:", err);
  }
}

// ---------- sidebar chat navigation ----------

chatList.addEventListener("click", (e) => {
  const chatItem = e.target.closest(".chat-item");
  if (!chatItem) {return;}
  const chatId = chatItem.dataset.chatId;
  if (!chatId) {return;}
  // Save the selected chat
  localStorage.setItem(
    "studymate_current_chat_id",
    chatId
  );
  // Go to the chat page
  window.location.href = `/?chat_id=${chatId}`;
});



// ---------- initialize sidebar ----------

loadChats();