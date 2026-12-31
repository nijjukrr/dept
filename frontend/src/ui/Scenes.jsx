import {useState,useEffect,useRef} from 'react';
import {useReducedMotion} from 'framer-motion';
import {Pause,Play,ArrowLeft,ArrowRight,Maximize2,MapPin,X} from 'lucide-react';
import {CampusTime,Identity} from './Identity';
import {draw} from './sculpture';

const scenes=[
  ['Sri Shakthi','Tech Park','Sri Shakthi Institute of Engineering and Technology'],
  ['Inside','Inceptron','Computer Science & Engineering'],
  ['Campus','network','Students, advisors and department heads']
];

function Sculpture({night,playing,pointer}){
  const surface=useRef(null);
  const state=useRef({t:0,x:0,y:0});
  useEffect(()=>{
    const node=surface.current;
    const ctx=node.getContext('2d');
    const v=state.current;
    let last=0, frame;
    function render(time){
      if(playing)frame=requestAnimationFrame(render);
      if(last&&time-last<24)return;
      v.t+=last?Math.min(64,time-last)/1000:0;
      last=time;
      v.x+=(pointer.current.x-v.x)*.14;
      v.y+=(pointer.current.y-v.y)*.14;
      draw(ctx,night,v.t,v.x,v.y);
    }
    // The first resize supplies the display size. Avoid forcing layout and
    // painting a throwaway 650px frame in the scene-switch click handler.
    const resize=new ResizeObserver(([entry])=>{
      const size=Math.min(1200,Math.round(entry.contentRect.width*Math.min(devicePixelRatio,2)));
      if(!size)return;
      if(node.width!==size)node.width=node.height=size;
      if(!playing)draw(ctx,night,v.t,v.x,v.y);
      else if(!frame)frame=requestAnimationFrame(render);
    });
    resize.observe(node);
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();};
  },[night,playing,pointer]);
  return <canvas ref={surface} width="650" height="650" aria-hidden="true"/>;
}

function Flight(){
  return <svg className="flight" width="100%" height="100%" viewBox="0 0 700 370" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path id="flightpath" d="M-10 247 C100 84 260 256 394 159 S699 90 745 56" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.3" strokeDasharray="4 6"/>
    <g className="plane">
      <path d="M-23 -14 27 0 -22 15 -11 1Z" fill="#ff682c"/>
      <path d="M-23 -14 27 0 -11 1Z" fill="#fff6e8"/>
      <path d="M-11 1 27 0 -9 6 -15 10Z" fill="#8a3516"/>
    </g>
  </svg>;
}

export default function Scenes({children}){
  const [scene,set]=useState(0);
  const reduced=useReducedMotion();
  const [paused,pause]=useState(()=>localStorage.getItem('scene-motion')==='off');
  const [visible,show]=useState(true);
  const [expanded,expand]=useState(false);
  const box=useRef(null);
  const viewer=useRef(null);
  const pointer=useRef({x:0,y:0});
  const play=!paused&&!reduced;
  const running=play&&visible&&!expanded;
  const entry=!children;
  const [title,second,caption]=scenes[scene];
  useEffect(()=>{
    let inFrame=false;
    const sync=()=>show(inFrame&&!document.hidden);
    const observer=new IntersectionObserver(([e])=>{inFrame=e.isIntersecting;sync();});
    observer.observe(box.current);
    document.addEventListener('visibilitychange',sync);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',sync);};
  },[]);
  useEffect(()=>{
    if(!running)return;
    const id=setTimeout(()=>set(old=>(old+1)%scenes.length),entry?5500:8200);
    return ()=>clearTimeout(id);
  },[running,entry,scene]);
  function step(dir){
    set((scene+dir+scenes.length)%scenes.length);
  }
  function move(e){
    if(!running||e.pointerType==='touch')return;
    const r=box.current.getBoundingClientRect();
    pointer.current={x:2*(e.clientX-r.left)/r.width-1,y:2*(e.clientY-r.top)/r.height-1};
  }
  function handleKeyDown(e){
    if(e.target!==e.currentTarget)return;
    if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();step(1);}
    if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();step(-1);}
    if(e.key==='Home'){e.preventDefault();set(0);}
    if(e.key==='End'){e.preventDefault();set(scenes.length-1);}
  }
  return <section ref={box} className={'scene '+(entry?'campus':'panorama')} data-scene={scene}
    data-playing={running} data-reduced-motion={reduced} tabIndex="0" role="region"
    aria-label={entry?'Inceptron campus gallery':'Workspace overview'}
    onKeyDown={handleKeyDown}
    onPointerMove={move} onPointerLeave={()=>{pointer.current={x:0,y:0};}}>
    <div className="stage" aria-hidden="true">
      <img src="/campus.webp" fetchPriority="high" alt=""/>
      {scene===0?<Flight/>:<div key={scene} className="scene-art">
        <div className="orbit-field"><i/><i/><i/></div>
        <Sculpture night={scene===2} playing={running} pointer={pointer}/>
      </div>}
      <div className="stage-cover"/>
    </div>
    {entry?<><Identity/>
      <div className="campus-caption">
        <div key={scene} className="scene-title"><small><span/>{caption}</small>
          <p><span>{title}</span><em>{second}</em></p>
        </div>
        <div className="location"><MapPin size={16}/>Coimbatore, India<i/><CampusTime/></div>
      </div></>:children}
    <div className="film-controls">
      <button type="button" aria-label="Previous scene" onClick={()=>step(-1)}><ArrowLeft size={16}/></button>
      <span aria-label={'Scene '+(scene+1)+' of 3'}>0{scene+1} <i key={scene}/> 03</span>
      <button type="button" aria-label="Next scene" onClick={()=>step(1)}><ArrowRight size={16}/></button>
      {!reduced&&<button type="button" aria-label={paused?'Play scenes':'Pause scenes'} onClick={()=>{pause(!paused);localStorage.setItem('scene-motion',paused?'on':'off');}}>
        {paused?<Play size={14}/>:<Pause size={14}/>}
      </button>}
      {entry&&<button type="button" aria-label="Expand campus photo" onClick={()=>{expand(true);viewer.current.showModal();}}><Maximize2 size={15}/></button>}
    </div>
    {entry&&<dialog className="photo-viewer" ref={viewer} onClose={()=>expand(false)} aria-label="Campus panorama">
      <button className="i-icon" aria-label="Close photo" onClick={()=>viewer.current.close()}><X/></button>
      <img loading="lazy" src="/campus.webp" alt="Sri Shakthi Tech Park"/>
    </dialog>}
  </section>;
}
