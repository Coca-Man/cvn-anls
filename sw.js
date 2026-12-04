if(!self.define){let e,c={};const i=(i,n)=>(i=new URL(i+".js",n).href,c[i]||new Promise(c=>{if("document"in self){const e=document.createElement("script");e.src=i,e.onload=c,document.head.appendChild(e)}else e=i,importScripts(i),c()}).then(()=>{let e=c[i];if(!e)throw new Error(`Module ${i} didn't register its module`);return e}));self.define=(n,r)=>{const d=e||("document"in self?document.currentScript.src:"")||location.href;if(c[d])return;let b={};const o=e=>i(e,d),s={module:{uri:d},exports:b,require:o};c[d]=Promise.all(n.map(e=>s[e]||o(e))).then(e=>(r(...e),b))}}

define(["./workbox"],function(e){
  "use strict";
  const SHELL_CACHE="cvn-app-shell-v0003";
  const SHELL_PATHS=/\/(?:|index\.html|Readme(?:_Full)?\.html|manifest\.webmanifest|registerSW\.js|css\/styles\.css|js\/(?:config|core|engine|ui-filter-settings|hub-admin|donate|version)\.js)$/i;
  const NO_CACHE_PATHS=/\/version\.json$/i;

  self.addEventListener("fetch",t=>{
    const r=t.request;
    if(!r||r.method!=="GET")return;
    const u=new URL(r.url);
    if(u.origin!==self.location.origin)return;

    if(NO_CACHE_PATHS.test(u.pathname)){
      t.respondWith(
        fetch(new Request(u.href,{cache:"no-store",credentials:"same-origin"}))
          .catch(()=>new Response('{"mode":"off","error":"offline"}',{status:503,headers:{"Content-Type":"application/json"}}))
      );
      return;
    }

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
    {url:"index.html",revision:"45e1f21cd9321a2e52db7d45da665044"},
    {url:"Readme.html",revision:"7d5eeeaa12f892520e9f75810446c151"},
    {url:"Readme_Full.html",revision:"5d3777672c9ae039fe0c4d03b85ea42b"},
    {url:"js/donate.js",revision:"e0cbfc49910aaf2bf7c50e7ac11e5a03"},
    {url:"js/version.js",revision:"f3369488ef9f272aac3d98572dffedb9"},
    {url:"manifest.webmanifest",revision:"a5e0d61620cbafb89183aab8cb7646f4"},
    {url:"registerSW.js",revision:"b32882bd2b8eb79f74e0bc27a5e9378d"},
    {url:"css/styles.css",revision:"d2e8f5a4244029d3f243ccf17a14ae73"},
    {url:"js/config.js",revision:"271de0b7f234d2df879e795008846300"},
    {url:"js/core.js",revision:"67d1f548b2583d4fea2b2a563f98c31d"},
    {url:"js/engine.js",revision:"507ddce2f1a91b538ef3f16dc0650fb5"},
    {url:"js/ui-filter-settings.js",revision:"a44f22ffcd8a29235743403d41958e95"},
    {url:"js/hub-admin.js",revision:"bf1f0ab33cbc35c928e3c7310460b2e8"},
    {url:"images/logo.png",revision:"9c8b0fcd8c48386cf72b6e40a81c5e19"},
    {url:"images/donate.png",revision:"795df2590337f42f3477134a79350f49"},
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
