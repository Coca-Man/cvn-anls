if('serviceWorker'in navigator&&location.protocol!=='file:'&&!document.getElementById('vite-plugin-pwa:register-dev-sw')){
  (function(){
    var hadController=!!navigator.serviceWorker.controller;
    var reloadTriggered=false;
    var checkTimer=0;
    function safeCheckUpdate(reg){
      try{ if(reg&&typeof reg.update==='function') reg.update().catch(function(){}); }catch(e){}
    }
    function isVersionAutoUpdateEnabled(){
      var localCfg=window.CVN_VERSION_CONFIG;
      if(!localCfg||typeof localCfg!=='object'||String(localCfg.mode||'on').toLowerCase()==='off'){
        return Promise.resolve(false);
      }
      try{
        var verUrl=new URL('./version.json',location.href);
        verUrl.searchParams.set('t',String(Date.now()));
        return fetch(verUrl.href,{cache:'no-store',credentials:'same-origin'})
          .then(function(r){ return r&&r.ok?r.json():null; })
          .then(function(cfg){
            if(cfg&&String(cfg.mode||'on').toLowerCase()==='off') return false;
            return true;
          })
          .catch(function(){ return true; });
      }catch(e){
        return Promise.resolve(true);
      }
    }
    function forceReloadClean(){
      if(reloadTriggered) return;
      isVersionAutoUpdateEnabled().then(function(enabled){
        if(!enabled||reloadTriggered) return;
        try{
          var lastAt=parseInt(sessionStorage.getItem('cvn_sw_reloading_at')||'0',10)||0;
          if(Date.now()-lastAt<12000) return;
          sessionStorage.setItem('cvn_sw_reloading_at',String(Date.now()));
          localStorage.removeItem('cvn_force_reauth_next');
        }catch(e){}
        reloadTriggered=true;
        try{
          var u=new URL(location.href);
          if(u.searchParams.has('v')){
            u.searchParams.delete('v');
            location.replace(u.href);
            return;
          }
        }catch(e){}
        location.reload();
      });
    }
    var register=function(){
      navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(function(reg){
        if(reg.waiting&&navigator.serviceWorker.controller){
          try{ reg.waiting.postMessage({type:'SKIP_WAITING'}); }catch(e){}
        }
        reg.addEventListener('updatefound',function(){
          var nw=reg.installing;
          if(!nw) return;
          nw.addEventListener('statechange',function(){
            if(nw.state==='installed'&&navigator.serviceWorker.controller){
              isVersionAutoUpdateEnabled().then(function(enabled){
                if(enabled){
                  try{ window.dispatchEvent(new CustomEvent('cvn:sw-update-ready')); }catch(e){}
                }
                try{ nw.postMessage({type:'SKIP_WAITING'}); }catch(e){}
              });
            }
          });
        });
        safeCheckUpdate(reg);
        document.addEventListener('visibilitychange',function(){
          if(document.visibilityState==='visible') safeCheckUpdate(reg);
        });
        window.addEventListener('focus',function(){ safeCheckUpdate(reg); });
        window.addEventListener('online',function(){ safeCheckUpdate(reg); });
        if(!checkTimer) checkTimer=setInterval(function(){ safeCheckUpdate(reg); },600000);
      }).catch(function(){});
      navigator.serviceWorker.addEventListener('controllerchange',function(){
        if(!hadController){ hadController=true; return; }
        forceReloadClean();
      });
    };
    if(document.readyState==='complete') register();
    else window.addEventListener('load',register,{once:true});
  })();
}
