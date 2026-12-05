// Manually reviewed, Steam edition-specific developer/support evidence.
export const verifiedCommunication: Readonly<Partial<Record<number, {sourceUrl:string; sourceName?:string; additionalSourceUrl?:string; scope?:string; reviewedAt:string; features:Readonly<Record<string,string>>}>>> = {
  730: {
    sourceUrl: "https://help.steampowered.com/en/faqs/view/3E8D-FA11-0704-C0CD",
    reviewedAt: "2026-12-05",
    features: {
      "In-game chat": "Valve documents in-game player communication through voice and text.",
      "Voice chat": "Valve documents voice communication between players on Counter-Strike 2 servers.",
      "Text chat": "Valve documents in-game text communication between players.",
      "Communication controls": "Valve documents muting, manual unmuting and reporting abusive communication.",
    },
  },
  1938090: {
    sourceUrl: "https://support.activision.com/warzone-2/articles/communication-features-in-warzone",
    additionalSourceUrl: "https://support.activision.com/uk/en/black-ops-7/articles/communication-features-in-black-ops-7",
    sourceName: "Activision support",
    scope: "Documented for Black Ops 7 and Warzone; features vary by included title and mode.",
    reviewedAt: "2026-12-05",
    features: {
      "In-game chat": "The documented titles support voice and text communication.",
      "Voice chat": "Players can communicate by voice in supported modes.",
      "Text chat": "Players can send text messages to other players.",
      "Proximity voice chat": "Proximity chat is available in supported modes and settings.",
      "Communication controls": "Settings include voice and text restrictions, muting and blocking.",
    },
  },
};
