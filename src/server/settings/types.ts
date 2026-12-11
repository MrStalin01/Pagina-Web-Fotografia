import { z } from "zod";

export const socialLinksSchema = z.array(z.object({ label: z.string(), url: z.string() })).catch([]);
export const aboutFactsSchema = z.array(z.object({ label: z.string(), value: z.string() })).catch([]);

export type SocialLink = { label: string; url: string };
export type AboutFact = { label: string; value: string };
