import type { ClassificationCard } from "./reportClassifications";

const neutral = "bg-[#eeeaf2] text-[#392e44]";
const green = "bg-[#176340] text-white";
const yellow = "bg-[#ffe16a] text-[#29230e]";
const blue = "bg-[#175789] text-white";
const red = "bg-[#a22736] text-white";
const black = "bg-[#242128] text-white";
const orange = "bg-[#ffb365] text-[#342112]";
const lightBlue = "bg-[#9dddf2] text-[#142b38]";
const white = "bg-white text-[#242128] ring-1 ring-inset ring-[#b9b4bf]";

// Colours follow each authority's published markings. Tiles use PlaySafe's own shapes and typography.
const palettes = new Map([
  ["acb", new Map([["G", green], ["PG", yellow], ["M", blue], ["MA15+", red], ["R18+", black], ["X18+", black]])],
  ["pegi", new Map([["3", green], ["7", green], ["12", orange], ["16", orange], ["18", red]])],
  ["usk", new Map([["0", white], ["6", yellow], ["12", green], ["16", blue], ["18", red]])],
  ["dejus", new Map([["L", green], ["10", lightBlue], ["12", yellow], ["14", orange], ["16", red], ["18", black]])],
  ["nzoflc", new Map([
    ["G", green], ["PG", yellow], ["M", yellow], ["R", red], ["R13", red],
    ["R15", red], ["R16", red], ["R18", red], ["RP13", red], ["RP16", red], ["RP18", red],
  ])],
  ["esrb", new Map(["E", "E10", "E10+", "T", "M", "AO", "RP"].map((code) => [code, white]))],
]);

export function classificationTileStyle({ authorityId, group, rating }: Pick<ClassificationCard, "authorityId" | "group" | "rating">) {
  if (group !== "official" && group !== "related") return neutral;
  const code = rating.toUpperCase().replace(/\s/g, "");
  return palettes.get(authorityId)?.get(code) ?? neutral;
}
