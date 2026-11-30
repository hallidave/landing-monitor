import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { PACKAGE_NAME, PACKAGE_DIR, checkPackageBuilt } from "./package-check.js";

// Usage: npm run release [-- --draft]
// Publishes the package built by `npm run package` as a GitHub release.
//
// Expects `npm version <patch|minor|major>` to have bumped and tagged the version
// and `npm run package` to have built it. Checks that the repo and the package are in
// the right state, zips the package, pushes main and the tag, then creates the GitHub
// release with the zip attached. Pass --draft to review the notes before publishing.
// Needs the GitHub CLI (gh), signed in.

const draft = process.argv.includes("--draft");

function fail(message) {
    console.error(`release: ${message}`);
    process.exit(1);
}

// Runs a command and returns its trimmed output, or null if it fails.
function output(cmd, args) {
    try {
        return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch {
        return null;
    }
}

// Runs a command with its output shown, and stops the release if it fails.
function run(cmd, args) {
    console.log(`> ${cmd} ${args.join(" ")}`);
    const result = spawnSync(cmd, args, { stdio: "inherit" });
    if (result.error) fail(`could not run ${cmd}: ${result.error.message}`);
    if (result.status !== 0) fail(`${cmd} exited with code ${result.status}.`);
}

const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
const tag = `v${version}`;

// Repo state: the release must be exactly what's tagged on main.
if (output("git", ["rev-parse", "--abbrev-ref", "HEAD"]) !== "main") {
    fail("not on main.");
}
if (output("git", ["status", "--porcelain"]) !== "") {
    fail("there are uncommitted changes. Commit or stash them first.");
}
const head = output("git", ["rev-parse", "HEAD"]);
const tagged = output("git", ["rev-parse", "--verify", "--quiet", `${tag}^{commit}`]);
if (!tagged) {
    fail(`tag ${tag} doesn't exist. Run \`npm version <patch|minor|major>\` to bump and tag a new version.`);
}
if (tagged !== head) {
    fail(`tag ${tag} is not on the current commit. Releases must be built from the tagged commit.`);
}

if (output("gh", ["--version"]) === null) {
    fail("the GitHub CLI (gh) is not installed or not on PATH.");
}
if (output("gh", ["release", "view", tag]) !== null) {
    fail(`GitHub release ${tag} already exists.`);
}

// Package state: built from the current code, with the right version.
const packageError = checkPackageBuilt();
if (packageError) fail(packageError);
const manifest = JSON.parse(fs.readFileSync(path.join(PACKAGE_DIR, "manifest.json"), "utf8"));
if (manifest.package_version !== version) {
    fail(`the built package is version ${manifest.package_version}, but package.json is ${version}. Run \`npm run package\` again.`);
}

// Zip with the Windows tar (bsdtar), which can write zip files. Not the GNU tar
// from Git Bash, which can't.
const zipName = `landing-monitor-${version}.zip`;
const zipPath = path.join("project", "Packages", zipName);
const windowsTar = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe");
fs.rmSync(zipPath, { force: true });
run(windowsTar, ["-a", "-c", "-f", zipPath, "-C", path.dirname(PACKAGE_DIR), PACKAGE_NAME]);
console.log(`Created ${zipPath}`);

// Push the tag by name: `--follow-tags` skips lightweight tags.
run("git", ["push", "origin", "main", tag]);

const releaseArgs = ["release", "create", tag, zipPath,
    "--verify-tag", "--title", `Release ${version}`, "--generate-notes"];
if (draft) releaseArgs.push("--draft");
run("gh", releaseArgs);
