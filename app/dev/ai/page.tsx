import { notFound } from "next/navigation";
import AiInspector from "./AiInspector";
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function Page() {
  if (process.env.NODE_ENV !== "development" && (process.env.AI_DIAGNOSTIC_ENABLED !== "true" || (process.env.IGDB_DIAGNOSTIC_KEY?.length ?? 0) < 32)) notFound();
  return <AiInspector requiresKey={process.env.NODE_ENV !== "development"} />;
}
