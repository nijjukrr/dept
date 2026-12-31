// Perspective projection in object coordinates. Faces are drawn back to front.
// The canvas is decorative and never contains academic records.
const tau=Math.PI*2;
const {cos,sin}=Math;
function fill(ctx,points,paint,outline){
  ctx.beginPath();
  for(const [x,y] of points) ctx.lineTo(x,y);
  ctx.closePath();
  ctx.fillStyle=paint;
  ctx.fill();
  if(outline){
    ctx.lineWidth=.004;
    ctx.strokeStyle=outline;
    ctx.stroke();
  }
}
function line(ctx,points,color,width=.004){
  ctx.beginPath();
  for(const [x,y] of points) ctx.lineTo(x,y);
  ctx.lineWidth=width;
  ctx.strokeStyle=color;
  ctx.stroke();
}
function dot(ctx,x,y,r,color){
  ctx.beginPath();
  ctx.arc(x,y,r,0,tau);
  ctx.fillStyle=color;
  ctx.fill();
}
function ramp(ctx,x,y,u,v,colors){
  const g=ctx.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}
function roundedSquare(r){
  const vertices=[];
  for(let i=0;i<4;i++){
    const a=i*tau/4;
    for(let j=0;j<=6;j++){
      const theta=a+j*tau/24;
      vertices.push([(r-.105)*(cos(a)-sin(a))+.105*cos(theta),(r-.105)*(sin(a)+cos(a))+.105*sin(theta)]);
    }
  }
  return vertices;
}
const face=roundedSquare(.86), inlay=roundedSquare(.795);
function stack(ctx,t,dx,dy){
  const pitch=.53+.12*sin(t*1.12)+dy*.35;
  const angle=.65+t*.55+dx*.72;
  const split=.30+.32*(.5+.5*sin(t*1.9));
  const base=.065*sin(t*2.2);
  const metal=['#23262b','#63666a','#121318','#121216','#535457','#171719','#2f3034'];
  const copper=['#be2a00','#ff7238','#f34405','#ffbe85','#f54909','#a72f0a','#ff7440'];
  const ivory=['#968778','#faf1d7','#fffdf1','#baa899','#f9eddf','#a6a09c','#e7ded6'];
  for(let i=-1;i<=1;i++){
    const yaw=angle+i*.21*sin(t*1.35);
    const project=([x,z],y)=>{
      const u=cos(yaw)*x-sin(yaw)*z;
      const v=sin(yaw)*x+cos(yaw)*z;
      const depth=v*cos(pitch)+y*sin(pitch);
      const scale=6/(6-depth);
      return [scale*u,scale*(sin(pitch)*v-y*cos(pitch)),depth];
    };
    const center=i*split+base;
    const rim=face.map(p=>project(p,center+.116));
    const bottom=face.map(p=>project(p,center-.116));
    const edge=ramp(ctx,-1.16,0,1.16,0,i===0?copper:i===1?ivory:metal);
    fill(ctx,bottom,edge);
    for(let j=0;j<rim.length;j++){
      const n=(j+1)%rim.length;
      const a=rim[j],b=rim[n];
      if(b[0]-a[0]>0)continue;
      const poly=[a,b,bottom[n],bottom[j]];
      fill(ctx,poly,edge,edge);
      const reflect=Math.atan2(b[2]-a[2],b[0]-a[0]);
      fill(ctx,poly,'rgba(28,13,10,'+(.19+.19*sin(reflect*2+.2))+')');
      line(ctx,[bottom[j],bottom[n]],'#fff9ed85',.006);
    }
    const surface=i===1?['#fffdf3','#f5eddf','#dfc9b2','#fff6e9']:i===0?['#fe4002','#ffa75c','#ff611b']:['#2a2b32','#484846','#0f1117'];
    fill(ctx,rim,ramp(ctx,-1,-1,1,.7,surface),'#fff7e4db');
    fill(ctx,inlay.map(p=>project(p,center+.117)), 'transparent', i===1?'#a2836855':'#ffffff80');
    if(i===1){
      for(const h of [-.29,0,.29]){
        const points=[[-.39,h-.1],[.39,h-.1],[.39,h+.075],[-.39,h+.075]].map(p=>project(p,center+.119));
        fill(ctx,points,h===0?'#f6571b':'#25231f','#ffffffcc');
      }
    }
  }
}

function globe(ctx,t,dx,dy){
  const angle=t*.62+dx;
  const tilt=.4+dy*.55;
  const project=(a,b,r=1)=>{
    const x=cos(a)*cos(b)*r,y=sin(b)*r,z=sin(a)*cos(b)*r;
    return [x*cos(tilt)-y*sin(tilt),y*cos(tilt)+x*sin(tilt),z];
  };
  const light=ctx.createRadialGradient(-.4,-.5,.1,0,0,1);
  light.addColorStop(0,'#364e6c');light.addColorStop(.78,'#0a1629');light.addColorStop(.96,'#143e52');light.addColorStop(1,'#4fbbc6');
  dot(ctx,0,0,1,light);
  // Batch the stars into a single paint instead of issuing 1,617 fills per frame.
  const stars=new Path2D();
  for(let j=-24;j<=24;j++){
    const points=[];
    const lat=j*.062;
    for(let i=0;i<=96;i++){
      const a=i*Math.PI/96;
      const offset=.065*sin(4*a+angle+lat*6)*cos(lat)+.024*sin(a*9-t+lat*5);
      const [x,y,z]=project(a,lat+offset);
      points.push([x,y]);
      if(i%3===0){
        const radius=.004+z*.004;
        stars.moveTo(x+radius,y);
        stars.arc(x,y,radius,0,tau);
      }
    }
    line(ctx,points,j%5===0?'#88f3eb94':'#81fff438',.003);
  }
  ctx.fillStyle='#faf2ceab';
  ctx.fill(stars);
  for(let i=0;i<32;i++){
    const [x,y,z]=project(angle+i*2.399,sin(64*i)*1.3);
    if(z<0)continue;
    const r=.013+.004*cos(i+t*4);
    dot(ctx,x,y,3*r,'#ff975835');
    dot(ctx,x,y,r,'#ffcb8e');
  }
}
function orbit(ctx,t,night,front){
  ctx.save();
  ctx.rotate(night?-.36:-.29);
  const r=night?1.47:1.58;
  const path=[];
  for(let i=0;i<=96;i++){
    const a=(front?0:Math.PI)+i*Math.PI/96;
    path.push([r*cos(a),.47*sin(a)]);
  }
  line(ctx,path,night?'#f8d3ac99':'#ffebdca8',.005);
  for(let i=0;i<3;i++){
    const a=t*1.2+tau*i/3;
    if((sin(a)>0)!==front) continue;
    const x=r*cos(a),y=.47*sin(a);
    dot(ctx,x,y,.06,'#fff4df33');
    dot(ctx,x,y,.029,i?'#fff7eb':'#ff6c26');
    dot(ctx,x-.008,y-.01,.011,'white');
  }
  ctx.restore();
}
export function draw(ctx,night,t,dx,dy){
  const size=ctx.canvas.width;
  ctx.clearRect(0,0,size,size);
  ctx.save();
  ctx.translate(size/2,size/2);
  ctx.scale(size/3.42,size/3.42);
  orbit(ctx,t,night,false);
  if(night)globe(ctx,t,dx,dy);
  else stack(ctx,t,dx,dy);
  orbit(ctx,t,night,true);
  ctx.restore();
}
