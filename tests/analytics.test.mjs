import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../analytics.js',import.meta.url),'utf8');
// Test fixtures are deliberately non-routable and never sent to any server.
const config={websiteId:'00000000-0000-4000-8000-000000000001',trackerSrc:'https://metrics.example.invalid/script.js'};
const base='https://asmozankov.github.io/playable-ads-portfolio/';

function harness({dataset=config,url=base,referrer='',navigator={},frame=false,optOut=false,trackerThrow=false}={}){
 const scripts=[],calls=[],listeners={};
 const location=new URL(url);
 const document={
  currentScript:{dataset},referrer,head:{appendChild(script){scripts.push(script);}},
  createElement(tag){assert.equal(tag,'script');return {dataset:{}};},
  addEventListener(type,listener){(listeners[type]??=[]).push(listener);}
 };
 const window={location,document,navigator,localStorage:{getItem(key){return key==='umami.disabled'&&optOut?'1':null;}}};
 window.top=frame?{}:window;
 const context=vm.createContext({window,document,URL,URLSearchParams,Promise});
 vm.runInContext(source,context);
 const load=()=>{window.umami={track(callback){
  if(trackerThrow)throw Error('tracker unavailable');
  const payload=callback({website:config.websiteId,url:location.pathname+location.search+location.hash,referrer,hostname:location.hostname,language:'en-US',title:'Portfolio'});
  calls.push(JSON.parse(JSON.stringify(payload)));
  return Promise.resolve();
 }};scripts[0].onload();};
 function click(href,type='click',button=0){const anchor={href};for(const listener of listeners[type]??[])listener({type,button,target:{closest:()=>anchor}});}
 async function settle(){await Promise.resolve();await Promise.resolve();await Promise.resolve();await Promise.resolve();}
 return {window,document,scripts,calls,load,click,settle,location};
}

test('disabled by default; local, iframe or privacy-restricted context never fetches tracker',()=>{
 for(const args of [
  {dataset:{}},{dataset:{...config,websiteId:'invalid'}},{dataset:{...config,trackerSrc:'http://metrics.example.invalid/script.js'}},
  {url:'http://127.0.0.1:4173/'},{url:'https://asmozankov.github.io/other/'},{url:'https://asmozankov.github.io/motion-circuit/'},{url:base+'playables/bow.html'},
  {frame:true},{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},{optOut:true}
 ]){
  const h=harness(args);
  assert.equal(h.scripts.length,0);
  assert.doesNotThrow(()=>h.window.portfolioAnalytics.demoStart('bow','ru','cover'));
  h.click(base+'pdf/Alexander-Smozhankov-RU.pdf?v=1');
  assert.equal(h.calls.length,0);
 }
});

test('one pageview, production-only configuration, no sensitive unrelated query, hash or referrer path',async()=>{
 const h=harness({url:base+'?utm_source=linkedin&utm_medium=social&utm_campaign=portfolio&project=claw&lang=en&email=visitor%40example.org&token=secret#project-case',referrer:'https://example.org/private?token=secret'});
 assert.equal(h.scripts.length,1);
 assert.equal(h.scripts[0].src,config.trackerSrc);
 assert.equal(h.scripts[0].dataset.websiteId,config.websiteId);
 assert.equal(h.scripts[0].dataset.autoTrack,'false');
 assert.equal(h.scripts[0].referrerPolicy,'no-referrer');
 h.load();await h.settle();
 assert.equal(h.calls.length,1);
 assert.equal(h.calls[0].name,undefined);
 assert.equal(h.calls[0].url,'/playable-ads-portfolio/?utm_source=linkedin&utm_medium=social&utm_campaign=portfolio&project=claw&lang=en');
 assert.equal(h.calls[0].referrer,'https://example.org');
 h.location.hash='contact';h.load();await h.settle();
 assert.equal(h.calls.length,1,'no repeat pageview on duplicate script load callback');
});

test('restored canonical path accepts trailing slash, bare slug and index document; temporary path is blocked',async()=>{
 for(const url of [base,base.slice(0,-1),base+'index.html']){
  const h=harness({url});assert.equal(h.scripts.length,1);h.load();await h.settle();
  assert.equal(h.calls[0].url,'/playable-ads-portfolio/');
 }
 assert.equal(harness({url:'https://asmozankov.github.io/motion-circuit/'}).scripts.length,0);
});

test('early demo start is queued, event tracks exactly once and only known values are accepted',async()=>{
 const h=harness();
 h.window.portfolioAnalytics.demoStart('bow','ru','cover');
 h.window.portfolioAnalytics.demoStart('fake-slug','ru','cover');
 h.window.portfolioAnalytics.demoStart('claw','xx','case');
 h.window.portfolioAnalytics.demoStart('claw','en','invalid');
 assert.equal(h.calls.length,0);
 h.load();await h.settle();
 h.window.portfolioAnalytics.demoStart('claw','en','switch');
 h.window.portfolioAnalytics.demoStart('claw','en','restart');
 assert.deepEqual(h.calls.filter(c=>c.name).map(c=>[c.name,c.data]),[
  ['demo_start',{project:'bow',language:'ru',source:'cover'}],
  ['demo_start',{project:'claw',language:'en',source:'switch'}],
  ['demo_start',{project:'claw',language:'en',source:'restart'}]
 ]);
});

test('PDF click reports requested language; email and LinkedIn track only channel',async()=>{
 const h=harness();h.load();await h.settle();
 h.click(base+'pdf/Alexander-Smozhankov-RU.pdf?v=1');
 h.click(base+'pdf/Alexander-Smozhankov-EN.pdf?v=1','auxclick',1);
 h.click('mailto:asmozankov@gmail.com?subject=private');
 h.click('https://www.linkedin.com/in/aliaxandr-smazhankou-711505274/?private=secret');
 h.click('https://example.org/pdf/Alexander-Smozhankov-RU.pdf');
 h.click(base+'#contact');
 h.click(base+'pdf/unrelated.pdf');
 h.click(base+'pdf/Alexander-Smozhankov-EN.pdf','auxclick',2);
 assert.deepEqual(h.calls.filter(c=>c.name).map(c=>[c.name,c.data]),[
  ['pdf_download_click',{language:'ru'}],['pdf_download_click',{language:'en'}],
  ['contact_click',{channel:'email'}],['contact_click',{channel:'linkedin'}]
 ]);
 assert.doesNotMatch(JSON.stringify(h.calls),/asmozankov@gmail\.com|private=secret|aliaxandr-smazhankou|subject=/);
});

test('blocked or failing tracker never breaks interactions',async()=>{
 const blocked=harness();blocked.scripts[0].onerror();
 assert.doesNotThrow(()=>blocked.window.portfolioAnalytics.demoStart('bow','en','cover'));
 blocked.click('mailto:asmozankov@gmail.com');assert.equal(blocked.calls.length,0);
 const failure=harness({trackerThrow:true});failure.load();await failure.settle();
 assert.doesNotThrow(()=>failure.window.portfolioAnalytics.demoStart('bow','en','cover'));
 assert.doesNotThrow(()=>failure.click(base+'pdf/Alexander-Smozhankov-EN.pdf'));
});

test('obvious identifiers in UTM values and unsupported deep-link parameters are excluded',async()=>{
 const h=harness({url:base+'?utm_source=visitor%40example.org&utm_campaign=portfolio&utm_content=+375291234567&project=unknown&lang=xx'});
 h.load();await h.settle();
 assert.equal(h.calls[0].url,'/playable-ads-portfolio/?utm_campaign=portfolio');
});
