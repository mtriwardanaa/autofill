// ─── Content Script: SAKTI Auto Fill ────────────────────────

// Listen for manual trigger from popup
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "runAutofill") {
        handleAutoFill(msg.data)
            .then((result) => sendResponse(result))
            .catch((err) =>
                sendResponse({ success: false, error: err.message || String(err) })
            );
        return true; // Keep message channel open for async response
    }

    if (msg.action === "checkPage") {
        sendResponse({ isLoginPage: AutofillEngine.isLoginPage() });
        return true;
    }
});

// Auto-fill on page load (if enabled)
async function tryAutoFillOnLoad() {
    try {
        const res = await chrome.storage.local.get([
            "autoFillEnabled",
            "profiles",
            "currentProfile",
        ]);

        if (!res.autoFillEnabled) return;

        const profiles = res.profiles;
        const currentProfile = res.currentProfile || "default";

        if (!profiles || !profiles[currentProfile]) return;

        // Wait a bit for Angular to initialize
        await new Promise((resolve) => setTimeout(resolve, 1500));

        if (!AutofillEngine.isLoginPage()) return;

        const data = profiles[currentProfile];
        const result = await AutofillEngine.fillLoginForm(data);

        if (result.success) {
            console.log("[SAKTI AutoFill] Auto-filled on page load");
        }
    } catch (e) {
        console.warn("[SAKTI AutoFill] Auto-fill on load failed:", e);
    }
}

// Observe DOM changes for dynamically loaded login forms
function observeForLoginForm() {
    let attempted = false;

    const observer = new MutationObserver(async () => {
        if (attempted) return;
        if (AutofillEngine.isLoginPage()) {
            attempted = true;
            observer.disconnect();
            await tryAutoFillOnLoad();
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
    });

    // Also try immediately in case form already exists
    if (AutofillEngine.isLoginPage()) {
        attempted = true;
        observer.disconnect();
        tryAutoFillOnLoad();
    }

    // Stop observing after 15 seconds to prevent memory leaks
    setTimeout(() => {
        observer.disconnect();
    }, 15000);
}

// Run auto-fill handler
async function handleAutoFill(data) {
    if (!AutofillEngine.isLoginPage()) {
        return {
            success: false,
            error: "Form login tidak ditemukan di halaman ini",
        };
    }
    return await AutofillEngine.fillLoginForm(data);
}

// Start observing when document is ready
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", observeForLoginForm);
} else {
    observeForLoginForm();
}
