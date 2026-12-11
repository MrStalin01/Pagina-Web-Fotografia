import { z } from "zod";
import { line, multiline, optionalLine } from "./common";

export const contactMessageInput = z.object({
  name: line(100).pipe(z.string().min(2, "Escribe tu nombre")),
  email: z.string().trim().max(200).pipe(z.email("Escribe un email válido")),
  subject: optionalLine(150),
  message: multiline(5000).pipe(z.string().min(10, "El mensaje es demasiado corto")),
  /** Campo trampa: los humanos no lo ven; si llega relleno, es un bot. */
  website: z.string().max(200).optional().default(""),
});
export type ContactMessageInput = z.infer<typeof contactMessageInput>;
