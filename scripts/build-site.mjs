import { cpSync, existsSync, mkdirSync, rmSync, copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dist="dist";
rmSync(dist,{recursive:true,force:true});
mkdirSync(dist,{recursive:true});
const files=[
 "index.html","style.css","script.js","home.js","home-data.js",
 "scouting-notes.js","stats-snapshot.js","defense.js",
 "pro.js","player-lab.js","injuries.js","season-leaders.js",
 "share.js","install.js","sw.js","manifest.webmanifest",
 "sitemap.xml","robots.txt"
];
for(const file of files){
 if(!existsSync(file))throw new Error("Required website file missing: "+file);
 copyFileSync(file,join(dist,file));
}
for(const dir of ["icons","data"]){
 if(!existsSync(dir))throw new Error("Required asset directory missing: "+dir);
 cpSync(dir,join(dist,dir),{recursive:true});
}
// Guard against deploying a site that Google cannot verify.
const homepage=readFileSync(join(dist,"index.html"),"utf8");
const robots=readFileSync(join(dist,"robots.txt"),"utf8");
const sitemap=readFileSync(join(dist,"sitemap.xml"),"utf8");
if(!homepage.includes('name="google-site-verification"'))throw new Error("Google verification tag missing from homepage");
if(!robots.includes("Sitemap:"))throw new Error("Sitemap not referenced in robots.txt");
if(!sitemap.includes("<urlset"))throw new Error("Sitemap XML not found in published assets");
console.log("Built Cloudflare site with "+files.length+" root assets plus icons/ and data/");
console.log("Verified homepage, Google Search Console tag, robots.txt, sitemap.xml");
