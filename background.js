// ─── Background Service Worker: SAKTI Auto Fill ─────────────

chrome.runtime.onInstalled.addListener(() => {
    console.log("[SAKTI AutoFill] Extension installed");

    // Set default state
    chrome.storage.local.get(["autoFillEnabled"], (res) => {
        if (res.autoFillEnabled === undefined) {
            chrome.storage.local.set({ autoFillEnabled: false });
        }
        updateBadge(res.autoFillEnabled || false);
    });
});

// ── Listen for messages from popup ──────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "updateBadge") {
        updateBadge(msg.enabled);
        sendResponse({ ok: true });
    }
});

// ── Badge Update ────────────────────────────────────────────
function updateBadge(enabled) {
    if (enabled) {
        chrome.action.setBadgeText({ text: "ON" });
        chrome.action.setBadgeBackgroundColor({ color: "#22c55e" });
    } else {
        chrome.action.setBadgeText({ text: "" });
    }
}

// ── Context Menu ────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: "sakti-autofill",
        title: "🔑 SAKTI Auto Fill",
        contexts: ["page"],
        documentUrlPatterns: ["https://sakti.kemenkeu.go.id/*"],
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === "sakti-autofill") {
        chrome.storage.local.get(
            ["profiles", "currentProfile"],
            (res) => {
                const profiles = res.profiles;
                const currentProfile = res.currentProfile || "default";

                if (!profiles || !profiles[currentProfile]) {
                    return;
                }

                const data = profiles[currentProfile];
                chrome.tabs.sendMessage(tab.id, {
                    action: "runAutofill",
                    data: {
                        username: data.username,
                        password: data.password,
                        tahun: data.tahun,
                    },
                });
            }
        );
    }
});
