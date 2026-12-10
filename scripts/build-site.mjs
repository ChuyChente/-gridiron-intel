import { cpSync, existsSync, mkdirSync, rmSync, copyFileSync } from "node:fs";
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
console.log("Built Cloudflare site with "+files.length+" root assets plus icons/ and data/");
