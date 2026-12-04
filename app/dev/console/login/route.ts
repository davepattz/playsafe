import {NextResponse} from "next/server";
import {allowV2Request} from "@/lib/v2RateLimit";
import {createPreviewSession,previewPasswordValid,PREVIEW_COOKIE} from "@/lib/consolePreviewAuth";
export const dynamic="force-dynamic";
export const runtime="nodejs";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"};
export async function POST(request:Request){
 if(process.env.IGDB_ENABLED === "false" || process.env.IGDB_PLATFORM_REPORTS!=="true"||process.env.MONETISATION_ENABLED==="true")return new Response(null,{status:404,headers});
 if(request.headers.get("origin")!==new URL(request.url).origin)return new Response(null,{status:403,headers});
 if(!await allowV2Request("report",request.headers))return new Response("Too many requests",{status:429,headers});
 if(!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return new Response(null,{status:415,headers});
 const length=Number(request.headers.get("content-length"));
 if(!Number.isFinite(length)||length<=0||length>2048)return new Response(null,{status:400,headers});
 const form=await request.formData();
 const password=form.get("password");
 if(typeof password!=="string"||!previewPasswordValid(password))return new Response("Invalid preview credentials",{status:403,headers});
 const session=createPreviewSession();if(!session)return new Response(null,{status:404,headers});
 const response=NextResponse.redirect(new URL("/dev/console/135400/130",request.url),303);
 for(const [k,v] of Object.entries(headers))response.headers.set(k,v);
 response.cookies.set(PREVIEW_COOKIE,session.value,{httpOnly:true,secure:process.env.NODE_ENV!=="development",sameSite:"strict",path:"/dev/console",maxAge:session.maxAge});
 return response;
}
export function GET(){
 if(process.env.IGDB_ENABLED === "false" || process.env.IGDB_PLATFORM_REPORTS!=="true"||process.env.MONETISATION_ENABLED==="true"||!process.env.IGDB_DIAGNOSTIC_KEY||process.env.IGDB_DIAGNOSTIC_KEY.length<32)return new Response(null,{status:404,headers});
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Console preview</title><main><h1>PlaySafe console preview</h1><form method="post" action="/dev/console/login"><label>Diagnostic key <input type="password" name="password" required maxlength="256" autocomplete="current-password"></label><button type="submit">Open preview</button></form></main></html>',{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src \'none\'; form-action \'self\'; frame-ancestors \'none\'; base-uri \'none\'","Referrer-Policy":"no-referrer"}});
}
