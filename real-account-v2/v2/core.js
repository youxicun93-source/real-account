'use strict';
window.RA=(()=>{
const paths={
 castle:'M2 21V7h2v2h2V7h2v5h8V7h2v2h2V7h2v14h-8v-4a2 2 0 0 0-4 0v4z M9 12V6l3-4 3 4v6M5 13v2m14-2v2M8 6h8',
 book:'M12 21C9 18 6 18 2 18V4q7-1 10 2 3-3 10-2v14q-7-1-10 3V6M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
 battle:'M20 2l-4 1L6 14l3 3L20 6l1-4zM4 12l8 8M3 21l4-5M4 2l4 1 4 4-3 3-6-5-1-3zM17 13l2 2-3 3-3-2m0 4 7-8m-3 5 4 4',
 ship:'M2 16h20l-4 5H6zM11 16V2l5 1-5 2M9 6 3 13h6zm5 0v7h7zM2 23l5-1 5 1 5-1 5 1',
 hammer:'m3 4 5-2 7 7-4 4-2-2 1-2-4-4zM13 10l6-6 2 2-6 6M10 13l-8 8 2 1 8-7m2-2 7 8m-8-6 6 7 2-1',
 mission:'M4 7H1V5q0-3 3-3h15q4 0 4 4v1h-6m2-5q-2 0-2 4v13a3 3 0 0 1-6 0v-2H1q0 5 4 5h9M4 2v15m4-9h6m-6 4h5',
 gear:'M8 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-6 9v-2a6 5 0 0 1 12 0v2zM16 5a3 3 0 1 1 0 6m0 3q6 0 6 6h-5',
 growth:'M3 20h18M5 16v-2m5 2v-5m5 5V9m5 7V6M3 10l7-5 3 1 7-5m-5 0h5v4',
 clock:'M12 3a9 9 0 1 0 .1 0M12 7v6l4 2',
 star:'M12 2l3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z',
 shield:'M12 2 3 6q0 12 9 16 9-4 9-16zM12 3v17',
 sword:'M21 2l-1 6L9 18l-4-4L16 3zM3 12l9 9M2 22l5-6',
 coin:'M12 2a10 10 0 1 0 .01 0 M12 5a7 7 0 1 0 .01 0M12 8l3 4-3 4-3-4z',
 gem:'M2 9l5-6h10l5 6-10 12zM2 9h20M7 3l5 18 5-18',
 heart:'M12 21 3 12C-2 4 7 0 12 7c5-7 14-3 9 5z',
 bag:'M4 9h16l2 12H2zM8 9V6a4 4 0 1 1 8 0v3M10 13h4',
 check:'M3 12l6 6L21 5',arrow:'M9 4l8 8-8 8',plus:'M12 4v16M4 12h16',close:'M5 5l14 14M19 5 5 19',
 play:'M6 3v18l15-9z',menu:'M5 6h16M5 12h16M5 18h16M1 6h.1M1 12h.1M1 18h.1',
 trophy:'M6 3h12v5q0 8-6 8t-6-8zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10',
 person:'M12 3a4 4 0 1 0 .01 0 M4 21a8 7 0 1 1 16 0z',
 sound:'M2 9h4l6-6v18l-6-6H2zM16 8q4 4 0 8M19 5q7 7 0 14',mute:'M2 9h4l6-6v18l-6-6H2zM16 9l6 6m0-6-6 6',
 fire:'M13 2Q13 7 7 11L5 8C-2 26 24 27 20 11l-2 2Q18 6 13 2zM12 21q-5-2 1-7 4 6-1 7',
 map:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
 spark:'M10 3Q10 12 1 13q9 1 9 10 1-9 9-10-8-1-9-10zM19 2v6m-3-3h6',
 leaf:'M3 21 16 8M6 18C1 4 13 5 21 2Q20 22 6 18z',
 settings:'M12 9a3 3 0 1 0 .1 0 M10 2h4l1 3 3 1 3 0 2 4-3 2v2l2 2-2 4-4-1-2 3h-4l-2-3-4 1-2-4 2-3v-2L1 9l2-4 4 1z'
};
paths.home=paths.castle;paths.scroll=paths.mission;
const R={modules:{},route:'home',icon:(id,size=20)=>'<svg class="icon" aria-hidden="true" width="'+Number(size)+'" height="'+Number(size)+'" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[id]||paths.spark)+'"/></svg>',
 escape:v=>String(v??'').replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';'),
 day:(ms=Date.now())=>new Date(+ms+14400000).toISOString().slice(0,10),
 month:()=>R.day().slice(0,7),
 week:()=>{let d=new Date(R.day());d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);return d.toISOString().slice(0,10)},
 level:s=>Math.min(100,1+Math.floor(Math.sqrt(s.xp/15))),
 items:{wood:'木材',stone:'石材',iron:'鉄材',crystal:'魔導結晶',plan:'図面',ore:'強化結晶',book:'技能書',limit:'突破石',core:'古代核',badge:'職業の証',silver:'銀羽',horn:'古木の角',bell:'鐘片',potion:'AP回復薬',token:'交換証'},
 sound(){},audioUpdate(){}};
return R;
})();
