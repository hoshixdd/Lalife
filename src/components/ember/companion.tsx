export type CompanionMood = "wave" | "sleep" | "focus" | "celebrate";

const labels: Record<CompanionMood, string> = {
  wave: "Your Samoyed is waving hello",
  sleep: "Your Samoyed is curled up resting",
  focus: "Your Samoyed is concentrating with a notebook",
  celebrate: "Your Samoyed is celebrating your progress",
};
export function Companion({
  mood = "wave",
  decorative = false,
}: {
  mood?: CompanionMood;
  decorative?: boolean;
}) {
  return (
    <span
      className={`samoyed samoyed-${mood}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : labels[mood]}
      aria-hidden={decorative || undefined}
    >
      <img
        src={mood === "wave" ? "/clay/samoyed.png" : "/clay/samoyed-expressions.png"}
        alt=""
        width={mood === "wave" ? 1254 : 3072}
        height={mood === "wave" ? 1254 : 1024}
        loading="eager"
      />
    </span>
  );
}
