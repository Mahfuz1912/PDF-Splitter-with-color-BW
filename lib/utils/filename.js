// Sanitizes user-provided filenames so downloaded output names are safe across OSes
// and never introduce control characters or HTML/path characters.

export function sanitizeFilename(name) {
  if (typeof name !== "string") return "document";
  const cleaned = name
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[<>:"/\\|?*]+/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|\.+$/g, "");
  return cleaned || "document";
}

export function getBaseFilename(originalFilename) {
  const safe = sanitizeFilename(originalFilename);
  const withoutExt = safe.replace(/\.pdf$/i, "").trim();
  return withoutExt || "document";
}

export function buildOutputFilenames(originalFilename) {
  const base = getBaseFilename(originalFilename);
  return {
    colorPagesFilename: `${base}_color-pages.pdf`,
    bwPagesFilename: `${base}_bw-pages.pdf`,
    customPagesFilename: `${base}_custom-pages.pdf`,
  };
}
