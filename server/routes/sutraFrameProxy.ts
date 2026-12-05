import { Router } from 'express';
import { ONE_SUTRA_PAGE_CONFIG } from '../../src/config/oneSutraPageConfig.ts';
import { createRateLimiter } from '../middleware/rate-limit.ts';

export const SUTRA_FRAME_PROXY_PREFIX = '/api/sutra-frame/nhuvaytoinghe';
const UPSTREAM_HOSTS = new Set(['www.nhuvaytoinghe.vn', 'nhuvaytoinghe.vn']);
const UPSTREAM_ORIGIN = 'https://www.nhuvaytoinghe.vn';

const sutraProxyLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 240,
});

const sutraStaticAssetLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 2400,
});

interface CachedStaticAsset {
  status: number;
  contentType: string;
  cacheControl: string | null;
  body: Buffer;
  storedAt: number;
}

const STATIC_ASSET_CACHE = new Map<string, CachedStaticAsset>();
const MAX_STATIC_CACHE_ENTRIES = 160;
const MAX_STATIC_ASSET_BYTES = 1024 * 1024; // 1MB per file
const STATIC_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function isImmutableStaticAssetPath(subPath: string): boolean {
  const pathname = subPath.split('?')[0] ?? '';
  return pathname.startsWith('/_next/static/') || /\.(?:woff2?|ttf|otf|png|jpg|jpeg|webp|svg|ico)$/i.test(pathname);
}

function getCachedStaticAsset(cacheKey: string): CachedStaticAsset | null {
  const entry = STATIC_ASSET_CACHE.get(cacheKey);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > STATIC_CACHE_TTL_MS) {
    STATIC_ASSET_CACHE.delete(cacheKey);
    return null;
  }
  // Refresh LRU order
  STATIC_ASSET_CACHE.delete(cacheKey);
  STATIC_ASSET_CACHE.set(cacheKey, entry);
  return entry;
}

function setCachedStaticAsset(cacheKey: string, entry: CachedStaticAsset): void {
  if (entry.body.byteLength > MAX_STATIC_ASSET_BYTES) return;
  if (STATIC_ASSET_CACHE.size >= MAX_STATIC_CACHE_ENTRIES) {
    const oldestKey = STATIC_ASSET_CACHE.keys().next().value;
    if (oldestKey !== undefined) {
      STATIC_ASSET_CACHE.delete(oldestKey);
    }
  }
  STATIC_ASSET_CACHE.set(cacheKey, entry);
}

export function resolveSutraFrameProxyPath(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !UPSTREAM_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    const cleanPath = parsed.pathname && parsed.pathname.startsWith('/') ? parsed.pathname : `/${parsed.pathname}`;
    return `${SUTRA_FRAME_PROXY_PREFIX}${cleanPath}${parsed.search}`;
  } catch {
    return null;
  }
}

