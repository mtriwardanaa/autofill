// ─── AutofillEngine: Core Fill Logic for SAKTI ──────────────

const AutofillEngine = (() => {
    const CONFIG = {
        WAIT_TIMEOUT: 12000,
        POLL_INTERVAL: 250,
        DROPDOWN_DELAY: 500,
        HIGHLIGHT_DURATION: 1500,
    };

    // ── Utilities ────────────────────────────────────────────

    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function waitFor(selector, timeout = CONFIG.WAIT_TIMEOUT) {
        return new Promise((resolve, reject) => {
            // Check immediately first
            const existing = document.querySelector(selector);
            if (existing) return resolve(existing);

            // Use MutationObserver for efficiency
            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) {
                    observer.disconnect();
                    clearTimeout(timer);
                    resolve(el);
                }
            });

            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
            });

            const timer = setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Timeout: "${selector}" tidak ditemukan`));
            }, timeout);
        });
    }

    // ── Angular Input Handler ────────────────────────────────

    function setAngularInput(element, value) {
        if (!element || !value) return;

        element.focus();

        // Use native setter to bypass Angular's change detection
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
            window.HTMLInputElement.prototype,
            "value"
        )?.set;

        if (nativeInputValueSetter) {
            nativeInputValueSetter.call(element, value);
        } else {
            element.value = value;
        }

        // Dispatch all necessary events for Angular
        element.dispatchEvent(new Event("input", { bubbles: true }));
        element.dispatchEvent(new Event("change", { bubbles: true }));
        element.dispatchEvent(
            new KeyboardEvent("keydown", { bubbles: true })
        );
        element.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
        element.dispatchEvent(new Event("blur", { bubbles: true }));

        // Highlight filled field
        highlightField(element);
    }

    // ── Visual Highlight ─────────────────────────────────────

    function highlightField(element) {
        const originalBorder = element.style.border;
        const originalTransition = element.style.transition;
        const originalBoxShadow = element.style.boxShadow;

        element.style.transition = "all 0.3s ease";
        element.style.border = "2px solid #22c55e";
        element.style.boxShadow = "0 0 8px rgba(34, 197, 94, 0.3)";

        setTimeout(() => {
            element.style.border = originalBorder;
            element.style.boxShadow = originalBoxShadow;
            setTimeout(() => {
                element.style.transition = originalTransition;
            }, 300);
        }, CONFIG.HIGHLIGHT_DURATION);
    }

    // ── PrimeNG Dropdown Handler ─────────────────────────────

    async function selectPrimeDropdown(formControlName, textValue) {
        const dropdown = document.querySelector(
            `[formcontrolname="${formControlName}"] .ui-dropdown`
        );

        if (!dropdown) {
            console.warn(
                `[SAKTI AutoFill] Dropdown "${formControlName}" not found`
            );
            return false;
        }

        dropdown.click();
        await sleep(CONFIG.DROPDOWN_DELAY);

        const items = document.querySelectorAll(".ui-dropdown-item");

        for (const item of items) {
            if (item.textContent.trim() === textValue) {
                item.click();
                highlightField(dropdown);
                return true;
            }
        }

        console.warn(
            `[SAKTI AutoFill] Dropdown value "${textValue}" not found`
        );
        return false;
    }

    // ── Page Detection ───────────────────────────────────────

    function isLoginPage() {
        return !!(
            document.querySelector('[formcontrolname="username"]') ||
            document.querySelector('[formcontrolname="password"]') ||
            document.querySelector('input[name="username"]') ||
            document.querySelector('input[type="password"]')
        );
    }

    // ── Main Fill Function ───────────────────────────────────

    async function fillLoginForm(data) {
        try {
            const usernameEl = await waitFor(
                '[formcontrolname="username"]'
            );
            const passwordEl = await waitFor(
                '[formcontrolname="password"]'
            );

            setAngularInput(usernameEl, data.username);
            await sleep(200);
            setAngularInput(passwordEl, data.password);

            let tahunFilled = false;
            if (data.tahun) {
                await sleep(300);
                tahunFilled = await selectPrimeDropdown(
                    "tahunAnggaran",
                    data.tahun
                );
            }

            console.log("[SAKTI AutoFill] ✓ Form berhasil diisi");

            return {
                success: true,
                fields: {
                    username: true,
                    password: true,
                    tahun: tahunFilled,
                },
            };
        } catch (e) {
            console.error("[SAKTI AutoFill] ✗ Gagal:", e.message);
            return {
                success: false,
                error: e.message,
            };
        }
    }

    // ── Public API ───────────────────────────────────────────

    return {
        fillLoginForm,
        isLoginPage,
        waitFor,
    };
})();
