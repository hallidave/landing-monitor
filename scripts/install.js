import * as fs from "node:fs";
import * as path from "node:path";

// Usage: node scripts/install.js
// Copies the package built by `npm run package` into the MSFS 2024 Community folder,
// replacing any previously installed copy.
//
// The Community folder is taken from the MSFS2024_COMMUNITY environment variable if set,
// otherwise from InstalledPackagesPath in UserCfg.opt (MS Store or Steam install).

const PACKAGE_NAME = "hallidave-tool-landing";
const PANEL_JS = path.join("html_ui", "InGamePanels", "HallidaveLandingPanel", "LandingMonitor.js");
const source = path.join("project", "Packages", PACKAGE_NAME);

function fail(message) {
    console.error(`package:install: ${message}`);
    process.exit(1);
}

function findCommunityFolder() {
    if (process.env.MSFS2024_COMMUNITY) {
        return { dir: process.env.MSFS2024_COMMUNITY, from: "MSFS2024_COMMUNITY" };
    }
    const candidates = [
        process.env.LOCALAPPDATA &&
            path.join(process.env.LOCALAPPDATA, "Packages", "Microsoft.Limitless_8wekyb3d8bbwe", "LocalCache", "UserCfg.opt"),
        process.env.APPDATA && path.join(process.env.APPDATA, "Microsoft Flight Simulator 2024", "UserCfg.opt"),
    ].filter(Boolean);
    for (const cfg of candidates) {
        if (!fs.existsSync(cfg)) continue;
        const match = fs.readFileSync(cfg, "utf8").match(/^\s*InstalledPackagesPath\s+"([^"]+)"/m);
        if (match) return { dir: path.join(match[1], "Community"), from: cfg };
    }
    fail(`could not find InstalledPackagesPath in any of:\n  ${candidates.join("\n  ")}\n` +
        "Set MSFS2024_COMMUNITY to your Community folder instead.");
}

// fspackagetool's exit code is unreliable, so check the output itself: the package
// must exist and contain exactly the JS from the latest `npm run build`.
if (!fs.existsSync(path.join(source, "manifest.json")) || !fs.existsSync(path.join(source, "layout.json"))) {
    fail(`${source} is missing or incomplete. Run \`npm run package\` first.`);
}
const builtJs = path.join("build", "LandingMonitor.js");
const packagedJs = path.join(source, PANEL_JS);
if (!fs.existsSync(builtJs)) fail(`${builtJs} is missing. Run \`npm run package\` first.`);
if (!fs.existsSync(packagedJs) || !fs.readFileSync(packagedJs).equals(fs.readFileSync(builtJs))) {
    fail(`${packagedJs} does not match ${builtJs}; the package is stale or the last package build failed.`);
}

const community = findCommunityFolder();
if (!fs.statSync(community.dir, { throwIfNoEntry: false })?.isDirectory()) {
    fail(`Community folder ${community.dir} (from ${community.from}) does not exist.`);
}
const dest = path.join(community.dir, PACKAGE_NAME);

const existing = fs.lstatSync(dest, { throwIfNoEntry: false });
if (existing) {
    // Don't write through a link (it would modify whatever it points at), and don't
    // replace a folder that isn't an MSFS package.
    if (existing.isSymbolicLink() || !existing.isDirectory()) {
        fail(`${dest} is a link or a file, not a package folder. Remove it yourself if you want it replaced.`);
    }
    if (!fs.existsSync(path.join(dest, "manifest.json"))) {
        fail(`${dest} has no manifest.json, so it doesn't look like a package. Not replacing it.`);
    }
}

// Copy to a staging folder first, so a failed copy leaves the installed package intact.
const staging = `${dest}.installing`;
const old = `${dest}.old`;
fs.rmSync(staging, { recursive: true, force: true });
fs.rmSync(old, { recursive: true, force: true });
fs.cpSync(source, staging, { recursive: true });
try {
    if (existing) fs.renameSync(dest, old);
    fs.renameSync(staging, dest);
} catch (e) {
    if (existing && !fs.existsSync(dest) && fs.existsSync(old)) fs.renameSync(old, dest);
    fs.rmSync(staging, { recursive: true, force: true });
    fail(`could not replace ${dest} (${e.code ?? e.message}). If the sim is running, close it and try again.`);
}
fs.rmSync(old, { recursive: true, force: true });

console.log(`${source} -> ${dest}`);
