import {placementWouldOverlap} from './collision.ts';
export type Cell={x:number;y:number};
export type Building=Cell & {t:string;rot?:number;buildEnd?:number};
export type ShelterState={buildings:Building[];food:number;wood:number;metal:number};
export type BuildCommand=Building;
export const rules:Record<string,readonly [number,number,number,number]>={
  tower:[0,35,25,60],trap:[0,15,5,5],farm:[0,30,0,20],scrap:[0,25,15,45],
  house:[20,40,0,30],wall:[0,15,0,10],canteen:[0,45,15,40]
};
export const shelterWidth=36,shelterHeight=24;
export const yard={x:4,y:3,width:20,height:14};
function outsideYard(x:number,y:number,n:number){
  return x<yard.x||y<yard.y||x+n>yard.x+yard.width||y+n>yard.y+yard.height;
}
export function span(t:string){return t==='hq'?3:['house','farm','scrap'].includes(t)?2:1}
export function covers(b:Building,x:number,y:number){
  const n=span(b.t);
  return x>=b.x&&y>=b.y&&x<b.x+n&&y<b.y+n;
}
function overlaps(buildings:Building[],x:number,y:number,n:number){
  return placementWouldOverlap(x,y,{ox:0,oy:0,w:n,h:n},buildings.map(b=>({x:b.x,y:b.y,w:span(b.t),h:span(b.t)})));
}
// Older saves stored one anchor per building. Preserve each building and its timers.
export function fitExistingBuildings(buildings:Building[]){
  const placed:Building[]=[];
  for(const b of [...buildings].sort((a,b)=>span(b.t)-span(a.t))){
    const n=span(b.t);
    const fits=(x:number,y:number)=>x>=0&&y>=0&&x+n<=shelterWidth&&y+n<=shelterHeight&&!overlaps(placed,x,y,n);
    if(!fits(b.x,b.y)){
      let best=Infinity, target:Cell|undefined;
      for(let y=0;y<=shelterHeight-n;y++)for(let x=0;x<=shelterWidth-n;x++){
        const outside=outsideYard(x,y,n);
        const cost=(x-b.x)**2+(y-b.y)**2+(outside&&!['tower','wall','trap'].includes(b.t)?1000:0);
        if(cost<best&&fits(x,y)){best=cost;target={x,y}}
      }
      if(target)Object.assign(b,target);
    }
    placed.push(b);
  }
}
export function outsideBuildArea(t:string,x:number,y:number,n=1){
  return !['tower','wall','trap'].includes(t)&&outsideYard(x,y,n);
}
export function placementError(state:ShelterState,cmd:BuildCommand,source?:Building){
  const {x,y,t}=cmd;
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+span(t)>shelterWidth||y+span(t)>shelterHeight)return 'За пределами карты';
  if(source&&(source.t!==t||!state.buildings.includes(source)))return 'Здание не найдено';
  if(!(source&&t==='hq')&&!Object.hasOwn(rules,t))return 'Неизвестная постройка';
  if(overlaps(source?state.buildings.filter(b=>b!==source):state.buildings,x,y,span(t)))return 'Клетка занята';
  if(outsideBuildArea(t,x,y,span(t)))return 'Постройте внутри ограды';
  return '';
}
export function constructionError(state:ShelterState,cmd:BuildCommand){
  const error=placementError(state,cmd);
  if(error)return error;
  const [food,wood,metal]=rules[cmd.t];
  if(state.food<food||state.wood<wood||state.metal<metal)return 'Недостаточно ресурсов';
  return '';
}
