import {useEffect,useRef,useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Search,ArrowUpRight,X} from 'lucide-react';

export default function CommandPalette({items}){
  const ref=useRef(null);
  const navigate=useNavigate();
  const [query,queryChanged]=useState('');
  const [index,select]=useState(0);
  const results=items.filter(([path,label,,keywords])=> (label+' '+path+' '+(keywords||'')).toLowerCase().includes(query.trim().toLowerCase()));
  function open(){
    select(0);
    queryChanged('');
    ref.current.showModal();
    ref.current.querySelector('input').focus();
  }
  useEffect(()=>{
    function handle(e){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault();
        if(ref.current.open) ref.current.close();
        else if(!document.querySelector('dialog[open], [aria-modal=true]')) open();
      }
    }
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  },[]);
  function go(path){
    ref.current.close();
    navigate(path);
  }
  function keys(e){
    if(!results.length)return;
    if(e.key==='Enter')go(results[index][0]);
    if(['ArrowDown','ArrowUp'].includes(e.key)){
      e.preventDefault();
      const next=(index+(e.key==='ArrowDown'?1:-1)+results.length)%results.length;
      select(next);
      document.getElementById('cmd-'+next)?.scrollIntoView({block:'nearest'});
    }
  }
  return <>
    <button type="button" className="find" aria-label="Search workspace" onClick={open}><Search size={17}/><span>Search workspace</span><kbd>Ctrl K</kbd></button>
    <dialog ref={ref} aria-label="Search workspace" className="spotlight" onClick={e=>{if(e.target===ref.current) ref.current.close();}}>
      <div>
        <header><Search size={20}/><input value={query} onChange={e=>{queryChanged(e.target.value); select(0);}}
          aria-label="Search pages and actions" role="combobox" aria-expanded="true" aria-controls="commands"
          aria-activedescendant={results.length?'cmd-'+index:undefined} placeholder="Find a page or action…" onKeyDown={keys}/>
          <button className="i-icon" aria-label="Close search" onClick={()=>ref.current.close()}><X size={18}/></button>
        </header>
        <div id="commands" role="listbox" aria-label="Results">
          {results.map(([path,label,Icon],i)=><button key={path} role="option" id={'cmd-'+i} tabIndex={-1} aria-selected={i===index} onClick={()=>go(path)}><Icon size={18}/>{label}<ArrowUpRight size={15}/></button>)}
          {!results.length&&<p role="status">No matching pages. Try a different search.</p>}
        </div>
        <footer>↑ ↓ Navigate　 Enter to open　 Esc to close</footer>
      </div>
    </dialog>
  </>;
}
