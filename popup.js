// ─── DOM Elements ───────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const profileSelect = $("profileSelect");
const profileNameInput = $("profileNameInput");
const newProfileName = $("newProfileName");
const usernameInput = $("username");
const passwordInput = $("password");
const tahunInput = $("tahun");
const autoFillToggle = $("autoFillToggle");
const statusDot = $("statusDot");
const statusText = $("statusText");

let profiles = {};
let currentProfile = "default";

// ─── Init ───────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
    await loadProfiles();
    await loadAutoFillToggle();
    await checkSaktiPage();
    setupEventListeners();
});

// ─── Load Profiles ──────────────────────────────────────────
async function loadProfiles() {
    return new Promise((resolve) => {
        chrome.storage.local.get(["profiles", "currentProfile"], (res) => {
            if (res.profiles && Object.keys(res.profiles).length > 0) {
                profiles = res.profiles;
            } else {
                // Migrate from old single-data format
                chrome.storage.local.get(["data"], (oldRes) => {
                    if (oldRes.data) {
                        profiles = {
                            default: {
                                name: "Default Profile",
                                username: oldRes.data.username || "",
                                password: oldRes.data.password || "",
                                tahun: oldRes.data.tahun || "",
                            },
                        };
                        chrome.storage.local.set({ profiles });
                        chrome.storage.local.remove("data");
                    } else {
                        profiles = {
                            default: {
                                name: "Default Profile",
                                username: "",
                                password: "",
                                tahun: "",
                            },
                        };
                    }
                    renderProfiles();
                    selectProfile(currentProfile);
                    resolve();
                });
                return;
            }

            currentProfile = res.currentProfile || "default";
            renderProfiles();
            selectProfile(currentProfile);
            resolve();
        });
    });
}

// ─── Render Profile Dropdown ────────────────────────────────
function renderProfiles() {
    profileSelect.innerHTML = "";
    for (const [key, profile] of Object.entries(profiles)) {
        const option = document.createElement("option");
        option.value = key;
        option.textContent = profile.name || key;
        profileSelect.appendChild(option);
    }
    profileSelect.value = currentProfile;
}

// ─── Select Profile ─────────────────────────────────────────
function selectProfile(key) {
    if (!profiles[key]) return;
    currentProfile = key;
    const profile = profiles[key];
    usernameInput.value = profile.username || "";
    passwordInput.value = profile.password || "";
    tahunInput.value = profile.tahun || "";
    profileSelect.value = key;
    chrome.storage.local.set({ currentProfile: key });
}

// ─── Save Current Profile ───────────────────────────────────
function saveCurrentProfile() {
    if (!usernameInput.value.trim() && !passwordInput.value.trim()) {
        showToast("Username & password wajib diisi", "error");
        return;
    }

    profiles[currentProfile] = {
        name: profiles[currentProfile]?.name || currentProfile,
        username: usernameInput.value.trim(),
        password: passwordInput.value,
        tahun: tahunInput.value.trim(),
    };

    chrome.storage.local.set({ profiles }, () => {
        showToast("Profil berhasil disimpan!", "success");
    });
}

// ─── Auto-fill Toggle ───────────────────────────────────────
async function loadAutoFillToggle() {
    return new Promise((resolve) => {
        chrome.storage.local.get(["autoFillEnabled"], (res) => {
            autoFillToggle.checked = res.autoFillEnabled || false;
            updateBadge(autoFillToggle.checked);
            resolve();
        });
    });
}

function toggleAutoFill() {
    const enabled = autoFillToggle.checked;
    chrome.storage.local.set({ autoFillEnabled: enabled });
    updateBadge(enabled);
    showToast(
        enabled ? "Auto-fill diaktifkan" : "Auto-fill dimatikan",
        "success"
    );
}

function updateBadge(enabled) {
    chrome.runtime.sendMessage({
        action: "updateBadge",
        enabled: enabled,
    });
}

// ─── Check SAKTI Page ───────────────────────────────────────
async function checkSaktiPage() {
    try {
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
        });
        const isSakti =
            tab?.url && tab.url.includes("sakti.kemenkeu.go.id");
        statusDot.classList.toggle("active", isSakti);
        statusText.textContent = isSakti
            ? "Terhubung ke SAKTI"
            : "Bukan halaman SAKTI";
    } catch {
        statusText.textContent = "Tidak dapat mendeteksi halaman";
    }
}

