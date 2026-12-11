import { DEFAULT_MAX_FILE_MB, DEFAULT_MAX_FILES_PER_BATCH } from "@/lib/validation/upload";

export function uploadLimits() {
  const mb = Number(process.env.UPLOAD_MAX_FILE_MB) || DEFAULT_MAX_FILE_MB;
  const batch = Number(process.env.UPLOAD_MAX_FILES_PER_BATCH) || DEFAULT_MAX_FILES_PER_BATCH;
  return { maxBytes: mb * 1024 * 1024, maxFilesPerBatch: batch };
}
