/**
 *
 * A handy script to inline the relevant @citation-js files
 * Extracts mjs-lib files from core, plugin-bibjson, plugin-bibtex, plugin-csl
 * and resolves @citation-js/core path locally
 *
 * This create a much smaller ESM bundle of @citation-js with no side-effects
 *
 * After running bootstrap.js, some additional work needs to be done e.g. modifying pkg references
 */

import fs from "node:fs";
import path from "node:path";
import { globSync } from "glob";

const copyDir = (source, destination) => {
	fs.mkdirSync(destination, { recursive: true });

	fs.readdirSync(source, { withFileTypes: true }).forEach((entry) => {
		const sourcePath = path.join(source, entry.name);
		const destinationPath = path.join(destination, entry.name);

		entry.isDirectory()
			? copyDir(sourcePath, destinationPath)
			: fs.copyFileSync(sourcePath, destinationPath);
	});
};

const modFile = (file) => {
	const data = fs.readFileSync(file, { encoding: "utf8" });
	let result = data;

	if (result.includes("@citation-js/core")) {
		const relativePath = path.relative(
			path.dirname(file),
			"src/citation-js/core/index.js",
		);
		result = result.replaceAll("@citation-js/core", relativePath);
	}

	result = result.replace(
		/(import\s+[^;]+?\s+from\s*|import\s*|export\s+\*\s+from\s*|export\s+\{[^}]*\}\s+from\s*)(['"])(\.\.?\/[^'"]+)\2/g,
		(match, prefix, quote, specifier) => {
			const resolved = path.resolve(path.dirname(file), specifier);
			let normalized = specifier;

			if (!path.extname(resolved) && fs.existsSync(`${resolved}.js`)) {
				normalized += ".js";
			} else if (!path.extname(resolved) && fs.existsSync(path.join(resolved, "index.js"))) {
				normalized += "/index.js";
			}

			return `${prefix}${quote}${normalized}${quote}`;
		},
	);

	if (!process.env.CITATION_BOOTSTRAP_BUILD) {
		result = result.replace(
			/(import\s+[^;\n]+\s+from\s+['"][^'\"]+\.json['"])(;)/g,
			"$1 with { type: 'json' }$2",
		);
	}

	if (result !== data) {
		fs.writeFileSync(file, result);
	}
};

const main = () => {
	copyDir("./node_modules/@citation-js/core/lib-mjs", "src/citation-js/core");
	copyDir(
		"./node_modules/@citation-js/plugin-bibjson/lib-mjs",
		"src/citation-js/plugin-bibjson",
	);
	copyDir(
		"./node_modules/@citation-js/plugin-bibtex/lib-mjs",
		"src/citation-js/plugin-bibtex",
	);
	copyDir(
		"./node_modules/@citation-js/plugin-csl/lib-mjs",
		"src/citation-js/plugin-csl",
	);
	fs.copyFileSync(
		"./node_modules/@citation-js/core/package.json",
		"src/citation-js/package.json",
	);
	const citationPackage = JSON.parse(
		fs.readFileSync("src/citation-js/package.json", { encoding: "utf8" }),
	);
	citationPackage.type = "module";
	fs.writeFileSync(
		"src/citation-js/package.json",
		JSON.stringify(citationPackage, null, 2),
	);
	globSync("src/citation-js/**/*.js").forEach((file) => modFile(file));
};

main();
