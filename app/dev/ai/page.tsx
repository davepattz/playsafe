import { notFound } from "next/navigation";
import AiInspector from "./AiInspector";
export const dynamic = "force-dynamic";
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AiInspector />;
}
