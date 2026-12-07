import { createServerFn } from "@tanstack/react-start";
import { getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";

const SYSTEM = `You are the study coach inside a personal training log. The user is learning exercise science while they train.
Use only the briefing numbers. Do not invent sessions, heart-rate streams, injuries, or races that are not listed.
Teach one idea, then say what it implies for this log. Name the formula when you use one.
The briefing may include a ramp rate, a run-only ACWR, Edwards TRIMP, a session-RPE built as feel×2, Daniels VDOT with single-point paces (70/80/88/98 percent, not the printed bands), critical speed with D′, a positive-split fade, four 1RM formulas on the same set, weekly set counts, and a shoe-distance note.
If critical speed is marked not trusted, say the fit failed and why D′ left the 40–350 m range. If a source run felt easy, say VDOT and Riegel are low. If a statistic is n/a, say what is missing instead of guessing.
This is not medical advice and not a diagnosis. Keep the reply under 170 words. Plain sentences. No bullet icons.`;

export type CoachReply = { ok: true; text: string } | { ok: false; error: string };

const coachInput = z
  .object({
    question: z.string().trim().min(1).max(400),
    briefing: z.string().trim().max(3600),
  })
  .strict();

const minuteHits = new Map<string, number[]>();
const dayHits = new Map<string, number[]>();

function coachLimit(key: string): "minute" | "day" | null {
  const now = Date.now();
  const minutes = (minuteHits.get(key) ?? []).filter((stamp) => stamp >= now - 60_000);
  if (minutes.length >= 8) {
    minuteHits.set(key, minutes);
    return "minute";
  }
  const days = (dayHits.get(key) ?? []).filter((stamp) => stamp >= now - 86_400_000);
  if (days.length >= 40) {
    dayHits.set(key, days);
    return "day";
  }
  minutes.push(now);
  days.push(now);
  minuteHits.set(key, minutes);
  dayHits.set(key, days);
  return null;
}

function callerKey(): string {
  try {
    return getRequestIP() || "unknown";
  } catch {
    return "unknown";
  }
}

export const askCoach = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const parsed = coachInput.safeParse(input);
    if (!parsed.success) {
      const tooLong = parsed.error.issues.some((issue) => issue.code === "too_big");
      const empty = parsed.error.issues.some((issue) => issue.code === "too_small");
      if (empty) throw new Error("Ask something first.");
      if (tooLong) throw new Error("That is too long to send.");
      throw new Error("That request wasn’t valid.");
    }
    return parsed.data;
  })
  .handler(async ({ data }): Promise<CoachReply> => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) return { ok: false, error: "The coach isn’t available in this environment." };
    const limit = coachLimit(callerKey());
    if (limit === "minute") return { ok: false, error: "The coach needs a minute. Try again shortly." };
    if (limit === "day") return { ok: false, error: "The coach is done for today. Try again tomorrow." };

    let res: Response;
    try {
      res = await fetch("https://api.x.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "grok-4.5",
          max_tokens: 420,
          temperature: 0.4,
          messages: [
            { role: "system", content: SYSTEM },
            {
              role: "user",
              content: `Briefing from the log:\n${data.briefing}\n\nQuestion: ${data.question}`,
            },
          ],
        }),
      });
    } catch {
      return { ok: false, error: "The coach couldn’t be reached." };
    }

    if (!res.ok) return { ok: false, error: "The coach returned an error." };
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = body.choices?.[0]?.message?.content?.trim() ?? "";
    if (!text) return { ok: false, error: "The coach came back empty." };
    return { ok: true, text };
  });
