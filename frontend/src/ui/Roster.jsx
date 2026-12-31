import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ChevronLeft,ChevronRight,Search,ArrowUpRight} from 'lucide-react';
import DataGrid,{useOrder} from './DataGrid';
import StudentPhoto from '../components/StudentPhoto';

const pageSize=25;
export default function Roster({students,ranked=false,advisors=[]}){
  const [term,search]=useState('');
  const [group,pick]=useState('');
  const [page,go]=useState(0);
  const groups=[...new Set(students.map(s=>s.class).filter(Boolean))].sort();
  const q=term.trim().toLowerCase();
  const filtered=students.filter(s=>(!group||s.class===group)&&[s.name,s.reg_no,s.roll_no,s.batch,s.class,s.class_teacher].join(' ').toLowerCase().includes(q));
  const {rows,onOrder,...ordering}=useOrder(filtered);
  const pages=Math.ceil(rows.length/pageSize);
  const cursor=Math.max(0,Math.min(page,pages-1));
  const columns=[
    ...(ranked?[{label:'Rank',order:'rank',cell:s=>s.score>0?'#'+s.rank:'—'}]:[]),
    {label:'Student',order:'name',fixed:true,cell:s=>
      <Link to={'/profile/'+s.id} className="roster-person"><StudentPhoto student={s} className="student-card-avatar"/>
        <span>{s.name}<small>{s.roll_no||s.batch}</small></span></Link>},
    {label:'Section',order:'class',cell:s=>s.class||'—'},
    ...ranked?[{label:'Wins',order:'gold_wins',cell:s=>s.gold_wins||0}]:[
      {label:'Register',order:'reg_no',cell:s=>s.reg_no||'—'},
      {label:'Batch',order:'batch',cell:s=>s.batch||'—'},
      {label:'Advisor',order:'class_teacher',cell:s=>s.class_teacher||advisors.find(a=>a.advising_class===s.class&&!a.is_hod)?.name||'Unassigned'}
    ],
    {label:'Achievements',order:'achievement_count',cell:s=>s.achievement_count??0},
    {label:'Score',order:'score',cell:s=><strong>{s.score??0}</strong>},
    {label:'Profile',fixed:true,cell:s=><Link aria-label={'Open '+s.name} className="i-icon" to={'/profile/'+s.id}><ArrowUpRight size={18}/></Link>}
  ];
  return <div className="roster card">
    {!ranked&&groups.length>0&&<div className="roster-groups">
      {groups.map(cls=>{
        const count=students.filter(s=>s.class===cls).length;
        return <button key={cls} aria-pressed={group===cls} onClick={()=>{pick(group===cls?'':cls);go(0);}}>
          <span>{cls}</span><b>{count}</b>
          <meter aria-label={cls+' students'} value={count} max={students.length}/>
        </button>;
      })}
    </div>}
    <div className="roster-tools">
      <label><Search size={17}/><input type="search" placeholder="Find a student or section" aria-label="Search this table" value={term}
          onChange={e=>{search(e.target.value);go(0);}}/></label>
      <span role="status">{rows.length} of {students.length} students</span>
    </div>
    <DataGrid {...ordering} id={ranked?'rankings':'students'} title={ranked?'Achievement rankings':'Students'}
      rows={rows.slice(cursor*pageSize,(cursor+1)*pageSize)} rowKey={s=>s.id} columns={columns}
      onOrder={(key,desc)=>{go(0);onOrder(key,desc);}}/>
    {pages>1&&<div className="roster-pages">
      <button className="i-icon" aria-label="Previous page" disabled={!cursor} onClick={()=>go(cursor-1)}><ChevronLeft/></button>
      {cursor+1} / {pages}
      <button className="i-icon" aria-label="Next page" disabled={cursor+1>=pages} onClick={()=>go(cursor+1)}><ChevronRight/></button>
    </div>}
  </div>;
}
