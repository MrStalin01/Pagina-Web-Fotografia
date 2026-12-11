"use server";

import { z } from "zod";
import { id as idSchema } from "@/lib/validation/common";
import { assertAdmin } from "@/server/auth/session";
import { safely, type ActionResult } from "@/server/action-result";
import { db } from "@/server/db";

export async function setMessageStatusAction(id: string, status: "NEW" | "READ" | "ARCHIVED"): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    z.enum(["NEW", "READ", "ARCHIVED"]).parse(status);
    await db.contactMessage.update({ where: { id }, data: { status } });
    return { ok: true };
  });
}

export async function deleteMessageAction(id: string): Promise<ActionResult> {
  return safely(async () => {
    await assertAdmin();
    idSchema.parse(id);
    await db.contactMessage.delete({ where: { id } });
    return { ok: true };
  });
}
