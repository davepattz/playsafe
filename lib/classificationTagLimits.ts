// Limits apply to specific tag claims. Broad labels such as Violent, Moddable
// and Online Co-Op cannot be ruled out by an age rating alone.
const gore = 4345;
const nudity = 6650;
const sexualContent = 12095;
const sexualThemes = 40500;
const horror = [1667, 1721, 3978];
const gambling = 16250;

// Australian Classification impact limits, ESRB Ratings Guide and PEGI labels.
const limits = new Map<string, { label: string; tags: readonly number[] }>([
  ["au:G", { label: "Australian Classification G", tags: [gore, sexualContent] }],
  ["au:PG", { label: "Australian Classification PG", tags: [gore] }],
  ["esrb:E", { label: "ESRB Everyone", tags: [gore, nudity, sexualContent, sexualThemes, gambling] }],
  ["esrb:E10", { label: "ESRB Everyone 10+", tags: [gore] }],
  ["pegi:3", { label: "PEGI 3", tags: [gore, sexualContent, sexualThemes, gambling, ...horror] }],
  ["pegi:7", { label: "PEGI 7", tags: [gore, sexualContent, sexualThemes, gambling] }],
]);

const claims = new Map<number, string>([
  [4667, "violence|violent combat"],
  [gore, "gore|graphic violence|graphic blood|dismemberment"],
  [nudity, "nudity"],
  [sexualContent, "sexual content|sex scenes"],
  [sexualThemes, "sexual themes?"],
  ...horror.map((id): [number, string] => [id, "horror|frightening content"]),
  [gambling, "gambling|simulated gambling"],
  [3843, "online co[- ]?op|online (?:play|multiplayer|interactivity)"],
  [1669, "mods?|modding|user[- ]generated content"],
]);

const denials = new Map([...claims].map(([id, claim]) =>
  [id, new RegExp(
    "^(?:(?:the|this) game (?:has |includes? |contains? |features? )?)?(?:no |does not (?:contain|include|support|feature|have) )" +
    "(?:(?:[\\w-]+ ){1,4}(?:or|and) )?(?:" + claim + ")\\b" +
    "(?:\\s*(?:,|and|or)\\s*(?!but\\b|except\\b|however\\b|only\\b)[\\w-]+(?: [\\w-]+){0,4})*$", "i"),
  ] as const));

export function classificationTagLimit(tagId: number, authority: string, ratingCode: string) {
  const system = /^(?:acb|oflc)$/i.test(authority) ? "au" : authority.toLowerCase();
  const limit = limits.get(system + ":" + ratingCode);
  return limit?.tags.includes(tagId) ? limit.label : undefined;
}

export function explicitlyDeniesTag(tagId: number, text: string | null | undefined) {
  const denial = denials.get(tagId);
  return Boolean(denial && text?.split(/[.;!?\n\r]+/).some((clause) =>
    !/\b(?:except|but|unless|however|only)\b/i.test(clause) && denial.test(clause.trim())));
}
