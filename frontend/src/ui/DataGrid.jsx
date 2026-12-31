import {useState} from 'react';
import {Columns3,ArrowUpDown,ArrowUp,ArrowDown} from 'lucide-react';

// Ordering and paging stay with the owner so a server-paginated table never
// silently sorts just its visible page. Column preferences contain no row data.
export default function DataGrid({id,title,rows,columns,sort,descending,onOrder,rowKey,empty='No matching records.'}){
  const key='columns:'+id;
  const [hidden,change]=useState(()=>{
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      return Array.isArray(saved)?saved:[];
    } catch {return [];}
  });
  const optional=columns.filter(c=>!c.fixed);
  const visible=columns.filter(c=>c.fixed||!hidden.includes(c.label));
  function toggle(label){
    const next=hidden.includes(label)?hidden.filter(x=>x!==label):[...hidden,label];
    change(next);
    localStorage.setItem(key,JSON.stringify(next));
  }
  return <div className="data-grid">
    <details className="column-menu">
      <summary><Columns3 size={15}/>Columns</summary>
      <div>{optional.map(({label})=><label key={label}>
        <input type="checkbox" checked={!hidden.includes(label)} onChange={()=>toggle(label)}/>{label}
      </label>)}</div>
    </details>
    <div role="region" tabIndex={0} aria-label={title} className="att-wide">
      <table aria-label={title}>
        <thead><tr>{visible.map(({label,order})=>{
          const active=order&&order===sort;
          const Icon=active?(descending?ArrowDown:ArrowUp):ArrowUpDown;
          return <th key={label} scope="col" aria-sort={active?(descending?'descending':'ascending'):undefined}>
            {order?<button onClick={()=>onOrder(order,Boolean(active&&!descending))}>{label}<Icon size={13}/></button>:label}
          </th>;
        })}</tr></thead>
        <tbody>{rows.map((r,i)=><tr key={rowKey(r)}>
          {visible.map(({label,cell})=><td key={label}>{cell(r,i)}</td>)}
        </tr>)}</tbody>
      </table>
      {!rows.length&&<p className="no-items">{empty}</p>}
    </div>
  </div>;
}

export function useOrder(rows){
  const [[sort,descending],order]=useState(['',false]);
  const sorted=sort?[...rows].sort((a,b)=>String(a[sort]??'').localeCompare(String(b[sort]??''),'en',{numeric:true,sensitivity:'base'})*(descending?-1:1)):rows;
  return {sort,descending,rows:sorted,onOrder:(id,desc)=>order([id,desc])};
}
