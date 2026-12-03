import { translateClassificationAdvice } from "@/lib/classificationEvidence";
import type { ClassificationCard } from "@/lib/reportClassifications";
import { classificationCardSummary } from "@/lib/classificationCardSummary";
import { classificationTileStyle } from "@/lib/classificationTiles";

export function RatingTile({ card }: { card: ClassificationCard }) {
  return <p className={`mt-1 inline-flex min-w-10 justify-center rounded-md px-2.5 py-0.5 text-2xl font-bold ${classificationTileStyle(card)}`}>
    {card.rating.toUpperCase()}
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
  const summary = classificationCardSummary(card);
  return <div className="mt-2 space-y-2 text-sm text-ps-muted">
    {summary.primary.length > 0 && <p>{summary.primary.join(", ")}</p>}
    {summary.additionalIgdb.length > 0 && <div className="space-y-1 border-t border-ps-border pt-2">
      <p className="font-semibold">{summary.related && !summary.primary.length ? "IGDB descriptors" : "Additional IGDB descriptors"}</p>
      <p>{summary.additionalIgdb.join(", ")}</p>
    </div>}
    {summary.related && <p className="text-xs">Steam edition applicability unconfirmed.</p>}
    {!summary.related && summary.additionalIgdb.length > 0 && <p className="text-xs">Additional IGDB advice: Steam edition applicability unconfirmed.</p>}
    <details className="border-t border-ps-border pt-2">
      <summary className="cursor-pointer rounded-md font-semibold text-ps-accent focus-visible:outline-2 focus-visible:outline-offset-2">Evidence</summary>
      <div className="mt-2 space-y-3 break-words">
        {summary.sources.length > 0 && <p className="font-semibold">{summary.sources.join(" · ")}</p>}
    {steamPrimary && <>
      <p className="mt-2 font-semibold"><a className="underline underline-offset-2" href={storeUrl}>{steamLabels[steamPrimary]}</a></p>
      {card.sourceIdentifier && <p>Steam identifier {card.sourceIdentifier}</p>}
      {card.englishDescriptors && <p className="whitespace-pre-line">{card.englishDescriptors}</p>}
      {card.descriptors && card.descriptors !== card.englishDescriptors && <p className="whitespace-pre-line">
        {card.englishDescriptors && <span className="font-semibold">Original descriptor: </span>}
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
    {card.igdb?.map(record => <div key={record.id} className="space-y-1 border-t border-ps-border pt-3">
      <p className="font-semibold"><a className="underline underline-offset-2" href={record.sourceUrl}>IGDB classification</a></p>
      <p>Rating: {record.rating.toUpperCase()} · {record.authority}</p>
      {record.descriptors.length ? <p className="whitespace-pre-line">{record.descriptors.join("\n")}</p> : <p>No content descriptors supplied.</p>}
      <p>Applicability to this Steam edition is unconfirmed. Not independently verified by PlaySafe.</p>
      <p>Retrieved <time dateTime={record.retrievedAt}>{formatDate(record.retrievedAt)}</time>.</p>
    </div>)}
    {[...additionalSources.values()].map(({ entry, group }) => <div key={JSON.stringify([group, entry.authority, entry.descriptors])}>
      <p><a className="underline underline-offset-2" href={storeUrl}>{steamLabels[group]}</a> ({entry.authority})</p>
      {entry.descriptors && <p className="whitespace-pre-line">{entry.descriptors}</p>}
    </div>)}
      </div>
    </details>
  </div>;
}
