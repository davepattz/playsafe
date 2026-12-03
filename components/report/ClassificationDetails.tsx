import { translateClassificationAdvice } from "@/lib/classificationEvidence";
import type { ClassificationCard } from "@/lib/reportClassifications";
import { classificationTileStyle } from "@/lib/classificationTiles";

export function RatingTile({ card }: { card: ClassificationCard }) {
  return <p className={`mt-1 inline-flex min-w-10 justify-center rounded-md px-2.5 py-0.5 text-2xl font-bold ${classificationTileStyle(card)}`}>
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
  return <div className="space-y-2 text-sm text-ps-muted">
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
      {record.consumerAdvice && <p className="whitespace-pre-line">{translateClassificationAdvice(record.authorityId, record.consumerAdvice) || record.consumerAdvice}</p>}
      {record.consumerAdvice && translateClassificationAdvice(record.authorityId, record.consumerAdvice) && <p className="whitespace-pre-line">Original advice: {record.consumerAdvice}</p>}
      {(record.platform || record.version) && <p>{[record.platform && `Platform — ${record.platform}`, record.version && `Version — ${record.version}`].filter(Boolean).join(" · ")}</p>}
      <p>Verified <time dateTime={record.verifiedAt}>{formatDate(record.verifiedAt)}</time>.</p>
      {record.note && <p>{record.note}</p>}
      {record.applicability.status === "unconfirmed" ? <p>{record.applicability.reason}</p> :
        <p><a className="underline underline-offset-2" href={record.applicability.evidenceUrl}>Edition evidence</a>
          {applies ? " confirms applicability to this Steam edition." : " covers a specific platform or version. Applicability to this report is unconfirmed."}
        </p>}
    </div>)}
    {card.igdb?.map(record => <div key={record.id} className="mt-2 space-y-1">
      <p><a className="underline underline-offset-2" href={record.sourceUrl}>Rating reported by IGDB</a> ({record.authority})</p>
      {record.descriptors.length ? <p className="whitespace-pre-line">{record.descriptors.join("\\n").replaceAll("\\n", "\n")}</p> : <p>No content descriptors supplied by IGDB.</p>}
      <p>Applicability to this Steam edition is unconfirmed. Not independently verified by PlaySafe.</p>
      <p>Retrieved <time dateTime={record.retrievedAt}>{formatDate(record.retrievedAt)}</time>.</p>
    </div>)}
    {[...additionalSources.values()].map(({ entry, group }) => <div key={JSON.stringify([group, entry.authority, entry.descriptors])}>
      <p><a className="underline underline-offset-2" href={storeUrl}>{steamLabels[group]}</a> ({entry.authority})</p>
      {entry.descriptors && <p className="whitespace-pre-line">{entry.descriptors}</p>}
    </div>)}
  </div>;
}
