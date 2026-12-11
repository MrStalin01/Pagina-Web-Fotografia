import { describe, expect, it, vi } from "vitest";
import { runWithConcurrency, UploadHttpError, withRetry } from "@/lib/upload-client";

describe("withRetry", () => {
  it("reintenta hasta tener éxito", async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error("red")).mockResolvedValueOnce("ok");
    await expect(withRetry(fn, { baseMs: 1 })).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it("se rinde tras el número máximo de intentos", async () => {
    const fn = vi.fn().mockRejectedValue(new UploadHttpError(500));
    await expect(withRetry(fn, { attempts: 3, baseMs: 1 })).rejects.toBeInstanceOf(UploadHttpError);
    expect(fn).toHaveBeenCalledTimes(3);
  });
  it("no reintenta errores no recuperables", async () => {
    const fn = vi.fn().mockRejectedValue(new UploadHttpError(400));
    await expect(withRetry(fn, { baseMs: 1, isRetryable: (e) => (e as UploadHttpError).status >= 500 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("runWithConcurrency", () => {
  it("nunca supera el límite de tareas simultáneas", async () => {
    let active = 0;
    let peak = 0;
    await runWithConcurrency(Array.from({ length: 20 }, (_, i) => i), 3, async () => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 2));
      active--;
    });
    expect(peak).toBe(3);
  });
});
