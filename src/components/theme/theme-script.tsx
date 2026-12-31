/**
 * Blocking inline script that applies the persisted theme before first
 * paint, preventing a flash of the wrong color scheme. Keep this string
 * in sync with STORAGE_KEYS.theme and ThemeProvider's resolution logic.
 */
const SCRIPT = `(function(){try{var m=localStorage.getItem("dayflow:theme");var mode=m?JSON.parse(m):"system";var dark=mode==="dark"||(mode!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",dark);r.dataset.theme=dark?"dark":"light";r.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;

export function ThemeScript() {
  return (
    <script
      // Inline script is intentional here: it must run before hydration.
      dangerouslySetInnerHTML={{ __html: SCRIPT }}
    />
  );
}
