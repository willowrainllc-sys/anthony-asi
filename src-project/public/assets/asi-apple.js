/* Anthony ASI Apple shell: real SVG tab icons (tab PNGs 404), feed cleanup. */
(function(){
var ICONS={
chat:'<path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.6A8.5 8.5 0 1 1 21 11.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 10.5h7M8.5 13.5h4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
feed:'<rect x="3.5" y="4.5" width="17" height="15" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9h10M7 13h10M7 17h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
ideas:'<path d="M9 18h6M10 21h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.1-1 2.1h-5c0-1-.3-1.6-1-2.1A6 6 0 0 1 12 3Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
goals:'<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
library:'<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.7A1.7 1.7 0 0 0 5 19.7Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 18V4.5M9 7.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'};
function svg(id,cls){return '<svg class="'+cls+'" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+ICONS[id]+'</svg>';}
function fixTabs(){
 document.querySelectorAll('nav[data-testid="tab-bar"] button').forEach(function(b){
  var id=(b.getAttribute('data-testid')||'').replace('tab-','');
  if(!ICONS[id]||b.querySelector('.asi-tab-svg'))return;
  var img=b.querySelector('img');var holder=img?img.parentElement:b.firstElementChild;
  if(holder){holder.insertAdjacentHTML('afterbegin',svg(id,'asi-tab-svg'));}
 });
 document.querySelectorAll('img[src^="/images/emoji/tab-"]').forEach(function(img){
  if(img.dataset.asiFixed)return;img.dataset.asiFixed='1';
  var m=img.getAttribute('src').match(/tab-(\w+)\.png/);if(!m||!ICONS[m[1]])return;
  img.insertAdjacentHTML('beforebegin',svg(m[1],'asi-drawer-svg'));
 });
}
function cleanFeed(){
 document.querySelectorAll('[data-testid="tailored-feed"] article p').forEach(function(p){
  if(p.dataset.asiClean)return;var t=p.textContent||'';
  if(/Article URL:|Comments URL:|Points:\s*\d|https?:\/\//.test(t)&&!/Read source/.test(t)){
   p.dataset.asiClean='1';
   var clean=t.replace(/Article URL:\s*\S+/gi,'').replace(/Comments URL:\s*\S+/gi,'').replace(/Points:\s*\d+/gi,'').replace(/#\s*Comments:\s*\d+/gi,'').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim();
   if(clean)p.textContent=clean;else p.style.display='none';
  }
 });
 /* hide mismatched stock media captions from old cached cards */
 document.querySelectorAll('[data-testid="tailored-feed"] figcaption').forEach(function(c){
  if(/Matching (video|image)|Wikimedia|Generated image/.test(c.textContent||'')){
   var fig=c.closest('figure');if(fig)fig.style.display='none';
  }
 });
}
function run(){fixTabs();cleanFeed();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
new MutationObserver(function(){run();}).observe(document.documentElement,{childList:true,subtree:true});
})();
