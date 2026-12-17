import { describe, expect, it } from "vitest";
import { withProcessingSlot } from "@/server/images/processing";

describe("withProcessingSlot", () => {
  it("procesa una foto cada vez dentro de la misma instancia", async () => {
    let running = 0;
    let maxRunning = 0;
    const order: number[] = [];
    const task = (n: number) =>
      withProcessingSlot(async () => {
        running++;
        maxRunning = Math.max(maxRunning, running);
        await new Promise((r) => setTimeout(r, 20));
        order.push(n);
        running--;
        return n;
      });
    const results = await Promise.all([1, 2, 3, 4, 5].map(task));
    expect(results).toEqual([1, 2, 3, 4, 5]);
    expect(order).toEqual([1, 2, 3, 4, 5]);
    expect(maxRunning).toBe(1);
  });

  it("libera el turno aunque la tarea falle", async () => {
    await expect(withProcessingSlot(async () => Promise.reject(new Error("x")))).rejects.toThrow("x");
    await expect(withProcessingSlot(async () => "ok")).resolves.toBe("ok");
  });
});
