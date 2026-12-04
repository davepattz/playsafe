import type {Metadata} from "next";
import {headers} from "next/headers";
import {notFound} from "next/navigation";
import {timingSafeEqual} from "node:crypto";
import {loadIgdbPlatformReport} from "@/lib/loadIgdbPlatformReport";
import {allowV2Request} from "@/lib/v2RateLimit";
import SearchSiteLayout from "@/components/SearchSiteLayout";
import ConsoleReport from "@/components/report/ConsoleReport";
import ReportMessage from "@/components/report/ReportMessage";
export const dynamic="force-dynamic";
export const runtime="nodejs";
export const metadata:Metadata={title:"Console report preview | PlaySafe.games",robots:{index:false,follow:false}};
type Props={params:Promise<{igdbId:string;platformId:string}>};
export default async function ConsolePreview({params}:Props){
 const requestHeaders=await headers();
 const key=process.env.IGDB_DIAGNOSTIC_KEY;
 const expected=Buffer.from("Bearer "+(key??""));
 const actual=Buffer.from(requestHeaders.get("authorization")??"");
 if(process.env.NODE_ENV!=="development"&&(!key||key.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected)))notFound();
 if(process.env.IGDB_PLATFORM_REPORTS!=="true"||process.env.MONETISATION_ENABLED==="true")notFound();
 const {igdbId,platformId}=await params;
 if(!/^[1-9]\d{0,14}$/.test(igdbId)||!/^[1-9]\d{0,14}$/.test(platformId))notFound();
 if(!await allowV2Request("report",requestHeaders))return <ReportMessage title="Too many report requests" retry>Try again in a moment.</ReportMessage>;
 let data;
 try{data=await loadIgdbPlatformReport(Number(igdbId),Number(platformId));}
 catch{return <ReportMessage title="Console information temporarily unavailable" retry>IGDB information could not be loaded. Try again in a moment.</ReportMessage>;}
 if(!data)notFound();
 return <SearchSiteLayout><ConsoleReport data={data} basePath={"/dev/console/"+igdbId}/></SearchSiteLayout>;
}
