import lighthouse from 'lighthouse';
import {launch} from 'chrome-launcher';
import desktop from 'lighthouse/core/config/desktop-config.js';
import{mkdir,writeFile}from'node:fs/promises';
import{resolve}from'node:path';
const phase=process.argv[2]||'before';const url=process.env.TEST_BASE_URL||'https://xmurderessx.github.io/Burgerhouse_Caffee/';
const dir=`.npm-cache/performance-20261207/${phase}`;await mkdir(dir,{recursive:true});
const results=[];
for(const device of['mobile','desktop'])for(let run=1;run<=Number(process.env.LIGHTHOUSE_RUNS||3);run++){
 const profile=resolve(dir,`browser-${device}-${run}`);await mkdir(profile,{recursive:true});
 const chrome=await launch({chromePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',chromeFlags:['--headless','--disable-extensions'],userDataDir:profile});
 try{const r=await lighthouse(url,{port:chrome.port,output:['json','html'],logLevel:'error',onlyCategories:['performance','accessibility','best-practices','seo']},device==='desktop'?desktop:undefined);
 await writeFile(`${dir}/${device}-${run}.json`,r.report[0]);await writeFile(`${dir}/${device}-${run}.html`,r.report[1]);
 const l=r.lhr,a=l.audits;
 const row={device,run,url,time:l.fetchTime,version:l.lighthouseVersion,settings:l.configSettings,warnings:l.runWarnings,scores:Object.fromEntries(Object.entries(l.categories).map(([k,v])=>[k,v.score*100])),metrics:Object.fromEntries(['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','speed-index','total-byte-weight'].map(k=>[k,a[k]?.numericValue])),lcp:a['largest-contentful-paint-element']?.details||a['lcp-discovery-insight']?.details};results.push(row);console.log(JSON.stringify({device,run,scores:row.scores,metrics:row.metrics,warnings:row.warnings}));
 }finally{await chrome.kill();await writeFile(dir+'/summary.json',JSON.stringify({phase,url,results},null,2));}
}
