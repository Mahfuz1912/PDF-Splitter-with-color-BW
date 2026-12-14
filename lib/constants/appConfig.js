export const APP_NAME = "PDF Splitter";

export const SITE_URL = (
  (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_SITE_URL) ||
  "https://pdf-splitter-sable-xi.vercel.app"
).replace(/\/+$/, "");

export const DEVELOPER_INFO = Object.freeze({
  name: "Mahfuz",
  handle: "Mahfuz1912",
});

export const MAX_FILE_BYTES = 200 * 1024 * 1024; // 200 MB hard limit for browser tab safety
export const LARGE_FILE_WARNING_BYTES = 50 * 1024 * 1024; // 50 MB memory advisory threshold
export const LARGE_PAGE_COUNT_WARNING = 120;

export const THUMBNAIL_MAX_WIDTH = 280;
export const THUMBNAIL_MAX_HEIGHT = 360;
export const COLOR_SAMPLE_MAX_WIDTH = 180;
export const PREVIEW_DEFAULT_ZOOM = 1;
export const PREVIEW_MIN_ZOOM = 0.5;
export const PREVIEW_MAX_ZOOM = 2.5;
export const PREVIEW_ZOOM_STEP = 0.25;

export const MAX_CONCURRENT_RENDERS = 2;
export const ANALYSIS_YIELD_INTERVAL = 4;

export const WORKFLOW_STATES = Object.freeze({
  EMPTY: "empty",
  FILE_SELECTED: "file_selected",
  VALIDATING: "validating",
  LOADING_PDF: "loading_pdf",
  ANALYZING: "analyzing",
  CLASSIFICATION_COMPLETE: "classification_complete",
  MANUAL_REVIEW: "manual_review",
  EXPORTING: "exporting",
  DOWNLOAD_READY: "download_ready",
  ERROR: "error",
});

export const CLASSIFICATIONS = Object.freeze({
  COLOR: "color",
  BW: "bw",
  REVIEW: "review",
});

export const FILTER_OPTIONS = Object.freeze({
  ALL: "all",
  COLOR: "color",
  BW: "bw",
  REVIEW: "review",
});