// ─── Run Auto Fill ──────────────────────────────────────────
async function runAutoFill() {
    try {
        const [tab] = await chrome.tabs.query({
            active: true,
            currentWindow: true,
        });

        if (!tab?.url || !tab.url.includes("sakti.kemenkeu.go.id")) {
            showToast("Buka halaman SAKTI terlebih dahulu", "error");
            return;
        }

        const profile = profiles[currentProfile];
        if (!profile?.username) {
            showToast("Simpan profil terlebih dahulu", "error");
            return;
        }

        chrome.tabs.sendMessage(
            tab.id,
            {
                action: "runAutofill",
                data: {
                    username: profile.username,
                    password: profile.password,
                    tahun: profile.tahun,
                },
            },
            (response) => {
                if (chrome.runtime.lastError) {
                    showToast("Gagal: Reload halaman SAKTI", "error");
                    return;
                }
                if (response?.success) {
                    showToast("Auto-fill berhasil! ✨", "success");
                } else {
                    showToast(
                        response?.error || "Auto-fill gagal",
                        "error"
                    );
                }
            }
        );
    } catch (e) {
        showToast("Error: " + e.message, "error");
    }
}

// ─── Add Profile ────────────────────────────────────────────
function showAddProfile() {
    profileNameInput.classList.add("show");
    newProfileName.value = "";
    newProfileName.focus();
}

function hideAddProfile() {
    profileNameInput.classList.remove("show");
}

function confirmAddProfile() {
    const name = newProfileName.value.trim();
    if (!name) {
        showToast("Nama profil tidak boleh kosong", "error");
        return;
    }

    const key = name.toLowerCase().replace(/\s+/g, "_");
    if (profiles[key]) {
        showToast("Profil sudah ada", "error");
        return;
    }

    profiles[key] = {
        name: name,
        username: "",
        password: "",
        tahun: "",
    };

    chrome.storage.local.set({ profiles }, () => {
        renderProfiles();
        selectProfile(key);
        hideAddProfile();
        showToast(`Profil "${name}" ditambahkan`, "success");
    });
}

// ─── Delete Profile ─────────────────────────────────────────
function deleteCurrentProfile() {
    if (Object.keys(profiles).length <= 1) {
        showToast("Minimal harus ada 1 profil", "error");
        return;
    }

    const name = profiles[currentProfile]?.name || currentProfile;
    delete profiles[currentProfile];

    const firstKey = Object.keys(profiles)[0];
    currentProfile = firstKey;

    chrome.storage.local.set({ profiles, currentProfile }, () => {
        renderProfiles();
        selectProfile(firstKey);
        showToast(`Profil "${name}" dihapus`, "success");
    });
}

// ─── Toggle Password ────────────────────────────────────────
function togglePasswordVisibility() {
    const isPassword = passwordInput.type === "password";
    passwordInput.type = isPassword ? "text" : "password";
    $("eyeIcon").innerHTML = isPassword
        ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>'
        : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
}

// ─── Toast Notification ─────────────────────────────────────
function showToast(message, type = "success") {
    const toast = $("toast");
    const toastIcon = $("toastIcon");
    const toastMessage = $("toastMessage");

    toast.className = "toast " + type;
    toastIcon.textContent = type === "success" ? "✓" : "✗";
    toastMessage.textContent = message;
    toast.classList.add("show");

    setTimeout(() => toast.classList.remove("show"), 2500);
}

// ─── Event Listeners ────────────────────────────────────────
function setupEventListeners() {
    $("save").addEventListener("click", saveCurrentProfile);
    $("run").addEventListener("click", runAutoFill);
    $("togglePassword").addEventListener("click", togglePasswordVisibility);
    $("addProfile").addEventListener("click", showAddProfile);
    $("deleteProfile").addEventListener("click", deleteCurrentProfile);
    $("confirmAddProfile").addEventListener("click", confirmAddProfile);
    $("cancelAddProfile").addEventListener("click", hideAddProfile);
    autoFillToggle.addEventListener("change", toggleAutoFill);

    profileSelect.addEventListener("change", () => {
        selectProfile(profileSelect.value);
    });

    // Enter key on new profile name
    newProfileName.addEventListener("keydown", (e) => {
        if (e.key === "Enter") confirmAddProfile();
        if (e.key === "Escape") hideAddProfile();
    });
}
