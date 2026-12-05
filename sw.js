if(!self.define){let e,c={};const i=(i,n)=>(i=new URL(i+".js",n).href,c[i]||new Promise(c=>{if("document"in self){const e=document.createElement("script");e.src=i,e.onload=c,document.head.appendChild(e)}else e=i,importScripts(i),c()}).then(()=>{let e=c[i];if(!e)throw new Error(`Module ${i} didn't register its module`);return e}));self.define=(n,r)=>{const d=e||("document"in self?document.currentScript.src:"")||location.href;if(c[d])return;let b={};const o=e=>i(e,d),s={module:{uri:d},exports:b,require:o};c[d]=Promise.all(n.map(e=>s[e]||o(e))).then(e=>(r(...e),b))}}

define(["./workbox"],function(e){
  "use strict";
  const SHELL_CACHE="cvn-app-shell-v0007";
  const SHELL_PATHS=/\/(?:|index\.html|Readme(?:_Full)?\.html|manifest\.webmanifest|registerSW\.js|css\/styles\.css|js\/(?:config|core|effects|mascot|engine|ui-filter-settings|stats-charts|hub-admin)\.js)$/i;

  self.addEventListener("fetch",t=>{
    const r=t.request;
    if(!r||r.method!=="GET")return;
    const u=new URL(r.url);
    if(u.origin!==self.location.origin)return;

    if(r.mode==="navigate"||SHELL_PATHS.test(u.pathname)){
      const cleanPath=(r.mode==="navigate"&&!/Readme(?:_Full)?\.html$/i.test(u.pathname))
        ?new URL("./index.html",self.location.href).href
        :(u.origin+u.pathname);
      const fallbackCache=async()=>{
        const indexHref=new URL("./index.html",self.location.href).href;
        return await self.caches.match(cleanPath,{ignoreSearch:true})
          ||await e.matchPrecache(cleanPath)
          ||await self.caches.match(indexHref,{ignoreSearch:true})
          ||await e.matchPrecache("index.html");
      };
      t.respondWith((async()=>{
        try{
          const net=await fetch(cleanPath,{cache:"no-store",credentials:"same-origin"});
          if(net&&net.ok){
            const c=await self.caches.open(SHELL_CACHE);
            c.put(cleanPath,net.clone()).catch(()=>{});
            return net;
          }
          if(net&&net.status>=500){
            const hit=await fallbackCache();
            if(hit)return hit;
          }
          return net;
        }catch{
          const hit=await fallbackCache();
          if(hit)return hit;
          return new Response("Offline — CVN System",{status:503,headers:{"Content-Type":"text/plain;charset=utf-8"}});
        }
      })());
    }
  });

  self.addEventListener("activate",t=>t.waitUntil(
    self.caches.keys().then(keys=>Promise.all(
      keys.filter(k=>k.startsWith("cvn-app-shell-")&&k!==SHELL_CACHE).map(k=>self.caches.delete(k))
    ))
  ));

  self.skipWaiting();
  e.clientsClaim();
  e.precacheAndRoute([
    {url:"index.html",revision:"3efcd32226a4d813b2fa20501a5edc8a"},
    {url:"Readme.html",revision:"e3b7447b0096280bf2f1f5715acaf887"},
    {url:"Readme_Full.html",revision:"abf0b0923141f2227181badcc997f46c"},
    {url:"manifest.webmanifest",revision:"a5e0d61620cbafb89183aab8cb7646f4"},
    {url:"registerSW.js",revision:"1a4c7005c50bb18f105067c2f5fd433c"},
    {url:"css/styles.css",revision:"1f46e12257ebed262aa55e3200f8b0e4"},
    {url:"js/config.js",revision:"34bd135ca6ca0271512d031521e91801"},
    {url:"js/core.js",revision:"2c00f13a1f774301e3067d83e465df0d"},
    {url:"js/effects.js",revision:"e390015102e407fa808fa76d13590291"},
    {url:"js/mascot.js",revision:"5e33aa5118bfc80d9b9a1d90b56b92e9"},
    {url:"js/engine.js",revision:"29ae6fd640170f1d28d20b3c3742c9f7"},
    {url:"js/ui-filter-settings.js",revision:"7d71e780133b28d6f43d5c606fc9de09"},
    {url:"js/stats-charts.js",revision:"d5db69ecb9e0b2f2545545f97f705d59"},
    {url:"js/hub-admin.js",revision:"8a88091af18247f638cb451bbe56ea07"},
    {url:"images/logo.png",revision:"9c8b0fcd8c48386cf72b6e40a81c5e19"},
    {url:"images/apple-touch-icon.png",revision:"336287ef51cb6e6a223ca098b35d2fc1"},
    {url:"images/pwa-192x192.png",revision:"600df5b01d89adab83e91abd7f87cdae"},
    {url:"images/pwa-512x512.png",revision:"9c8b0fcd8c48386cf72b6e40a81c5e19"},
    {url:"images/pwa-maskable-512x512.png",revision:"6c1c81fbb42e8e1a8f1fb4cb8cdfc6b7"}
  ],{});
  e.cleanupOutdatedCaches();

  self.addEventListener("message",t=>{
    const d=t&&t.data;
    if(!d)return;
    if(d.type==="SKIP_WAITING")self.skipWaiting();
    else if(d.type==="PURGE_APP_SHELL_CACHE"){
      t.waitUntil(self.caches.keys().then(keys=>Promise.all(
        keys.filter(k=>k===SHELL_CACHE||k.includes("-precache-")).map(k=>self.caches.delete(k))
      )));
    }
  });
});
// Precache synced cleanly · digest=533a6d
