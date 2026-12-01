import type { ClassificationCard } from "@/lib/reportClassifications";

const neutralTile = "bg-[#eeeaf2] text-[#392e44]";
// Australian Classification's published marking colours, adapted for plain text tiles.
const australianTiles = new Map([
  ["G", "bg-[#176340] text-white"],
  ["PG", "bg-[#ffe16a] text-[#29230e]"],
  ["M", "bg-[#175789] text-white"],
  ["MA15+", "bg-[#a22736] text-white"],
  ["R18+", "bg-[#242128] text-white"],
  ["X18+", "bg-[#242128] text-white"],
]);

export function RatingTile({ card }: { card: ClassificationCard }) {
  const australian = card.region === "Australia" && card.authorityId === "acb"
    && (card.group === "official" || card.group === "related");
  const colour = australian ? australianTiles.get(card.rating.toUpperCase().replace(/\s/g, "")) : undefined;
  return <p className={`mt-1 inline-flex min-w-10 justify-center rounded-md px-2.5 py-0.5 text-2xl font-bold ${colour ?? neutralTile}`}>
    {card.rating}
  </p>;
}

const steamLabels = {
  official: "Official classification reported by Steam",
  generated: "Steam-generated rating",
  unverified: "Steam rating with unverified origin",
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-AU", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
}

export function ClassificationDetails({ card, storeUrl }: { card: ClassificationCard; storeUrl: string }) {
  const steamPrimary = card.group !== "related" && !card.preferred ? card.group : null;
  const additionalSteam = card.steam.filter(({ group }) => group !== steamPrimary);
  const additionalSources = new Map(additionalSteam.map(({ entry, group }) =>
    [JSON.stringify([group, entry.authority, entry.descriptors]), { entry, group }]));
  return <div className="space-y-2 text-sm text-[#514960]">
    {steamPrimary && <>
      <p className="mt-2"><a className="underline underline-offset-2" href={storeUrl}>{steamLabels[steamPrimary]}</a></p>
      {card.sourceIdentifier && <p>Steam identifier {card.sourceIdentifier}</p>}
      {card.englishDescriptors && <p className="whitespace-pre-line">{card.englishDescriptors}</p>}
      {card.descriptors && <p className="whitespace-pre-line">
        {card.englishDescriptors && <span className="block font-semibold">Original Steam descriptors</span>}
        {card.descriptors}
      </p>}
    </>}
    {card.external.map(({ record, applies }) => <div className="mt-2 space-y-1" key={JSON.stringify([record.sourceUrl, record.reference, record.classificationDate, record.applicability])}>
      <p className="font-semibold">{record.kind === "iarc" ? "Official IARC classification" : "Official authority classification"}</p>
      <p><a className="underline underline-offset-2" href={record.sourceUrl}>{record.authority} source record</a>
        {record.reference && ` (${record.reference})`}
      </p>
      <p>{record.method}{record.classificationDate && <> · <time dateTime={record.classificationDate}>{formatDate(record.classificationDate)}</time></>}</p>
      {record.consumerAdvice && <p className="whitespace-pre-line">{record.consumerAdvice}</p>}
      {(record.platform || record.version) && <p>{[record.platform && `Platform — ${record.platform}`, record.version && `Version — ${record.version}`].filter(Boolean).join(" · ")}</p>}
      <p>Verified <time dateTime={record.verifiedAt}>{formatDate(record.verifiedAt)}</time>.</p>
      {record.note && <p>{record.note}</p>}
      {record.applicability.status === "unconfirmed" ? <p>{record.applicability.reason}</p> :
        <p><a className="underline underline-offset-2" href={record.applicability.evidenceUrl}>Edition evidence</a>
          {applies ? " confirms applicability to this Steam edition." : " covers a specific platform or version. Applicability to this report is unconfirmed."}
        </p>}
    </div>)}
    {[...additionalSources.values()].map(({ entry, group }) => <div key={JSON.stringify([group, entry.authority, entry.descriptors])}>
      <p><a className="underline underline-offset-2" href={storeUrl}>{steamLabels[group]}</a> ({entry.authority})</p>
      {entry.descriptors && <p className="whitespace-pre-line">{entry.descriptors}</p>}
    </div>)}
  </div>;
}