export function buildSutraBridgeScript(): string {
  // Runs synchronously at top of <head>, patches routing/assets/media, and removes itself
  // from <head> before Next.js/React hydration so the DOM matches SSR cleanly.
  return `<script>(function(){
var PREFIX=${JSON.stringify(SUTRA_FRAME_PROXY_PREFIX)};
var ORIGINS=['https://www.nhuvaytoinghe.vn','https://nhuvaytoinghe.vn'];
function toProxyUrl(raw){
  if(typeof raw!=='string'||!raw)return raw;
  if(raw.indexOf(PREFIX)===0)return raw;
  if(raw.indexOf('/api/sutra-frame/')===0)return raw;
  if(raw.charAt(0)==='/'&&raw.charAt(1)!=='/')return PREFIX+raw;
  for(var i=0;i<ORIGINS.length;i++){
    var o=ORIGINS[i];
    if(raw===o)return PREFIX+'/';
    if(raw.indexOf(o+'/')===0||raw.indexOf(o+'?')===0)return PREFIX+(raw.charAt(o.length)==='?'?'/':'')+raw.slice(o.length);
  }
  try{
    var curOrigin=window.location.origin;
    if(raw.indexOf(curOrigin+'/')===0){
      var p=raw.slice(curOrigin.length);
      if(p.indexOf(PREFIX)!==0&&p.indexOf('/api/sutra-frame/')!==0){
        return PREFIX+p;
      }
    }
  }catch(e){}
  return raw;
}
function fromProxyUrl(raw){
  if(typeof raw!=='string'||!raw)return raw;
  if(raw.indexOf(PREFIX+'/')===0)return raw.slice(PREFIX.length);
  if(raw===PREFIX)return '/';
  return raw;
}
function expandProxySelector(selector){
  if(typeof selector!=='string'||selector.indexOf('/')===-1)return selector;
  var attrCheck=new RegExp('\\\\[\\\\s*(?:src|href)\\\\b','i');
  if(!attrCheck.test(selector))return selector;
  var attrRewrite=new RegExp('(\\\\[\\\\s*(?:src|href)\\\\s*(?:\\\\^|\\\\*|\\\\$|\\\\||~)?=\\\\s*[\\\\"\\\\x27]?)(/(?!/|api/sutra-frame/))','gi');
  var parts=selector.split(',');
  var out=[];
  for(var i=0;i<parts.length;i++){
    var part=parts[i];
    out.push(part);
    var rewritten=part.replace(attrRewrite,'$1'+PREFIX+'$2');
    if(rewritten!==part)out.push(rewritten);
  }
  return out.join(',');
}
try{
  var cp=window.location.pathname||'/';
  if(cp.indexOf(PREFIX)===0){
    var stripped=cp.slice(PREFIX.length)||'/';
    if(stripped.charAt(0)!=='/')stripped='/'+stripped;
    window.history.replaceState(window.history.state,'',stripped+window.location.search+window.location.hash);
  }
}catch(e){}
try{
  if(navigator.serviceWorker&&typeof navigator.serviceWorker.register==='function'){
    navigator.serviceWorker.register=function(){return Promise.resolve({});};
  }
}catch(e){}
var origFetch=window.fetch;
if(typeof origFetch==='function'){
  window.fetch=function(input,init){
    try{
      if(typeof input==='string'){
        input=toProxyUrl(input);
      }else if(input&&typeof Request!=='undefined'&&input instanceof Request){
        var nextUrl=toProxyUrl(input.url);
        if(nextUrl!==input.url){
          input=new Request(nextUrl,input);
        }
      }else if(input&&typeof URL!=='undefined'&&input instanceof URL){
        input=toProxyUrl(input.toString());
      }
    }catch(e){}
    return origFetch.call(this,input,init);
  };
}
if(typeof XMLHttpRequest!=='undefined'&&XMLHttpRequest.prototype){
  var origOpen=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(method,url){
    var args=Array.prototype.slice.call(arguments);
    if(typeof url==='string')args[1]=toProxyUrl(url);
    return origOpen.apply(this,args);
  };
}
function patchAttrSetter(Proto,prop){
  if(!Proto)return;
  var desc=Object.getOwnPropertyDescriptor(Proto,prop);
  if(!desc||!desc.set||!desc.get)return;
  Object.defineProperty(Proto,prop,{
    configurable:true,
    enumerable:desc.enumerable,
    get:function(){return desc.get.call(this);},
    set:function(v){return desc.set.call(this,typeof v==='string'?toProxyUrl(v):v);}
  });
}
try{
  patchAttrSetter(HTMLScriptElement.prototype,'src');
  patchAttrSetter(HTMLLinkElement.prototype,'href');
  patchAttrSetter(HTMLImageElement.prototype,'src');
  patchAttrSetter(HTMLSourceElement.prototype,'src');
  patchAttrSetter(HTMLMediaElement.prototype,'src');
}catch(e){}
if(typeof Element!=='undefined'&&Element.prototype){
  if(Element.prototype.setAttribute){
    var origSetAttr=Element.prototype.setAttribute;
    Element.prototype.setAttribute=function(name,val){
      try{
        var lower=String(name).toLowerCase();
        if((lower==='src'||lower==='href')&&this.tagName!=='A'&&typeof val==='string'){
          val=toProxyUrl(val);
        }
      }catch(e){}
      return origSetAttr.call(this,name,val);
    };
  }
  if(Element.prototype.getAttribute){
    var origGetAttr=Element.prototype.getAttribute;
    Element.prototype.getAttribute=function(name){
      var val=origGetAttr.call(this,name);
      try{
        var lower=String(name).toLowerCase();
        if((lower==='src'||lower==='href')&&this.tagName!=='A'&&typeof val==='string'){
          return fromProxyUrl(val);
        }
      }catch(e){}
      return val;
    };
  }
}
function patchQueryMethod(Proto,methodName){
  if(!Proto||typeof Proto[methodName]!=='function')return;
  var orig=Proto[methodName];
  Proto[methodName]=function(selector){
    var expanded=expandProxySelector(selector);
    if(expanded!==selector){
      try{return orig.call(this,expanded);}catch(e){}
    }
    return orig.call(this,selector);
  };
}
try{
  if(typeof Document!=='undefined'&&Document.prototype){
    patchQueryMethod(Document.prototype,'querySelector');
    patchQueryMethod(Document.prototype,'querySelectorAll');
  }else if(typeof document!=='undefined'){
    patchQueryMethod(document,'querySelector');
    patchQueryMethod(document,'querySelectorAll');
  }
  if(typeof Element!=='undefined'&&Element.prototype){
    patchQueryMethod(Element.prototype,'querySelector');
    patchQueryMethod(Element.prototype,'querySelectorAll');
  }
}catch(e){}
document.addEventListener('click',function(ev){
  try{
    if(ev.defaultPrevented||ev.button!==0||ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
    var el=ev.target&&ev.target.closest?ev.target.closest('a[href]'):null;
    if(!el)return;
    var href=el.getAttribute('href');
    if(!href||href.charAt(0)==='#'||el.target==='_blank')return;
    var next=toProxyUrl(href);
    if(next!==href){
      ev.preventDefault();
      window.location.href=next;
    }
  }catch(e){}
},false);
var mediaSet=new Set();
var boundMedia=typeof WeakSet!=='undefined'?new WeakSet():null;
var recoveringMedia=typeof WeakSet!=='undefined'?new WeakSet():null;
var pausedByHost=new Set();
var pendingPlaySet=new Set();
var audioCtxSet=new Set();
var suspendedCtxSet=new Set();
var lastMedia=null;
var hasPlayedAny=false;
var hostPausedIntent=false;
var resumingInProgress=false;
var resumeToken=0;
var resumeRetryTimer=null;
var origMediaPlay=null;
var origMediaPause=null;
var wrappedMediaPlay=null;
function notifyParent(payload){
  try{
    if(window.parent&&window.parent!==window&&typeof window.parent.postMessage==='function'){
      var msg={type:'antam:sutra-media-state'};
      if(payload){
        for(var k in payload){
          if(Object.prototype.hasOwnProperty.call(payload,k))msg[k]=payload[k];
        }
      }
      window.parent.postMessage(msg,window.location.origin);
    }
  }catch(e){}
}
function hasPlayableSource(el){
  return Boolean(el&&(el.currentSrc||el.src||el.srcObject));
}
function trackMedia(el){
  if(!el)return;
  mediaSet.add(el);
  if(boundMedia&&boundMedia.has(el))return;
  if(boundMedia)boundMedia.add(el);
  if(typeof el.addEventListener!=='function')return;
  el.addEventListener('playing',function(){
    lastMedia=el;
    hasPlayedAny=true;
    if(hostPausedIntent){
      pausedByHost.add(el);
      try{
        if(origMediaPause){origMediaPause.call(el);}else if(typeof el.pause==='function'){el.pause();}
      }catch(e){}
      return;
    }
    pausedByHost.delete(el);
    notifyParent({state:'playing',ok:true});
  });
  el.addEventListener('pause',function(){
    if(recoveringMedia&&recoveringMedia.has(el))return;
    if(hasPlayedAny&&!el.ended){
      notifyParent({state:'paused',ok:true});
    }
  });
  el.addEventListener('ended',function(){
    pausedByHost.add(el);
    if(hasPlayedAny){
      notifyParent({state:'ended',ok:true});
    }
  });
}
if(typeof HTMLMediaElement!=='undefined'&&HTMLMediaElement.prototype){
  origMediaPlay=HTMLMediaElement.prototype.play;
  origMediaPause=HTMLMediaElement.prototype.pause;
  wrappedMediaPlay=function(){
    var self=this;
    trackMedia(self);
    lastMedia=self;
    if(!hostPausedIntent){
      pausedByHost.delete(self);
    }
    pendingPlaySet.add(self);
    var res=origMediaPlay.apply(this,arguments);
    if(res&&typeof res.then==='function'){
      return res.then(function(val){
        pendingPlaySet.delete(self);
        if(hostPausedIntent){
          pausedByHost.add(self);
          try{origMediaPause.call(self);}catch(e){}
        }
        return val;
      },function(err){
        pendingPlaySet.delete(self);
        throw err;
      });
    }
    pendingPlaySet.delete(self);
    return res;
  };
  HTMLMediaElement.prototype.play=wrappedMediaPlay;
  HTMLMediaElement.prototype.pause=function(){
    trackMedia(this);
    return origMediaPause.apply(this,arguments);
  };
}
function clearHostPauseOnInteraction(){
  hostPausedIntent=false;
}
try{
  document.addEventListener('pointerdown',clearHostPauseOnInteraction,true);
  document.addEventListener('keydown',clearHostPauseOnInteraction,true);
}catch(e){}
var pausedSpeechByHost=false;
if(typeof window.Audio==='function'){
  var NativeAudio=window.Audio;
  var WrappedAudio=function(src){
    var el=arguments.length>0?new NativeAudio(typeof src==='string'?toProxyUrl(src):src):new NativeAudio();
    trackMedia(el);
    return el;
  };
  WrappedAudio.prototype=NativeAudio.prototype;
  window.Audio=WrappedAudio;
}
function wrapAudioContext(name){
  var NativeCtx=window[name];
  if(typeof NativeCtx!=='function')return;
  var WrappedCtx=function(){
    var ctx=new NativeCtx();
    audioCtxSet.add(ctx);
    return ctx;
  };
  WrappedCtx.prototype=NativeCtx.prototype;
  window[name]=WrappedCtx;
}
wrapAudioContext('AudioContext');
wrapAudioContext('webkitAudioContext');
function collectMedia(){
  var out=[];
  mediaSet.forEach(function(el){if(out.indexOf(el)===-1)out.push(el);});
  try{
    var domList=document.querySelectorAll('audio,video');
    for(var i=0;i<domList.length;i++){
      trackMedia(domList[i]);
      if(out.indexOf(domList[i])===-1)out.push(domList[i]);
    }
  }catch(e){}
  return out;
}
function triggerUpstreamPlayButton(){
  try{
    var selectors=['button[aria-label="Phát"]','button[aria-label="Tiếp tục"]','button[aria-label="Play"]','.mini-player-play','.np-ctl-play'];
    var fallbackBtn=null;
    for(var s=0;s<selectors.length;s++){
      var list=document.querySelectorAll(selectors[s]);
      for(var i=0;i<list.length;i++){
        var btn=list[i];
        if(!btn||btn.disabled)continue;
        var label=String(btn.getAttribute('aria-label')||'').toLowerCase();
        if(label.indexOf('tạm dừng')!==-1||label.indexOf('pause')!==-1)continue;
        if(!fallbackBtn)fallbackBtn=btn;
        if(btn.offsetParent!==null||(typeof btn.getClientRects==='function'&&btn.getClientRects().length>0)){
          btn.click();
          return true;
        }
      }
    }
    if(fallbackBtn){
      fallbackBtn.click();
      return true;
    }
  }catch(e){}
  return false;
}
function reloadMediaPreservingTime(el){
  try{
    var savedTime=(!el.ended&&typeof el.currentTime==='number'&&isFinite(el.currentTime)&&el.currentTime>0)?el.currentTime:0;
    if(recoveringMedia)recoveringMedia.add(el);
    if(savedTime>0&&typeof el.addEventListener==='function'){
      var onMeta=function(){
        try{el.currentTime=savedTime;}catch(e){}
        if(recoveringMedia)recoveringMedia.delete(el);
        try{el.removeEventListener('loadedmetadata',onMeta);}catch(e){}
      };
      el.addEventListener('loadedmetadata',onMeta);
    }
    if(typeof el.load==='function')el.load();
    setTimeout(function(){if(recoveringMedia)recoveringMedia.delete(el);},350);
  }catch(e){
    if(recoveringMedia)recoveringMedia.delete(el);
  }
}
function attemptPlayMedia(el,allowRecovery,token){
  if(!el||token!==resumeToken||hostPausedIntent)return false;
  try{
    el.muted=false;
    if(typeof el.volume==='number'&&el.volume===0)el.volume=1;
    if(el.ended){
      try{el.currentTime=0;}catch(e){}
    }
    if(!el.paused&&!el.ended){
      lastMedia=el;
      hasPlayedAny=true;
      pausedByHost.delete(el);
      notifyParent({state:'playing',ok:true});
      return true;
    }
    if(allowRecovery&&(el.error||(el.readyState===0&&el.networkState===3&&hasPlayableSource(el)))){
      reloadMediaPreservingTime(el);
    }
    var playCall=(typeof el.play==='function'&&el.play!==wrappedMediaPlay)?el.play():(origMediaPlay?origMediaPlay.call(el):el.play());
    if(playCall&&typeof playCall.then==='function'){
      playCall.then(function(){
        if(token!==resumeToken||hostPausedIntent){
          pausedByHost.add(el);
          try{if(origMediaPause){origMediaPause.call(el);}else{el.pause();}}catch(e){}
          return;
        }
        lastMedia=el;
        hasPlayedAny=true;
        pausedByHost.delete(el);
        notifyParent({state:'playing',ok:true});
      },function(err){
        if(token!==resumeToken||hostPausedIntent)return;
        var errName=err&&err.name?String(err.name):'PlayError';
        if(errName==='AbortError'&&allowRecovery){
          resumeRetryTimer=setTimeout(function(){
            resumeRetryTimer=null;
            if(token===resumeToken&&!hostPausedIntent){
              attemptPlayMedia(el,false,token);
            }
          },140);
          return;
        }
        if(errName!=='NotAllowedError'){
          if(triggerUpstreamPlayButton()){
            resumeRetryTimer=setTimeout(function(){
              resumeRetryTimer=null;
              if(token===resumeToken&&!hostPausedIntent&&el.paused){
                pausedByHost.add(el);
                notifyParent({state:'paused',ok:false,reason:errName});
              }
            },500);
            return;
          }
          if(allowRecovery&&hasPlayableSource(el)){
            reloadMediaPreservingTime(el);
            attemptPlayMedia(el,false,token);
            return;
          }
        }
        pausedByHost.add(el);
        notifyParent({state:'paused',ok:false,reason:errName});
      });
    }else{
      lastMedia=el;
      hasPlayedAny=true;
      pausedByHost.delete(el);
      notifyParent({state:'playing',ok:true});
    }
    return true;
  }catch(e){
    pausedByHost.add(el);
    notifyParent({state:'paused',ok:false,reason:'PlayException'});
    return false;
  }
}
var bridge={
  pause:function(){
    hostPausedIntent=true;
    resumeToken+=1;
    resumingInProgress=false;
    if(resumeRetryTimer){clearTimeout(resumeRetryTimer);resumeRetryTimer=null;}
    var list=collectMedia();
    for(var i=0;i<list.length;i++){
      var el=list[i];
      if(!el)continue;
      if(!el.paused&&!el.ended){
        pausedByHost.add(el);
        try{if(origMediaPause){origMediaPause.call(el);}else{el.pause();}}catch(e){}
      }else if(pendingPlaySet.has(el)){
        pausedByHost.add(el);
      }
    }
    pendingPlaySet.forEach(function(el){if(el)pausedByHost.add(el);});
    audioCtxSet.forEach(function(ctx){
      if(ctx&&ctx.state==='running'&&typeof ctx.suspend==='function'){
        suspendedCtxSet.add(ctx);
        try{ctx.suspend().catch(function(){});}catch(e){}
      }
    });
    try{
      if(window.speechSynthesis&&window.speechSynthesis.speaking&&!window.speechSynthesis.paused){
        pausedSpeechByHost=true;
        window.speechSynthesis.pause();
      }
    }catch(e){}
    return true;
  },
  resume:function(){
    var list=collectMedia();
    for(var a=0;a<list.length;a++){
      var activeEl=list[a];
      if(activeEl&&!activeEl.paused&&!activeEl.ended){
        hostPausedIntent=false;
        pausedByHost.delete(activeEl);
        notifyParent({state:'playing',ok:true});
        return true;
      }
    }
    if(resumingInProgress)return true;
    resumingInProgress=true;
    setTimeout(function(){resumingInProgress=false;},120);
    hostPausedIntent=false;
    resumeToken+=1;
    if(resumeRetryTimer){clearTimeout(resumeRetryTimer);resumeRetryTimer=null;}
    var token=resumeToken;
    suspendedCtxSet.forEach(function(ctx){
      if(ctx&&ctx.state==='suspended'&&typeof ctx.resume==='function'){
        try{ctx.resume().catch(function(){});}catch(e){}
      }
    });
    suspendedCtxSet.clear();
    try{
      if(pausedSpeechByHost&&window.speechSynthesis&&window.speechSynthesis.paused){
        pausedSpeechByHost=false;
        window.speechSynthesis.resume();
      }
    }catch(e){}
    var candidates=[];
    pausedByHost.forEach(function(el){if(el&&candidates.indexOf(el)===-1)candidates.push(el);});
    if(lastMedia&&candidates.indexOf(lastMedia)===-1)candidates.push(lastMedia);
    for(var i=0;i<list.length;i++){
      if(list[i]&&candidates.indexOf(list[i])===-1)candidates.push(list[i]);
    }
    for(var c=0;c<candidates.length;c++){
      var candidate=candidates[c];
      if(candidate&&hasPlayableSource(candidate)){
        return attemptPlayMedia(candidate,true,token);
      }
    }
    if(triggerUpstreamPlayButton()){
      return true;
    }
    notifyParent({state:'paused',ok:false,reason:'no_media'});
    return false;
  }
};
window.__antamSutraBridge=bridge;
window.addEventListener('message',function(ev){
  if(ev.origin!==window.location.origin||!ev.data)return;
  if(ev.data.type==='antam:sutra-pause'){bridge.pause();}
  else if(ev.data.type==='antam:sutra-resume'){bridge.resume();}
});
(function(){
  var healthSent=false;
  function postHealth(ready,reason){
    if(healthSent&&!ready)return;
    if(ready)healthSent=true;
    try{
      if(window.parent&&window.parent!==window&&typeof window.parent.postMessage==='function'){
        window.parent.postMessage({type:'antam:sutra-frame-health',ready:Boolean(ready),reason:reason||''},window.location.origin);
      }
    }catch(e){}
  }
  function isContentReady(){
    try{
      var path=window.location.pathname||'';
      if(path.indexOf('/nghe')===0){
        if(document.querySelector('.nghe-checking'))return false;
        return Boolean(document.querySelector('.nghe-wrap, .nghe-card, .nghe-list, main h1, main button'));
      }
      var main=document.querySelector('main');
      if(main&&main.textContent&&main.textContent.trim().length>0)return true;
      return Boolean(document.body&&document.body.textContent&&document.body.textContent.trim().length>0);
    }catch(e){
      return true;
    }
  }
  function startHealthWatch(){
    if(isContentReady()){postHealth(true);return;}
    var startedAt=Date.now();
    var timer=setInterval(function(){
      if(isContentReady()){
        clearInterval(timer);
        postHealth(true);
        return;
      }
      if(Date.now()-startedAt>=4500){
        clearInterval(timer);
        postHealth(false,'hydration_stuck');
      }
    },250);
  }
  try{
    if(document.readyState==='complete'||document.readyState==='interactive'){
      setTimeout(startHealthWatch,150);
    }else{
      window.addEventListener('DOMContentLoaded',function(){setTimeout(startHealthWatch,150);},{once:true});
    }
  }catch(e){}
})();
try{
  var cs=document.currentScript;
  if(cs&&cs.parentNode)cs.parentNode.removeChild(cs);
}catch(e){}
})();</script>`;
}

