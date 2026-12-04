import "server-only";
import {createHmac,timingSafeEqual} from "node:crypto";
export const PREVIEW_COOKIE="playsafe_console_preview";
const ttl=1800;
function equal(a:string,b:string){const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function key(){const value=process.env.IGDB_DIAGNOSTIC_KEY;return value&&value.length>=32?value:undefined;}
function sign(secret:string,expiry:string){return createHmac("sha256",secret).update("console-preview:"+expiry).digest("hex");}
export function previewPasswordValid(password:string){const secret=key();return !!secret&&equal(password,secret);}
export function createPreviewSession(){const secret=key();if(!secret)return null;const expiry=String(Math.floor(Date.now()/1000)+ttl);return {value:expiry+"."+sign(secret,expiry),maxAge:ttl};}
export function previewAuthorized(header:string|null,session?:string){
 if(process.env.NODE_ENV==="development")return true;
 const secret=key();if(!secret)return false;
 if(header&&equal(header,"Bearer "+secret))return true;
 if(!session||!/^\d{10,12}\.[a-f0-9]{64}$/.test(session))return false;
 const [expiry,signature]=session.split(".");
 const now=Math.floor(Date.now()/1000);
 return Number(expiry)>now&&Number(expiry)<=now+ttl&&equal(signature,sign(secret,expiry));
}
