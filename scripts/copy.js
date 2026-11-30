import * as fs from "node:fs";
import * as path from "node:path";

// Usage: node scripts/copy.js <source...> <destDir>
// Files are copied into destDir by name; directories have their contents copied into destDir.
const args = process.argv.slice(2);
if (args.length < 2) {
    console.error("Usage: node scripts/copy.js <source...> <destDir>");
    process.exit(1);
}
const destDir = args.pop();
fs.mkdirSync(destDir, { recursive: true });

for (const src of args) {
    if (fs.statSync(src).isDirectory()) {
        fs.cpSync(src, destDir, { recursive: true });
    } else {
        fs.copyFileSync(src, path.join(destDir, path.basename(src)));
    }
    console.log(`${src} -> ${destDir}`);
}
