{
    const storageKey = "my-portfolio:theme";
    const root = document.documentElement;
    const applyTheme = (value) => {
        root.dataset.theme = value === "blue" ? "blue" : "amber";
    };

    try {
        applyTheme(localStorage.getItem(storageKey));
    } catch {
        applyTheme("amber");
    }

    function syncThemeControls() {
        for (const input of document.querySelectorAll('#settings input[name="theme"]')) {
            input.checked = input.value === root.dataset.theme;
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        syncThemeControls();
        document.querySelector("#settings")?.addEventListener("change", (event) => {
            if (!event.target.matches('input[name="theme"]')) return;
            applyTheme(event.target.value);
            try {
                localStorage.setItem(storageKey, root.dataset.theme);
            } catch {
                // A blocked storage setting still allows changes on this page.
            }
        });
    });

    window.addEventListener("storage", (event) => {
        if (event.key !== storageKey) return;
        applyTheme(event.newValue);
        syncThemeControls();
    });
}
