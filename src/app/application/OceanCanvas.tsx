// @ts-nocheck
// Ocean background, carried over from the prototype's canvas script.
"use client";

import { useEffect, useRef } from "react";

export default function OceanCanvas({ posRef, last }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    const LAST = last;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pos = posRef.current, H = innerHeight, raf = 0, lastVel = 0;
const FLOOR=10935;
const depthAt=p=>FLOOR*Math.pow(Math.max(0,Math.min(LAST,p))/LAST,2);
const ZONES=[[0,"Sunlight zone","Enough light for photosynthesis. Ocean phytoplankton make roughly half of Earth's oxygen."],[200,"Twilight zone","Sunlight fades to a dim blue. Each night many animals here rise to feed near the surface."],[1000,"Midnight zone","No sunlight reaches this deep. Almost all light here is bioluminescence, most of it blue."],[4000,"Abyssal zone","Near-freezing, pitch-black water above plains that cover about half of Earth's surface."],[6000,"Hadal zone","Found only in ocean trenches, and named after Hades, the Greek underworld."],[FLOOR,"Challenger Deep","The deepest known point in the ocean. Everest would fit beneath the surface with 2 km to spare."]];
const lerpTable=(tb,x)=>{if(x<=tb[0][0])return tb[0][1];for(let i=1;i<tb.length;i++)if(x<=tb[i][0]){const[a,b]=[tb[i-1],tb[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return tb[tb.length-1][1]};
const levelAt=d=>lerpTable([[0,0],[200,1],[1000,2],[4000,3],[6000,4],[FLOOR,5]],d);
const tempAt=d=>lerpTable([[0,28.5],[60,28],[120,25.5],[200,17],[300,11.5],[500,7.5],[1000,4.4],[2000,2.4],[4000,1.5],[6000,1.6],[8000,2],[FLOOR,2.5]],d);
/* ---------- ocean canvas (a 2D take on hackflow's shader) ---------- */
const cx=cv.getContext("2d");let W=0,dpr=1;
const TOP=["#2c8fb5","#0e5d86","#072b48","#04182e","#030f1f","#020a15"],BOT=["#0a4467","#06304f","#03152a","#020b18","#01070f","#01040a"];
const hex=h=>[1,3,5].map(k=>parseInt(h.slice(k,k+2),16));
const mix=(arr,l)=>{const i=Math.min(arr.length-2,Math.floor(l)),t=l-i,a=hex(arr[i]),b=hex(arr[i+1]);return`rgb(${a.map((v,k)=>Math.round(v+(b[k]-v)*t)).join(",")})`};
const P=Array.from({length:150},()=>({x:Math.random(),y:Math.random(),z:.25+Math.random()*1.2,r:.5+Math.random()*1.3,g:Math.random()<.22,ph:Math.random()*6.28}));
const B=[];
function bubbles(dir){if(reduce)return;for(let k=0;k<26;k++)B.push({x:W*(.45+Math.random()*.3),y:H*(.75+Math.random()*.2),r:1.5+Math.random()*4,vy:-(1.2+Math.random()*2.4)*(dir>0?1:.6),ph:Math.random()*6,life:1})}
const glow=document.createElement("canvas");glow.width=glow.height=64;{const g=glow.getContext("2d"),rg=g.createRadialGradient(32,32,0,32,32,32);rg.addColorStop(0,"rgba(170,245,255,1)");rg.addColorStop(.25,"rgba(126,230,242,.55)");rg.addColorStop(1,"rgba(126,230,242,0)");g.fillStyle=rg;g.fillRect(0,0,64,64)}
const ridge=Array.from({length:40},(_,i)=>Math.sin(i*.7)*.5+Math.sin(i*1.9+1)*.3+Math.random()*.25);
let heroC=null;{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext("2d");g.drawImage(im,0,0);g.globalCompositeOperation="destination-in";const m=g.createLinearGradient(0,0,0,c.height);m.addColorStop(0,"#000");m.addColorStop(.72,"#000");m.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=m;g.fillRect(0,0,c.width,c.height);heroC=c};im.src="/assets/hero.jpg"}
let canyonC=null;{const im=new Image();im.onload=()=>{const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;const g=c.getContext("2d");g.drawImage(im,0,0);g.globalCompositeOperation="destination-in";const m=g.createLinearGradient(0,0,0,c.height);m.addColorStop(0,"rgba(0,0,0,0)");m.addColorStop(.3,"#000");m.addColorStop(.7,"#000");m.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=m;g.fillRect(0,0,c.width,c.height);canyonC=c};im.src="/assets/canyon.jpg"}
function rnd(n){const t=Math.sin(n*91.217+82.95)*43758.5453;return t-Math.floor(t)}
function fish(x,y,s,dir,col,ph){cx.save();cx.translate(x,y);cx.scale(s*dir,s);cx.fillStyle=col;cx.beginPath();cx.moveTo(-17,0);cx.quadraticCurveTo(-4,-10,14,-1);cx.quadraticCurveTo(-2,10,-17,0);cx.lineTo(-25,-8+Math.sin(ph)*2);cx.lineTo(-23,8-Math.sin(ph)*2);cx.closePath();cx.fill();cx.restore()}
function school(x0,y0,seed,n,sc,t,col,dir){for(let j=0;j<n;j++)fish(x0+(rnd(seed+j*3)-.5)*156*sc+Math.sin(t*.6+j)*5,y0+(rnd(seed+j*3+1)-.5)*83*sc,sc*(.38+rnd(seed+j*3+2)*.62),dir,col,t*2+j)}
function jelly(x,y,s,ph,al){cx.save();cx.translate(x,y);cx.scale(s,s);cx.globalAlpha=al;const g=cx.createRadialGradient(0,-6,1,0,-6,42);g.addColorStop(0,"rgba(211,167,252,.22)");g.addColorStop(1,"rgba(211,167,252,0)");cx.fillStyle=g;cx.fillRect(-45,-50,90,100);cx.lineWidth=1;cx.strokeStyle="#f1afe6";cx.fillStyle="rgba(213,167,235,.22)";cx.beginPath();cx.moveTo(-20,0);cx.bezierCurveTo(-20,-26,20,-26,20,0);cx.quadraticCurveTo(0,8,-20,0);cx.fill();cx.stroke();for(let k=-3;k<=3;k++){cx.beginPath();cx.moveTo(k*4,2);for(let j=1;j<13;j++)cx.lineTo(k*4+Math.sin(j*.37+ph+k*.5)*(j*.43),j*4.3);cx.strokeStyle=k%2?"rgba(175,245,224,.63)":"rgba(241,175,230,.63)";cx.stroke()}cx.restore()}
function ray(x,y,s,t,col){cx.save();cx.translate(x,y);cx.scale(s,s);cx.rotate(-.13);cx.fillStyle=col;cx.beginPath();cx.moveTo(-61,0);cx.bezierCurveTo(-40,-21,-23,-28,0,-17);cx.bezierCurveTo(23,-28,40,-21,61,Math.sin(t)*6);cx.quadraticCurveTo(23,17,4,13);cx.quadraticCurveTo(8,28,18,49);cx.quadraticCurveTo(4,29,-5,12);cx.quadraticCurveTo(-25,17,-61,0);cx.fill();cx.restore()}
function kelp(x,y,s,seed,t,col){cx.save();cx.translate(x,y);cx.scale(s,s);cx.strokeStyle=col;cx.fillStyle=col;for(let j=0;j<5;j++){const ht=75+rnd(seed+j)*180,base=(j-2)*15;cx.lineWidth=3;cx.beginPath();cx.moveTo(base,0);for(let k=1;k<=23;k++){const p=k/23;cx.lineTo(base+Math.sin(p*5+t*.4+j)*p*16,-ht*p)}cx.stroke();for(let k=2;k<12;k++){const p=k/12,sy=-ht*p,sx=base+Math.sin(p*5+t*.4+j)*p*16,d=k%2?1:-1;cx.beginPath();cx.moveTo(sx,sy);cx.quadraticCurveTo(sx+d*29,sy-8,sx+d*(23+10*p),sy-21);cx.quadraticCurveTo(sx+d*7,sy-13,sx,sy);cx.fill()}}cx.restore()}
function floorRock(x,y,s,seed,fill){cx.save();cx.translate(x,y);cx.scale(s,s);cx.fillStyle=fill;cx.beginPath();cx.moveTo(-100,40);for(let j=0;j<=9;j++){const f=j/9;cx.lineTo(-100+200*f,-10-48*Math.sin(f*Math.PI)*(.5+rnd(seed+j)*.7))}cx.lineTo(100,40);cx.closePath();cx.fill();cx.restore()}
const CR={};for(const k of["otter","turtle","seal","orca","jelly","otter-logo"]){const im=new Image();im.src=`/assets/creatures/${k}.png`;CR[k]=im}
// [image, step position (screen centre = whole number), x as share of width, size as share of the smaller side, bob, flip]
const PLACE=[["otter",.36,.8,.2,6,1],["turtle",2.55,.8,.22,10,1],["seal",5.5,.82,.26,12,1],["orca",8.35,.8,.3,14,1],["jelly",11.5,.82,.24,18,1],["otter-logo",LAST+.3,.82,.2,8,1]];
let panelR=0;
function drawCreatures(t){
  if(!panelR){const p=document.querySelector(".dive-screen");if(p)panelR=p.getBoundingClientRect().right}
  const free=W-panelR-24;if(free<150)return;
  const narrow=false;
  for(const[k,y,x,sz,bob]of PLACE){
    const im=CR[k];if(!im.complete||!im.naturalWidth)continue;
    const s=Math.min(Math.min(W,H)*sz,free*1.05),w=s*im.naturalWidth/Math.max(im.naturalWidth,im.naturalHeight),h=s*im.naturalHeight/Math.max(im.naturalWidth,im.naturalHeight);
    const cy=(y-pos)*H+Math.sin(t*.0009+y)*bob,cxp=panelR+free/2+Math.cos(t*.0006+y)*bob*.6;
    if(cy+h<-50||cy-h>H+50)continue;
    cx.save();cx.globalAlpha=narrow?.55:1;cx.translate(cxp,cy);cx.rotate(Math.sin(t*.0007+y)*.04);cx.drawImage(im,-w/2,-h/2,w,h);cx.restore();
  }
}
const JEL=[[2,.12,7.1,.8],[4,.18,8.9,1.1],[5,.9,9.8,1.5],[6,.15,10.6,.9],[8,.2,12.3,1.2],[9,.9,13.2,1.5],[10,.12,14.1,.9],[11,.88,14.9,1.2]];
function size(){dpr=Math.min(2,devicePixelRatio||1);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0);document.documentElement.style.setProperty("--h",H+"px")}
const resize=()=>{size();panelR=0};addEventListener("resize",resize);size();
let lastPos=posRef.current;
function frame(t){
  pos=posRef.current;
  if(!lastVel&&pos!==lastPos)bubbles(pos>lastPos?1:-1);
  lastVel=pos-lastPos;
  const vel=pos-lastPos;lastPos=pos;
  const d=depthAt(pos),lv=levelAt(d);
  // water
  const gr=cx.createLinearGradient(0,0,0,H);gr.addColorStop(0,mix(TOP,lv));gr.addColorStop(1,mix(BOT,lv));cx.fillStyle=gr;cx.fillRect(0,0,W,H);
  const wy=H*.42-pos*H; // waterline sits on the hero's horizon
  if(wy>-H*.6&&heroC){
    const iw=heroC.width,ih=heroC.height,sc=Math.max(W/iw,(H*.42+H*.5)/(ih*.87)),dw=iw*sc,dh=ih*sc;
    cx.drawImage(heroC,(W-dw)/2,wy-ih*.676*sc,dw,dh);
  }
  // canyon walls (from the prototype art), masked top and bottom
  const cTop=(3.4-pos)*H,cH=H*2.6;
  if(canyonC&&cTop<H&&cTop+cH>0){cx.save();cx.globalCompositeOperation="multiply";cx.globalAlpha=.75;cx.drawImage(canyonC,0,cTop,W,cH);cx.restore()}
  // light shafts
  const la=Math.max(0,1-lv/1.3)*Math.max(0,Math.min(1,1-wy/(H*.15)));
  if(la>0){cx.save();cx.globalCompositeOperation="lighter";const y0=Math.max(0,wy);for(let k=0;k<7;k++){const x0=W*(.05+k*.15)+Math.sin(t*.00025+k*1.7)*50,sp=W*.06+k%3*30;const lg=cx.createLinearGradient(0,y0,0,H);lg.addColorStop(0,`rgba(200,245,255,${.09*la})`);lg.addColorStop(1,"rgba(200,245,255,0)");cx.fillStyle=lg;cx.beginPath();cx.moveTo(x0-12,y0);cx.lineTo(x0+12,y0);cx.lineTo(x0+sp+80,H);cx.lineTo(x0-sp+60,H);cx.fill()}cx.restore()}
  const fy=(LAST-pos)*H+H*.82;
  if(fy<H+H*.4){const lamp=cx.createRadialGradient(W*.6,fy,0,W*.6,fy,Math.max(W,H)*.5);lamp.addColorStop(0,"rgba(255,214,200,.16)");lamp.addColorStop(1,"rgba(255,214,200,0)");cx.fillStyle=lamp;cx.fillRect(0,0,W,H)}
  const tt=t/1000,yw=y=>(y-pos)*H,vis=y=>y>-H*.6&&y<H*1.6;
  if(vis(yw(1.0)))school(W*.82+Math.sin(tt*.16)*50,yw(1.05),81,13,.95,tt,"rgba(34,79,100,.45)",1);
  if(vis(yw(1.9))){school(W*.2+Math.sin(tt*.22)*40,yw(1.95),79,17,1.05,tt,"rgba(22,78,108,.6)",-1);school(W*.86+Math.cos(tt*.18)*45,yw(1.7),13,10,.8,tt,"rgba(178,224,209,.45)",1)}
  if(vis(yw(3.9))){const ky=yw(3.97);kelp(W*.03,ky,1.9,31,tt,"rgba(30,110,120,.75)");kelp(W*.97,ky,2.1,80,tt,"rgba(24,86,112,.75)");kelp(W*.13,ky+10,1.2,55,tt,"rgba(36,124,128,.6)");kelp(W*.86,ky+10,1.3,91,tt,"rgba(30,104,118,.6)");floorRock(W*.03,ky+15,1.8,23,"rgba(29,80,106,.6)");floorRock(W*.95,ky+44,2.3,24,"rgba(25,75,99,.6)")}
  if(vis(yw(7.9))){const k2=yw(7.97);kelp(W*.05,k2,1.6,140,tt,"rgba(20,58,92,.7)");kelp(W*.95,k2,1.8,171,tt,"rgba(20,52,88,.7)");floorRock(W*.04,k2+20,1.6,61,"rgba(14,40,66,.8)");floorRock(W*.96,k2+30,2,62,"rgba(14,40,66,.8)")}
  if(vis(yw(4.7))){ray(W*.8+Math.sin(tt*.12)*65,yw(4.6),1.4,tt,"rgba(21,58,97,.65)");school(W*.14,yw(4.9),44,12,.75,tt,"rgba(24,73,111,.6)",-1)}
  for(const[n,x,y,sz]of JEL){const yy=yw(y)+Math.sin(tt*.28+n)*15;if(yy>-160&&yy<H+160)jelly(x*W+Math.sin(tt*.22+n)*28,yy,sz,tt*.6+n,.72)}
  const fb=yw(LAST+.8);if(fb<H*1.3){for(const[off,amp,col,ph]of[[0,22,"#0b1a2c",0],[26,16,"#07111f",2]]){cx.beginPath();cx.moveTo(0,H+H);for(let x=0;x<=W;x+=12)cx.lineTo(x,fb+off-Math.sin(x/W*3.1+ph)*amp-Math.sin(x/W*7.3+ph)*amp*.35);cx.lineTo(W,H+H);cx.closePath();cx.fillStyle=col;cx.fill()}}
  drawCreatures(t);
  // marine snow + bioluminescence
  const bio=Math.max(0,Math.min(1,(lv-1.2)/1.3)),span=H+40;
  for(const p of P){
    let y=((p.y*span-pos*H*p.z*.55)%span+span)%span-20;
    const x=p.x*W+Math.sin(t*.0004*p.z+p.ph)*8;
    if(y<wy+6)continue;
    const st=vel*H*p.z*.55;
    if(p.g&&bio>0){const pulse=.4+.6*Math.max(0,Math.sin(t*.0015+p.ph)),fl=Math.min(1,Math.abs(vel)*60);const a=bio*(.25+.5*pulse+fl*.6);const s=6+p.z*10+fl*10;cx.globalAlpha=Math.min(1,a);cx.drawImage(glow,x-s/2,y-s/2,s,s);cx.globalAlpha=1;continue}
    cx.strokeStyle=`rgba(225,242,248,${.12+.28*Math.min(1,p.z)})`;cx.lineWidth=p.r;cx.lineCap="round";cx.beginPath();cx.moveTo(x,y);cx.lineTo(x,y-st+.01);cx.stroke();
  }
  // bubbles
  for(let k=B.length-1;k>=0;k--){const b=B[k];b.y+=b.vy;b.x+=Math.sin(t*.006+b.ph)*.6;b.life-=.008;if(b.life<=0||b.y<-10){B.splice(k,1);continue}cx.strokeStyle=`rgba(230,250,255,${.5*b.life})`;cx.lineWidth=1;cx.beginPath();cx.arc(b.x,b.y,b.r,0,6.283);cx.stroke()}
  // vignette
  const vg=cx.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.max(W,H)*.75);vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,`rgba(0,4,10,${.25+lv*.09})`);cx.fillStyle=vg;cx.fillRect(0,0,W,H);
  const lg=cx.createLinearGradient(0,0,Math.min(W*.35,380),0);lg.addColorStop(0,"rgba(8,23,54,.5)");lg.addColorStop(1,"rgba(8,23,54,0)");cx.fillStyle=lg;cx.fillRect(0,0,Math.min(W*.35,380),H);
  raf=requestAnimationFrame(frame);
}


    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
    };
  }, [posRef, last]);

  return <canvas ref={ref} aria-hidden="true" className="dive-sea" />;
}
