// Portfolio-specific Umami integration. No cookies, user IDs or iframe instrumentation.
(()=>{
 const windowRef=window;
 if(windowRef.portfolioAnalytics)return;
 const {websiteId='',trackerSrc=''}=document.currentScript?.dataset||{};
 const projects=new Set(['bow','bl','claw','farm','multipliers','statec','tank','wwh']);
 const languages=new Set(['ru','en']);
 const sources=new Set(['cover','case','switch','restart']);
 const siteOrigin='https://asmozankov.github.io';
 const sitePath='/playable-ads-portfolio/';
 const utmKeys=new Set(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','utm_source_platform','utm_creative_format','utm_marketing_tactic']);
 const privacyBlocked=()=>{
  const navigator=windowRef.navigator;
  if(navigator.globalPrivacyControl===true||['1','yes'].includes(navigator.doNotTrack)||windowRef.doNotTrack==='1')return true;
  try{return Boolean(windowRef.localStorage.getItem('umami.disabled'));}catch{return false;}
 };
 const {location}=windowRef;
 const correctPage=location.origin===siteOrigin&&[sitePath,sitePath+'index.html',sitePath.slice(0,-1)].includes(location.pathname)&&windowRef.top===windowRef;
 windowRef.portfolioAnalytics={demoStart(){}};
 if(!correctPage||privacyBlocked()||!/^([\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12})$/i.test(websiteId))return;
 let trackerURL;
 try{trackerURL=new URL(trackerSrc);}catch{return;}
 if(trackerURL.protocol!=='https:'||trackerURL.username||trackerURL.password)return;

 // Use only known deep-link and campaign parameters. Never include a fragment,
 // arbitrary query parameters, contact destinations or identifying event data.
 function trackedURL(){
  const url=new URL(location.href), params=new URLSearchParams();
  for(const [key,value] of url.searchParams){
   const safeCampaign=utmKeys.has(key)&&/^[\p{L}\p{N}._+ -]{1,100}$/u.test(value)&&!/^\+?[\d .-]{7,}$/.test(value);
   if(safeCampaign||(key==='project'&&projects.has(value))||(key==='lang'&&languages.has(value)))params.append(key,value);
  }
  return sitePath+(params.size?'?'+params:'');
 }
 function trackedReferrer(){
  try{const ref=new URL(document.referrer);return ['http:','https:'].includes(ref.protocol)?ref.origin:'';}catch{return '';}
 }

 // One explicit pageview per document, not another one for every hash navigation.
 // Calls use Umami's documented function form to filter payload URL/referrer.
 let ready=false,initializing=false,failed=false;
 const pending=[];
 function send(name,data){
  if(privacyBlocked()||failed)return Promise.resolve();
  try{
   return Promise.resolve(windowRef.umami.track(props=>({
    ...props,url:trackedURL(),referrer:trackedReferrer(),...(name?{name,data}:{})
   }))).catch(()=>{});
  }catch{return Promise.resolve();}
 }
 function track(name,data){
  if(failed||privacyBlocked())return;
  if(ready){void send(name,data);return;}
  if(pending.length<24)pending.push([name,data]);
 }
 windowRef.portfolioAnalytics={demoStart(project,language,source){
  if(projects.has(project)&&languages.has(language)&&sources.has(source))track('demo_start',{project,language,source});
 }};
 function handleLink(event){
  const button=event.button;
  if(event.type==='auxclick'?button!==1:button!==0)return;
  const anchor=event.target?.closest?.('a[href]');
  if(!anchor)return;
  let url;
  try{url=new URL(anchor.href,location.href);}catch{return;}
  const pdf=url.origin===siteOrigin&&url.pathname.startsWith(sitePath+'pdf/')&&url.pathname.match(/\/pdf\/Alexander-Smozhankov-(RU|EN)\.pdf$/);
  if(pdf){track('pdf_download_click',{language:pdf[1].toLowerCase()});return;}
  if(url.protocol==='mailto:')track('contact_click',{channel:'email'});
  else if(url.origin==='https://www.linkedin.com'&&url.pathname.startsWith('/in/'))track('contact_click',{channel:'linkedin'});
 }
 document.addEventListener('click',handleLink);
 document.addEventListener('auxclick',handleLink);

 const tracker=document.createElement('script');
 tracker.src=trackerURL.href;
 tracker.async=true;
 tracker.referrerPolicy='no-referrer';
 tracker.dataset.websiteId=websiteId;
 tracker.dataset.domains=location.hostname;
 tracker.dataset.autoTrack='false';
 tracker.dataset.excludeHash='true';
 tracker.dataset.doNotTrack='true';
 tracker.onload=()=>{
  if(initializing||failed)return;
  initializing=true;
  if(typeof windowRef.umami?.track!=='function'){failed=true;pending.length=0;return;}
  void send().finally(()=>{ready=true;for(const [name,data] of pending.splice(0))void send(name,data);});
 };
 tracker.onerror=()=>{failed=true;pending.length=0;};
 document.head.appendChild(tracker);
})();
