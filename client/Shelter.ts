import Phaser from 'phaser';
import {gridToScreen,screenToGrid,isoSortKey} from '../shared/iso.ts';
import {snapToPlacement,GAMEPLAY_TILE} from '../shared/grid.ts';
import {outsideBuildArea,shelterWidth,shelterHeight,yard,covers,span,placementError,constructionError,type Building,type ShelterState,type Cell} from '../shared/shelter.ts';

const projection={originX:400,originY:100,cellW:54,cellH:27,worldW:800,worldH:640};
export function point(x:number,y:number){return gridToScreen(projection,x,y)}
export function cellAt(x:number,y:number){
  const p=screenToGrid(projection,x,y);
  const snap=(n:number)=>snapToPlacement(n*GAMEPLAY_TILE,4,GAMEPLAY_TILE)/GAMEPLAY_TILE;
  return {x:snap(p.x),y:snap(p.y)};
}
type Model={selectedBuilding?:Building|null;state:ShelterState & {zombies:Cell[]};buildType:string|null;preview:(Building & {source?:Building})|null;zoom:number;panX:number;panY:number};
export class Shelter extends Phaser.Scene{
  private layer!:Phaser.GameObjects.Container;
  private grid!:Phaser.GameObjects.Graphics;
  private outline!:Phaser.GameObjects.Graphics;
  private outlined?:Building|null;
  private gridKey='';
  private buildings=new Map<string,Phaser.GameObjects.Image>();
  private labels=new Map<string,Phaser.GameObjects.Text>();
  constructor(private model:()=>Model,private art:Record<string,string>){super('shelter')}
  preload(){
    for(const [key,path] of Object.entries(this.art))this.load.image(key,'assets/atlas-sprites/'+path+'.png');
    this.load.image('ground','assets/atlas-sprites/nature/shelter-ground.png');
    this.load.image('undead','assets/shelter/undead.png');
  }
  create(){
    this.layer=this.add.container();
    this.layer.add(this.add.image(point(0,shelterHeight).x,point(0,0).y-projection.cellH/2,'ground').setOrigin(0).setScale(.5).setDepth(-1));
    const fence=this.add.graphics().setDepth(-.8);
    fence.lineStyle(1.6,0xd3b279,.86);
    this.perimeter(fence,yard.x,yard.y,yard.width,yard.height);
    this.layer.add(fence);
    this.outline=this.add.graphics().setDepth(1999);
    this.layer.add(this.outline);
    this.grid=this.add.graphics().setDepth(-.5);
    this.layer.add(this.grid);
  }
  private perimeter(g:Phaser.GameObjects.Graphics,x:number,y:number,w:number,h:number){
    const left=x-.5,top=y-.5;
    const corners=[point(left,top),point(left+w,top),point(left+w,top+h),point(left,top+h)];
    g.beginPath();
    g.moveTo(corners[0].x,corners[0].y);
    for(const p of corners.slice(1))g.lineTo(p.x,p.y);
    g.closePath();g.strokePath();
  }
  private updateSelection(building?:Building|null){
    if(this.outlined===building)return;
    this.outlined=building;
    this.outline.clear();
    if(!building)return;
    const n=span(building.t);
    for(const [width,color] of [[3,0x342819],[1.5,0xffde87]]){
      this.outline.lineStyle(width,color,1);
      this.perimeter(this.outline,building.x,building.y,n,n);
    }
  }
  private updateGrid(state:ShelterState,type:string|null,preview:(Building & {source?:Building})|null){
    this.grid.setVisible(!!type);
    if(!type)return;
    const key=[type,preview?.source?.x,preview?.source?.y,preview?.x,preview?.y,...state.buildings.map(b=>b.t+':'+b.x+','+b.y)].join('|');
    if(key===this.gridKey)return;
    this.gridKey=key;
    this.grid.clear();
    for(let y=0;y<shelterHeight;y++)for(let x=0;x<shelterWidth;x++){
      const selected=preview && covers(preview,x,y);
      const occupied=state.buildings.some(b=>b!==preview?.source&&covers(b,x,y));
      const outside=outsideBuildArea(type,x,y);
      const color=occupied?0xe65346:outside?0x968d78:0x68dc75;
      const p=point(x,y),w=projection.cellW/2,h=projection.cellH/2;
      this.grid.fillStyle(color,selected ? .62 : outside && !occupied ? .12 : .23);
      this.grid.lineStyle(selected?1.8:.55,selected?0xffe3ac:color,selected?1:.68);
      this.grid.beginPath();
      this.grid.moveTo(p.x,p.y-h);this.grid.lineTo(p.x+w,p.y);
      this.grid.lineTo(p.x,p.y+h);this.grid.lineTo(p.x-w,p.y);
      this.grid.closePath();this.grid.fillPath();this.grid.strokePath();
    }
  }
  pick(x:number,y:number){
    const depth=(b:Building)=>isoSortKey(b.x+span(b.t)-1,b.y+span(b.t)-1);
    const ordered=[...this.model().state.buildings].sort((a,b)=>depth(b)-depth(a));
    for(const b of ordered){
      const timer=this.labels.get('b'+b.x+','+b.y);
      if(timer && (b.buildEnd??0)>Date.now() && Math.abs(x-timer.x)<=timer.width/2 && y>=timer.y && y<=timer.y+timer.height)return b;
    }
    for(const b of ordered){
      const image=this.buildings.get('b'+b.x+','+b.y);if(!image)continue;
      const u=(x-image.x)/image.scaleX+image.width/2,v=(y-image.y)/image.scaleY+image.height;
      if(u>=0&&u<image.width&&v>=0&&v<image.height&&(this.textures.getPixelAlpha(Math.floor(image.flipX?image.width-1-u:u),Math.floor(v),image.texture.key)??0)>35)return b;
    }
    const cell=cellAt(x,y);
    return ordered.find(b=>covers(b,cell.x,cell.y))??cell;
  }
  update(){
    const {state,preview,zoom,panX,panY,buildType,selectedBuilding}=this.model(),now=Date.now(),live=new Set<string>();
    this.updateSelection(buildType?null:selectedBuilding);
    this.updateGrid(state,buildType,preview);
    const resolution=this.scale.width/800;
    this.layer.setPosition((400+panX-400*zoom)*resolution,(225+panY-225*zoom)*resolution).setScale(zoom*resolution);
    const sprite=(id:string,key:string,x:number,y:number,width:number,depth:number)=>{
      live.add(id);let image=this.buildings.get(id);
      if(!image){image=this.add.image(x,y,key).setOrigin(.5,1);this.layer.add(image);this.buildings.set(id,image)}
      if(image.texture.key!==key)image.setTexture(key);
      image.setPosition(x,y).setScale(width/image.width).setDepth(depth);
      return image;
    };
    const building=(b:Building,ghost:boolean)=>{
      const size=span(b.t),front=size-1;
      const id=ghost?'preview':'b'+b.x+','+b.y,p=point(b.x+front,b.y+front),depth=isoSortKey(b.x+front,b.y+front),site=(b.buildEnd??0)>now;
      const width=size>1?54*size:site?60:b.t==='tower'?54:79;
      const image=sprite(id,site?'site':b.t,p.x,p.y+10,width,depth).setFlipX(!!b.rot).setAlpha(ghost ? 0.55 : 1);
      if(ghost&&(preview?.source?placementError(state,b,preview.source):constructionError(state,b)))image.setTint(0xff6464);else image.clearTint();
      if(site){
        const phase=now/1000+b.x;
        sprite(id+'hammer2','hammer',p.x+5,p.y-17,8,depth+.1).setRotation(Math.sin(phase*7+2)*.8);
        sprite(id+'hammer','hammer',p.x-10,p.y-9,8,depth+.1).setRotation(Math.sin(phase*7)*.8);
        sprite(id+'saw','saw',p.x+12+Math.sin(phase*8)*3,p.y-3,19,depth+.2).setRotation(-.34);
        let timer=this.labels.get(id);if(!timer){timer=this.add.text(0,0,'',{fontSize:'12px',backgroundColor:'#231e17',color:'#ffe0a1'}).setOrigin(.5,0);this.layer.add(timer);this.labels.set(id,timer)}
        const sec=Math.ceil((b.buildEnd!-now)/1000);
        timer.setText(Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')).setPosition(p.x,p.y+5).setDepth(2000);
        live.add(id+'clock');
      }
    };
    for(const b of state.buildings)if(b!==preview?.source)building(b,false);
    if(preview)building(preview,true);
    state.zombies.forEach((z,i)=>{const p=point(z.x,z.y);sprite('z'+i,'undead',p.x,p.y,19,isoSortKey(z.x,z.y)+.5)});
    for(const [id,img] of this.buildings)if(!live.has(id)){img.destroy();this.buildings.delete(id)}
    for(const [id,timer] of this.labels)if(!live.has(id+'clock')){timer.destroy();this.labels.delete(id)}
    this.layer.sort('depth');
  }
}
