const one = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];

// Keep the menu button in one place in the DOM for touch and keyboard users.
function setUpNavigation(doc) {
  const win = doc.defaultView;
  const menu = doc.querySelector('.menu');
  const bar = menu.closest('.menubar');
  const nav = doc.getElementById('nav');
  const name = doc.querySelector('.identity h1');
  const phone = win.matchMedia('(max-width: 740px)');

  function syncBar() {
    const scrolled = phone.matches && !doc.body.classList.contains('free') &&
      name.getBoundingClientRect().bottom <= 0;
    bar.classList.toggle('is-compact', phone.matches && (scrolled || nav.classList.contains('open')));
  }
  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    nav.classList.toggle('open', open);
    syncBar();
  }
  menu.onclick = () => toggleMenu(!nav.classList.contains('open'));
  doc.addEventListener('click', e => {
    if (nav.classList.contains('open') && !menu.contains(e.target)) toggleMenu(false);
  });
  doc.addEventListener('focusin', e => {
    if (nav.classList.contains('open') && !bar.contains(e.target)) toggleMenu(false);
  });
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      toggleMenu(false);
      menu.focus({preventScroll: true});
    }
  });
  phone.addEventListener('change', () => toggleMenu(false));
  for (const type of ['scroll', 'resize', 'pageshow']) win.addEventListener(type, syncBar, {passive:true});
  syncBar();
}
setUpNavigation(document);

// Keep the current section highlighted as visitors scroll
const sections=all('nav a:not([hidden])');
let current,chosen='';
function updateNav(){
 if(!sections.length)return;
 const atEnd=innerHeight+scrollY>=document.documentElement.scrollHeight-3;
 let next=sections[0];
 for(const a of sections)if(one(a.hash).getBoundingClientRect().top<=Math.min(190,innerHeight*.29))next=a;
 if(atEnd)next=sections.find(a=>a.hash===chosen&&one(a.hash).getBoundingClientRect().top>=-1)||sections.at(-1);
 if(next===current)return;
 current?.removeAttribute('aria-current');current=next;current.setAttribute('aria-current','location');
 const side=one('header');
 if(getComputedStyle(side).position==='sticky'&&side.scrollHeight>side.clientHeight){
  const b=current.getBoundingClientRect();
  if(current===sections[0])side.scrollTop=0;
  else if(b.top<4||b.bottom>innerHeight)side.scrollTop+=b.top-innerHeight*.5;
 }
}
sections.forEach(a=>a.addEventListener('click',()=>{chosen=a.hash;requestAnimationFrame(updateNav)}));
for(const type of ['wheel','touchmove','keydown'])addEventListener(type,()=>{chosen='';},{passive:true});
for(const type of ['scroll','resize','hashchange','load'])addEventListener(type,updateNav,{passive:true});
updateNav();

// News is stored newest first. Keep every item readable if scripts are disabled.
// The Designer can explicitly override the stylesheet. Older pages use data-visible as a fallback.
const news=one('#news');
const stories=all('#news > ul > li');
const cssCount=getComputedStyle(news).getPropertyValue('--news-visible').trim();
const countSetting=Number(news.dataset.newsOverride || cssCount || news.dataset.visible || 3);
const limit=Number.isSafeInteger(countSetting)&&countSetting>0 ? countSetting : 3;
if(stories.length>limit){
  const archive=document.createElement('details');
  const toggle=document.createElement('summary');
  const older=document.createElement('ul');
  older.append(...stories.slice(limit));
  toggle.textContent='More news';
  archive.append(toggle,older);
  news.append(archive);
  archive.addEventListener('toggle',updateNav);
}

// Publication filters. The same topic keys connect the research links and papers.
const papers=all('.paper'), tabs=all('.filter');
// Labels can change while the topic keys stay attached to the same papers.
function resolveNames(keys,custom,readCSS){
 const normal=v=>String(v||'').trim().replace(/\s+/g,' ');
 const names=keys.map((key,i)=>{
  const raw=String(readCSS(i)||'').trim();
  const quoted=raw.match(/^(['"])(.*)\1$/);
  return normal(custom[i])||normal(quoted?quoted[2]:raw)||key
 });
 const used=new Set(['all']);
 return names.map((name,i)=>{
  let label=name,n=1;
  while(used.has(label.toLowerCase()))label=name+' ('+(++n)+')';
  used.add(label.toLowerCase());return label
 })
}
const keys=["Clinical AI","Machine Learning","Wearable Computing","Health Data Science"];
const custom=tabs.slice(1).map(t=>t.dataset.labelSource==='css'?'':t.textContent);
const theme=getComputedStyle(one('#publications'));
const names=resolveNames(keys,custom,i=>theme.getPropertyValue('--filter-'+(i+1)+'-name'));
const labels=new Map(keys.map((key,i)=>[key,names[i]]));
tabs.forEach((tab,i)=>{
  tab.dataset.topic=i?keys[i-1]:'All';
  if(i)tab.textContent=names[i-1];
});
all('[data-filter]').forEach(a=>{
  const key=a.dataset.filter,label=labels.get(key);
  if(label)a.textContent=label+' papers';
});
const emptyTopic=document.createElement('p');
emptyTopic.setAttribute('role','status');emptyTopic.hidden=true;
emptyTopic.textContent='No papers are currently shown for this topic. Choose All to see the other papers.';
one('#publications .tools').after(emptyTopic);
function selectTopic(topic){
  for(const paper of papers){
    const groups=(paper.dataset.topics||paper.dataset.topic||'').split('|');
    paper.hidden=topic!=='All' && !groups.includes(topic);
  }
  emptyTopic.hidden=topic==='All'||papers.some(p=>!p.hidden);
  tabs.forEach(t=>t.setAttribute('aria-pressed',t.dataset.topic===topic));
  requestAnimationFrame(updateNav);
}
tabs.forEach(t=>t.onclick=()=>selectTopic(t.dataset.topic));
all('[data-filter]').forEach(a=>a.onclick=()=>selectTopic(a.dataset.filter));
selectTopic('All');

// Keep complete bylines in the source and show the shorter citation for large teams.
function compactBylines(articles){
 for(const article of articles){
  const cite=article.querySelector('.citation'),separator=cite?.querySelector('span');
  if(!separator||cite.dataset.authors)continue;
  const authors=cite.textContent.split('\u00b7')[0].trim();
  const names=authors.split(/,\s+(?:and\s+)?/);
  if(names.length<=12)continue;
  const short=names.slice(0,2);
  if(names.includes('Lei Lu')&&!short.includes('Lei Lu')&&names.at(-1)!=='Lei Lu')short.push('\u2026','Lei Lu');
  const preview=short.join(', ')+', \u2026, and '+names.at(-1)+' ';
  cite.dataset.authors=authors;
  while(cite.firstChild!==separator)cite.firstChild.remove();
  const pos=preview.indexOf('Lei Lu');
  if(pos===-1)cite.prepend(preview);
  else{
   const mark=cite.ownerDocument.createElement('strong');mark.textContent='Lei Lu';
   cite.prepend(preview.slice(0,pos),mark,preview.slice(pos+6));
  }
 }
}
compactBylines(papers);

// Show initials if the external portrait cannot load
const img=one('.portrait img');
const hide=()=>img.hidden=true;
img.addEventListener('error',hide);
if(img.complete&&!img.naturalWidth)hide();
