import { register } from "node:module";
import { pathToFileURL } from "node:url";

const loaderCode = `
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = ${JSON.stringify(process.cwd())};

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    let resolvedPath = path.join(rootDir, specifier.slice(2));
    if (!path.extname(resolvedPath) && fs.existsSync(resolvedPath + ".js")) {
      resolvedPath += ".js";
    }
    return nextResolve(pathToFileURL(resolvedPath).href, context);
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(loaderCode).toString("base64")}`, pathToFileURL("./"));
