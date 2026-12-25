// Regression test for the actual piste-mask painter. The canvas double samples
// the round strokes at fixed world coordinates and applies the same RGB max blend.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../view.js'), 'utf8');
const painter = source.slice(source.indexOf('const px = v =>'), source.indexOf('let bocaM;'));
const points = [[0,0],[5,0],[0,5],[0,1.3],[0,1.45],[0,1.6],[-5,0],[-5,1.8],[5,1.8],[-5,1.1],[5,1.1]];
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
function context(sample=false) {
  let colors=points.map(()=>[0,0,0]),path=[];
  const rgb=s=>(s.match(/\d+/g)||[0,0,0]).map(Number);
  return {
    canvas:{width:64,height:64},colors:()=>colors,
    beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},
    fillRect(){if(sample)colors=points.map(()=>[0,0,0])},
    stroke(){if(!sample)return;let col=rgb(this.strokeStyle);
      for(let j=0;j<points.length;j++){
        const [x,y]=points[j].map(v=>v+32);
        for(let i=1;i<path.length;i++){
          const [a,b]=path[i-1],[c,d]=path[i],dx=c-a,dy=d-b;
          const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1);
          if(Math.hypot(x-a-dx*t,y-b-dy*t)<=this.lineWidth/2)
            colors[j]=colors[j].map((v,k)=>this.globalCompositeOperation==='lighten'?Math.max(v,col[k]):col[k]);
        }
      }
    },
    save(){},restore(){},translate(){},rotate(){}
  };
}
const piste=(pts,depth,wide=false)=>({pts,sec:[depth],q:80,wide});
const snowy=piste([[-8,0],[0,0],[8,0]],55);
const dry=piste([[0,-8],[0,0],[0,8]],0,true);
function paint(pistes){
  const mctx=context(true), dctx=context(), localCtx=context();
  const env={mctx,dctx,localCtx,TS:64,HALF:32,Z0:-32,clamp,V:{},dist:(...a)=>Math.hypot(a[0]-a[2],a[1]-a[3]),
    S:{widthAt:(p,i)=>{const a=p.widths;if(!a)return p.wide?1.35:1;const k=clamp(i,0,a.length-1),j=Math.floor(k);return a[j]+((a[j+1]??a[j])-a[j])*(k-j);},G:{blds:[],lifts:[]},VIA:{abierta:()=>[]},ROAD:[],lots:()=>[]},
    enteras:()=>pistes,maskT:{},dirT:{},localT:{}};
  vm.runInNewContext(painter+'\nV.paint(true);',env);
  return mctx.colors().map(([r,,b])=>r?b/r:0);
}
const cross=paint([snowy,dry]);
assert.deepEqual(cross,paint([dry,snowy]),'crossing is independent of build order');
assert.equal(cross[0],1,'the dry run cannot overwrite the snowy crossing');
assert.equal(cross[1],1,'snowy run stays fully covered');
assert.equal(cross[2],0,'dry run remains genuinely dry away from crossing');
assert.ok(cross[3]<1&&cross[3]>cross[4]&&cross[4]>cross[5]&&cross[5]>0,'smooth snow transition across the junction edge');
const join=paint([snowy,piste([[0,0],[0,8]],0)]);
assert.equal(join[0],1,'dry run joining a snowy run does not cut a bare circle into it');
const bothDry=paint([piste([[-8,0],[8,0]],0),dry]);
assert.equal(bothDry[0],0,'no artificial snow is created at a dry crossing');
assert.match(source,/pisteSnow=clamp\(m\.b\/max\(m\.r,\.001\),0\.,1\.\)/);
console.log('PASS snow crossing, joining runs, build order, graded edge, dry intersection');

const mix=paint([{pts:[[-8,0],[-6,0],[-4,0],[-2,0],[0,0],[2,0],[4,0],[6,0],[8,0]],widths:[.65,.65,.65,.8,1,1.4,1.8,1.8,1.8],sec:[55],q:80}]);
assert.equal(mix[7],0,'narrow edge stays outside piste');assert.equal(mix[8],1,'wide edge is snowy');assert.equal(mix[9],0,'narrow section ends before wide edge');assert.equal(mix[10],1);
console.log('PASS variable piste snow mask');
