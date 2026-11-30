import * as fs from "node:fs";
import * as path from "node:path";

export const PACKAGE_NAME = "hallidave-tool-landing";
export const PACKAGE_DIR = path.join("project", "Packages", PACKAGE_NAME);
const PANEL_JS = path.join("html_ui", "InGamePanels", "HallidaveLandingPanel", "LandingMonitor.js");

// fspackagetool's exit code is unreliable, so check the output itself: the package
// must exist and contain exactly the JS from the latest `npm run build`.
// Returns an error message, or null if the package looks good.
export function checkPackageBuilt() {
    if (!fs.existsSync(path.join(PACKAGE_DIR, "manifest.json")) || !fs.existsSync(path.join(PACKAGE_DIR, "layout.json"))) {
        return `${PACKAGE_DIR} is missing or incomplete. Run \`npm run package\` first.`;
    }
    const builtJs = path.join("build", "LandingMonitor.js");
    const packagedJs = path.join(PACKAGE_DIR, PANEL_JS);
    if (!fs.existsSync(builtJs)) return `${builtJs} is missing. Run \`npm run package\` first.`;
    if (!fs.existsSync(packagedJs) || !fs.readFileSync(packagedJs).equals(fs.readFileSync(builtJs))) {
        return `${packagedJs} does not match ${builtJs}; the package is stale or the last package build failed.`;
    }
    return null;
}
