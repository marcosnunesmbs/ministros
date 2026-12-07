export const THEME_STORAGE_KEY = "theme";

/**
 * Roda no <head> antes da pintura: o padrão é o tema claro; só aplica o escuro se a pessoa
 * escolheu no botão (salvo neste navegador). Mantido como string porque é injetado inline pelo layout.
 */
export const themeInitScript = `(function(){try{document.documentElement.classList.toggle("dark",localStorage.getItem("${THEME_STORAGE_KEY}")==="dark")}catch(e){}})();`;
