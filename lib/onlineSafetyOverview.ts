import type { SteamGameMetadata } from "./steamMetadata";

/** Compact, non-inferential display labels for Steam's reported features. */
export function onlineSafetyOverview(game: Pick<SteamGameMetadata, "multiplayer" | "workshop">) {
  const names = [...new Set((game.multiplayer ?? [])
    .map(item => item.name.trim()).filter(Boolean))];
  // A generic multiplayer descriptor does not establish online play.
  const specific = names.filter(name => !/^multi[ -]?player$/i.test(name));
  const multiplayer = specific.length ? specific.join(" · ")
    : names.length ? "Available (mode unspecified)"
    : "Not identified in Steam data";
  const workshop = game.workshop === true
    ? "Available — community content may differ from the base game."
    : "Not listed in available Steam data.";
  return { multiplayer, workshop };
}
