import type { AgeBand } from "./model";

export type YoutubeDrillDemo = {
  kind: "youtube";
  videoId: string;
  startSeconds: number;
  endSeconds: number;
  title: string;
  credit: string;
  page: string;
  cue: string;
  description: string;
  limit: string;
  review: { status: "core"; embeddable: true; verifiedOn: string; evidence: string };
  madeForKids: boolean | "unknown";
  providerReview?: {
    method: "youtube-data-api-v3";
    checkedAt: string;
    expiresAt: string;
  };
  /** Authored viewer guidance; creator titles and attribution remain original. */
  viewerCopy?: {
    es: { cue: string; description: string; limit: string };
  };
};

export function validYoutubeDemo(demo: YoutubeDrillDemo): boolean {
  return (
    demo.review.status === "core" &&
    demo.review.embeddable === true &&
    /^[a-zA-Z0-9_-]{11}$/.test(demo.videoId) &&
    Number.isFinite(demo.startSeconds) &&
    Number.isFinite(demo.endSeconds) &&
    demo.startSeconds >= 0 &&
    demo.endSeconds > demo.startSeconds &&
    demo.endSeconds - demo.startSeconds <= 120 &&
    demo.page === `https://www.youtube.com/watch?v=${demo.videoId}` &&
    /^\d{4}-\d{2}-\d{2}$/.test(demo.review.verifiedOn) &&
    Boolean(demo.title.trim() && demo.credit.trim() && demo.review.evidence.trim())
  );
}

// An unknown age or unknown provider child-directed status never creates an embed.
export function canEmbedYoutubeDemo(
  demo: YoutubeDrillDemo,
  ageBand?: AgeBand,
  now = Date.now(),
): boolean {
  const providerCurrent =
    !demo.providerReview ||
    (Number.isFinite(Date.parse(demo.providerReview.checkedAt)) &&
      Number.isFinite(Date.parse(demo.providerReview.expiresAt)) &&
      Date.parse(demo.providerReview.expiresAt) >
        Date.parse(demo.providerReview.checkedAt) &&
      Date.parse(demo.providerReview.expiresAt) -
        Date.parse(demo.providerReview.checkedAt) <=
        30 * 24 * 60 * 60 * 1000 &&
      now >= Date.parse(demo.providerReview.checkedAt) &&
      now < Date.parse(demo.providerReview.expiresAt));
  return (
    validYoutubeDemo(demo) &&
    (ageBand === "13to17" || ageBand === "adult") &&
    demo.madeForKids === false &&
    providerCurrent
  );
}

/** Only public clip coordinates enter the document; no player profile or recordings. */
export function youtubeDemoDocument(demo: YoutubeDrillDemo, origin: string): string {
  if (!validYoutubeDemo(demo) || !/^https?:\/\/[a-zA-Z0-9.:-]+$/.test(origin))
    throw Error("Invalid demo configuration");
  const config = JSON.stringify({
    videoId: demo.videoId,
    start: demo.startSeconds,
    end: demo.endSeconds,
    origin,
  });
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#player{margin:0;width:100%;height:100%;background:#101812}body{overflow:hidden}</style></head><body><div id="player"></div><script>
  var config=${config},player,playing=false,boundsTimer=null;
  function report(type){var message=JSON.stringify({type:type});if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(message);}else{window.parent.postMessage(message,'*');}}
  function clearBounds(){if(boundsTimer!==null){clearInterval(boundsTimer);boundsTimer=null;}}
  function clip(){return {videoId:config.videoId,startSeconds:config.start,endSeconds:config.end};}
  function stop(){playing=false;clearBounds();if(player&&player.pauseVideo)player.pauseVideo();}
  function reset(){if(player&&playing){clearBounds();player.loadVideoById(clip());}}
  function checkBounds(){if(!playing||!player||!player.getCurrentTime)return;var time=player.getCurrentTime();if(!Number.isFinite(time))return;if(time>=config.end){reset();}else if(time<config.start-0.25&&player.seekTo){player.seekTo(config.start,true);}}
  function onYouTubeIframeAPIReady(){var vars={autoplay:0,controls:1,playsinline:1,origin:config.origin};if(Math.floor(config.end)>Math.ceil(config.start)){vars.start=Math.ceil(config.start);vars.end=Math.floor(config.end);}player=new YT.Player('player',{host:'https://www.youtube-nocookie.com',videoId:config.videoId,width:'100%',height:'100%',playerVars:vars,events:{onReady:function(){player.cueVideoById(clip());report('ready');},onStateChange:function(event){if(event.data===YT.PlayerState.PLAYING){playing=true;checkBounds();if(boundsTimer===null)boundsTimer=setInterval(checkBounds,100);}else{clearBounds();if(event.data===YT.PlayerState.ENDED){reset();}else if(event.data===YT.PlayerState.PAUSED){playing=false;}}},onError:function(){stop();report('error');}}});}
  document.addEventListener('visibilitychange',function(){if(document.hidden)stop();});window.addEventListener('pagehide',function(){stop();});
  var tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';tag.onerror=function(){report('error');};document.body.appendChild(tag);
  </script></body></html>`;
}
