import CatalogueClient from "./CatalogueClient";
import { monetisationEnabled } from "@/lib/monetisation";

export default function Catalogue() {
  return <CatalogueClient showMonetisation={monetisationEnabled()} />;
}
