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
if(typeof Element!=='undefined'&&Element.prototype&&Element.prototype.setAttribute){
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
var pausedByHost=new Set();
var audioCtxSet=new Set();
var suspendedCtxSet=new Set();
var lastMedia=null;
function trackMedia(el){
  if(!el)return;
  mediaSet.add(el);
}
if(typeof HTMLMediaElement!=='undefined'&&HTMLMediaElement.prototype){
  var origMediaPlay=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(){
    trackMedia(this);
    lastMedia=this;
    pausedByHost.delete(this);
    return origMediaPlay.apply(this,arguments);
  };
  var origMediaPause=HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause=function(){
    trackMedia(this);
    return origMediaPause.apply(this,arguments);
  };
}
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
var bridge={
  pause:function(){
    var list=collectMedia();
    for(var i=0;i<list.length;i++){
      var el=list[i];
      if(el&&!el.paused&&!el.ended){
        pausedByHost.add(el);
        try{el.pause();}catch(e){}
      }
    }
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
  },
  resume:function(){
    var resumedAny=false;
    pausedByHost.forEach(function(el){
      if(el&&!el.ended){
        try{
          if(el.paused){
            el.muted=false;
            var p=el.play();
            if(p&&typeof p.catch==='function')p.catch(function(){});
          }
          resumedAny=true;
        }catch(e){}
      }
    });
    pausedByHost.clear();
    if(!resumedAny){
      var list=collectMedia();
      var candidate=lastMedia;
      if(!candidate||candidate.ended){
        for(var i=0;i<list.length;i++){
          if(list[i]&&(list[i].currentSrc||list[i].src||list[i].srcObject)&&!list[i].ended){
            candidate=list[i];
            break;
          }
        }
      }
      if(candidate&&candidate.paused&&!candidate.ended&&(candidate.currentSrc||candidate.src||candidate.srcObject)){
        try{
          candidate.muted=false;
          var p2=candidate.play();
          if(p2&&typeof p2.catch==='function')p2.catch(function(){});
        }catch(e){}
      }
    }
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
  }
};
window.__antamSutraBridge=bridge;
window.addEventListener('message',function(ev){
  if(ev.origin!==window.location.origin||!ev.data)return;
  if(ev.data.type==='antam:sutra-pause'){bridge.pause();}
  else if(ev.data.type==='antam:sutra-resume'){bridge.resume();}
});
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

sutraFrameProxyRouter.use('/sutra-frame/nhuvaytoinghe', sutraProxyLimiter, async (req, res) => {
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
      const cacheControl = upstreamResponse.headers.get('cache-control');
      if (cacheControl) res.setHeader('Cache-Control', cacheControl);
      res.send(buildProxiedCss(css));
      return;
    }

    const cacheControl = upstreamResponse.headers.get('cache-control');
    if (cacheControl) {
      res.setHeader('Cache-Control', cacheControl);
    }

    const buf = Buffer.from(await upstreamResponse.arrayBuffer());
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
