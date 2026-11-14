export interface Cell {x:number;y:number}
export const actions={research:'Исследовать',scout:'Разведывать',build:'Построить'} as const;
export type Action=keyof typeof actions;
export function region({x,y}:Cell){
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
