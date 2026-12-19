// A deterministic, dependency-free packer for the local HTML entry point.
"use strict";
const fs = require("node:fs");
const {join, resolve} = require("node:path");
const root = resolve(__dirname, "..");
const read = file => fs.readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");
const page = read("index.html")
  .replace(/<link rel="stylesheet" href="(src\/[a-z]+\.css)">/g, (_, file) =>
    "<style>\n" + read(file) + "</style>")
  .replace(/<script src="(src\/[a-z]+\.js)"><\/script>/g, (_, file) =>
    "<script>\n" + read(file).replace(/<\/script/gi, "<\\/script") + "</script>")
  .replace("<head>", () => "<head>\n<!--\n" + read("LICENSE") + "-->");
if (/<script src=|<link rel="stylesheet"/.test(page)) throw new Error("External dependency left behind");
fs.mkdirSync(join(root, "dist"), { recursive: true });
fs.writeFileSync(join(root, "dist", "chordharbor.html"), page);
console.log("dist/chordharbor.html (" + Buffer.byteLength(page) + " bytes)");
