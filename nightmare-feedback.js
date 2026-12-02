/* Damage feedback follows confirmed damage events, independently of heartbeat. */
(function(root){'use strict';
class DamageFeedback{
 constructor(){this.reset()}
 reset(events=[],viewId=null){this.lastEvent=events.at(-1)||null;this.viewId=viewId;this.hitAt=-Infinity}
 frame(events,viewId,now,reducedMotion=false){
  if(viewId!==this.viewId){this.reset(events,viewId)}else{const index=this.lastEvent?events.indexOf(this.lastEvent):-1,pending=index<0&&this.lastEvent?[]:events.slice(index+1);if(pending.some(e=>e.type==='hit'&&e.agent===viewId))this.hitAt=now;this.lastEvent=events.at(-1)||null}
  const age=Math.max(0,now-this.hitAt),fade=Math.max(0,1-age/.85),shake=reducedMotion?0:Math.max(0,1-age/.32)**2;
  return {opacity:.82*fade**1.7,x:Math.sin(age*90+.8)*3.5*shake||0,y:Math.sin(age*111+2)*2.5*shake||0,angle:Math.cos(age*80)*.08*shake||0,scale:1+.014*shake};
 }
}
root.NightmareFeedback={DamageFeedback};if(typeof module!=='undefined')module.exports=root.NightmareFeedback;
})(typeof globalThis!=='undefined'?globalThis:window);
