import test from "node:test";
import assert from "node:assert/strict";
import { igdbSearchBody, normalizeIgdbSuggestions } from "../lib/igdbSearchModel.ts";
const fixture=(id,name,game_type=0)=>({id,name,game_type,platforms:[{id:130,name:"Nintendo Switch"}],cover:{image_id:"co123"},first_release_date:1704067200});
test("query cannot inject APICalypse clauses",()=>{
 const body=igdbSearchBody('Zelda"; limit 500; where id > 0;');
 assert.equal(body.split(";").length,4);
 assert.match(body,/limit 100;$/);
 assert.equal(igdbSearchBody("!"),null);
});
test("rank exact titles and exclude ancillary and unknown types",()=>{
 const results=normalizeIgdbSuggestions([fixture(1,"Zelda sequel"),fixture(2,"Zelda"),fixture(3,"Zelda DLC",1),fixture(4,"Zelda bundle",3),fixture(5,"Zelda unknown",99),fixture(2,"Zelda")],"Zelda");
 assert.deepEqual(results.map(x=>x.igdbId),[2,1]);
 assert.ok(results.every(x=>x.assessmentStatus==="not_assessed"));
 assert.equal(results[0].platforms[0].name,"Nintendo Switch");
 assert.equal(results[0].releaseYear,2024);
});
test("reject missing platforms and unsafe artwork",()=>{
 assert.deepEqual(normalizeIgdbSuggestions([{...fixture(1,"Game"),platforms:[]}],"Game"),[]);
 const result=normalizeIgdbSuggestions([{...fixture(1,"Game"),cover:{image_id:"../evil"}}],"Game");
 assert.equal(result[0].coverImage,undefined);
});

test("modern platforms and explicit edition parent",()=>{
 const old={...fixture(10,"Zelda classic"),platforms:[{id:4,name:"Nintendo 64"}],first_release_date:915148800,total_rating_count:100};
 const modern={...fixture(11,"Zelda adventure"),total_rating_count:100};
 const edition={...fixture(12,"Zelda adventure deluxe"),version_parent:11};
 const results=normalizeIgdbSuggestions([old,modern,edition],"Zelda");
 assert.equal(results[0].igdbId,11);
 assert.equal(results.find(x=>x.igdbId===12).versionParent,11);
});
