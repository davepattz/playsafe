import test from "node:test";
import assert from "node:assert/strict";
import {matchesPlatform,platformNames} from "../lib/platformSearchFilters.ts";
const steam={provider:"steam",appId:990080,title:"Hogwarts Legacy",platforms:["Windows"],assessmentStatus:"report_available",relatedPlatforms:[{id:130,name:"Nintendo Switch"}]};
const igdb={provider:"igdb",igdbId:1,title:"Zelda",platforms:[{id:508,name:"Nintendo Switch 2"}],assessmentStatus:"not_assessed"};
test("filters distinguish availability from provider",()=>{
 assert.ok(matchesPlatform(steam,"steam"));
 assert.ok(matchesPlatform(steam,"nintendo"));
 assert.ok(matchesPlatform(igdb,"nintendo"));
 assert.ok(!matchesPlatform(igdb,"steam"));
 assert.ok(!matchesPlatform(igdb,"xbox"));
 assert.ok(platformNames(steam).includes("Steam"));
});
