import { notFound } from "next/navigation";
import IgdbInspector from "./IgdbInspector";

export const dynamic = "force-dynamic";
export default function IgdbPage() {
  if (process.env.IGDB_ENABLED === "false" || process.env.NODE_ENV !== "development") notFound();
  return <IgdbInspector />;
}
