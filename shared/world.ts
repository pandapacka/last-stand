export interface Cell {x:number;y:number}
export const actions={research:'Исследовать',scout:'Разведывать',build:'Построить'} as const;
export type Action=keyof typeof actions;
function channel(x:number,y:number,center:(row:number)=>number){
  const start=center(y-1),end=center(y);
  if(x<Math.min(start,end)||x>Math.max(start,end))return;
  if(start===end)return 'ns';
  const east=end>start;
  if(x===start)return east?'ne':'nw';
  if(x===end)return east?'sw':'se';
  return 'ew';
}
const riverCenter=(row:number)=>-9+Math.round(4*Math.sin(row*.18));
const ravineCenter=(row:number)=>12+Math.round(3*Math.sin(row*.25+.7));
export function region({x,y}:Cell){
  const river=channel(x,y,riverCenter);
  if(river)return {tile:'river-'+river,name:'Река',risk:.16,material:4};
  const ravine=y>=7&&y<=21&&channel(x,y,ravineCenter);
  if(ravine)return {tile:'ravine-'+ravine,name:'Овраг',risk:.21,material:7};
  const ridge=Math.hypot((x-8+(y+11)*.5)/9,(y+11)/5);
  if(ridge<.62)return {tile:'mountain',name:'Горы',risk:.28,material:12};
  if(ridge<1.2||Math.hypot((x+16)/5,(y-3)/8)<1)return {tile:'hill',name:'Холмы',risk:.16,material:7};
  if(Math.abs(x-y+3)<1.3||(x===-8&&y>0&&y<14))return {tile:'road',name:'Дорога',risk:.10,material:4};
  if(x>4&&y>-5&&y<7)return {tile:'urban',name:'Руины',risk:.24,material:10};
  if(x< -5&&y>2&&y<12)return {tile:'field',name:'Поля',risk:.08,material:3};
  const cover=Math.sin(x*.19+y*.11)+.8*Math.cos(y*.24-x*.09);
  const [tile,name]=cover<-.85?['earth','Открытая почва']:cover<-.17?['meadow','Луг']:cover<.48?['deciduous','Лиственный лес']:cover<1?['mixed','Смешанный лес']:['conifer','Хвойный лес'];
  return {tile,name,risk:.14,material:6};
}
export function duration(cell:Cell,action:Action,origin:Cell={x:-1,y:1}){
  const travel=Math.ceil(Math.hypot(cell.x-origin.x,cell.y-origin.y));
  return travel+({scout:2,research:5,build:10}[action]);
}
export function cellKey(c:Cell){return c.x+','+c.y}
