export const THEME_STORAGE_KEY = "theme";

/**
 * Roda no <head> antes da pintura: aplica o tema salvo (ou o do sistema) para não piscar claro.
 * Mantido como string porque é injetado inline pelo layout.
 */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d)}catch(e){}})();`;