export function buildProxiedHtml(html: string): string {
  const rewritten = html.replace(
    /(<(?:link|script|img|source|audio|video)\b[^>]*?\s(?:src|href)=["'])\/(?!\/|api\/sutra-frame\/)([^"']*)/gi,
    `$1${SUTRA_FRAME_PROXY_PREFIX}/$2`
  );
  const bridgeScript = buildSutraBridgeScript();
  if (/<head\b[^>]*>/i.test(rewritten)) {
    return rewritten.replace(/<head\b[^>]*>/i, (match) => `${match}${bridgeScript}`);
  }
  return `${bridgeScript}${rewritten}`;
}

export function buildProxiedCss(css: string): string {
  return css.replace(
    /url\(\s*(['"]?)\/(?!\/|api\/sutra-frame\/)/gi,
    `url($1${SUTRA_FRAME_PROXY_PREFIX}/`
  );
}

export const sutraFrameProxyRouter = Router();

sutraFrameProxyRouter.use('/sutra-frame/nhuvaytoinghe', (req, res, next) => {
  const subPath = req.url && req.url.startsWith('/') ? req.url : `/${req.url ?? ''}`;
  if (isImmutableStaticAssetPath(subPath)) {
    sutraStaticAssetLimiter(req, res, next);
    return;
  }
  sutraProxyLimiter(req, res, next);
}, async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(405).json({ error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const subPath = req.url && req.url.startsWith('/') ? req.url : `/${req.url ?? ''}`;
  let targetUrl: URL;
  try {
    targetUrl = new URL(subPath, UPSTREAM_ORIGIN);
    if (targetUrl.origin !== UPSTREAM_ORIGIN) {
      res.status(400).json({ error: 'INVALID_TARGET' });
      return;
    }
  } catch {
    res.status(400).json({ error: 'INVALID_TARGET' });
    return;
  }

  const isStaticAsset = req.method === 'GET' && isImmutableStaticAssetPath(subPath);
  const cacheKey = targetUrl.toString();
  if (isStaticAsset) {
    const cached = getCachedStaticAsset(cacheKey);
    if (cached) {
      res.status(cached.status);
      if (cached.contentType) res.setHeader('Content-Type', cached.contentType);
      if (cached.cacheControl) res.setHeader('Cache-Control', cached.cacheControl);
      res.send(cached.body);
      return;
    }
  }

  const forwardHeaders: Record<string, string> = {
    'User-Agent': 'AnTamSutraEmbed/1.0',
  };
  const passthroughKeys = [
    'accept',
    'accept-language',
    'rsc',
    'next-router-state-tree',
    'next-router-prefetch',
    'next-url',
    'range',
  ];
  for (const key of passthroughKeys) {
    const val = req.headers[key];
    if (typeof val === 'string' && val.length > 0) {
      forwardHeaders[key] = val;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), Math.max(ONE_SUTRA_PAGE_CONFIG.embedLoadTimeoutMs, 15_000));

  try {
    let currentUrl = targetUrl.toString();
    let upstreamResponse: Response | null = null;

    for (let hop = 0; hop <= 3; hop += 1) {
      const resp = await fetch(currentUrl, {
        method: req.method,
        headers: forwardHeaders,
        redirect: 'manual',
        signal: controller.signal,
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (location && hop < 3) {
          const nextUrl = new URL(location, currentUrl);
          if (nextUrl.protocol === 'https:' && UPSTREAM_HOSTS.has(nextUrl.hostname.toLowerCase())) {
            currentUrl = nextUrl.toString();
            continue;
          }
        }
      }

      upstreamResponse = resp;
      break;
    }

    if (!upstreamResponse) {
      res.status(502).json({ error: 'UPSTREAM_REDIRECT_FAILED' });
      return;
    }

    const contentType = upstreamResponse.headers.get('content-type') ?? '';
    res.status(upstreamResponse.status);

    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }

    const acceptRanges = upstreamResponse.headers.get('accept-ranges');
    if (acceptRanges) {
      res.setHeader('Accept-Ranges', acceptRanges);
    }

    const contentRange = upstreamResponse.headers.get('content-range');
    if (contentRange) {
      res.setHeader('Content-Range', contentRange);
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    if (contentType.toLowerCase().includes('text/html')) {
      const html = await upstreamResponse.text();
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(buildProxiedHtml(html));
      return;
    }

    if (contentType.toLowerCase().includes('text/css')) {
      const css = await upstreamResponse.text();
      const proxiedCss = buildProxiedCss(css);
      const cacheControl = upstreamResponse.headers.get('cache-control');
      if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      if (isStaticAsset && upstreamResponse.status === 200) {
        setCachedStaticAsset(cacheKey, {
          status: upstreamResponse.status,
          contentType,
          cacheControl,
          body: Buffer.from(proxiedCss, 'utf8'),
          storedAt: Date.now(),
        });
      }
      res.send(proxiedCss);
      return;
    }

    const cacheControl = upstreamResponse.headers.get('cache-control');
    if (cacheControl) {
      res.setHeader('Cache-Control', cacheControl);
    }

    const buf = Buffer.from(await upstreamResponse.arrayBuffer());
    if (isStaticAsset && upstreamResponse.status === 200) {
      setCachedStaticAsset(cacheKey, {
        status: upstreamResponse.status,
        contentType,
        cacheControl,
        body: buf,
        storedAt: Date.now(),
      });
    }
    res.send(buf);
  } catch (err) {
    if (!res.headersSent) {
      const message = err instanceof Error ? err.message : 'Upstream fetch failed';
      res.status(502).json({ error: 'UPSTREAM_UNAVAILABLE', message });
    }
  } finally {
    clearTimeout(timeoutId);
  }
});
