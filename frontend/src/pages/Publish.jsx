import SampleFile from '../components/SampleFile';
import {useEffect,useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import client from '../api/client';

export function CampusPosts({revision=0}) {
  const [posts,setPosts] = useState([]);
  useEffect(()=>{
    let active=true;
    client.get('/campus-events').then(({data})=>{if(active)setPosts(data);}).catch(()=>{});
    return ()=>{active=false;};
  },[revision]);
  if (!posts.length) return null;
  return <section className="container" style={{paddingBlock:24}}>
    <h2>Campus notices</h2>
    {posts.map(post=><article key={post.id} className="card" style={{padding:20,marginTop:12,overflowWrap:'anywhere'}}>
      <small>{post.scope} {post.date && ' · '+new Date(post.date).toLocaleDateString('en-IN',{dateStyle:'medium'})}</small>
      <h3>{post.title}</h3>
      <p style={{whiteSpace:'pre-wrap'}}>{post.message}</p>
      {(post.link || post.attachment) && <a className="btn btn-secondary btn-sm" href={post.link || post.attachment} download="invitation.pdf">Download invitation</a>}
    </article>)}
  </section>;
}

export default function Publish() {
  const {user} = useAuth();
  const [revision,setRevision] = useState(0);
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form=event.currentTarget;
    const {title,message,date,file}=Object.fromEntries(new FormData(form));
    setBusy(true);
    setStatus('');
    try {
      let attachment='';
      if (file.size) {
        if (file.size>1048576 || file.type!=='application/pdf' || await file.slice(0,5).text()!=='%PDF-') throw Error('Choose a PDF up to 1 MB.');
        attachment=await new Promise((resolve,reject)=>{
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=()=>reject(Error('Unable to read file.'));
          reader.readAsDataURL(file);
        });
      }
      await client.post('/campus-events',{title,message,date,attachment});
      setRevision(value=>value+1);
      setStatus('Published on Home.');
      form.reset();
    } catch(error) {setStatus(error.response?.data?.error || error.message);}
    finally {setBusy(false);}
  }
  return <main className="page-content"><div className="container" style={{maxWidth:820}}>
    <h1>Publish a campus notice</h1>
    <form className="card" onSubmit={submit} style={{padding:24,display:'grid',gap:16,marginTop:20}}>
      <p>Visible to {user.is_hod || user.role==='admin' ? 'the department' : user.advising_class+' · '+user.advising_batch}</p>
      <label>Event or notice title<input className="form-input" name="title" required maxLength={120}/></label>
      <label>Event date (optional)<input className="form-input" type="date" name="date"/></label>
      <label>Details<textarea className="form-input" rows={5} name="message" required maxLength={2000}/></label>
      <label>Invitation or circular (PDF up to 1 MB)<input className="form-input" type="file" accept="application/pdf" id="notice-file" name="file"/></label>
      <SampleFile kind="circular" target="#notice-file"/>
      <button disabled={busy} className="btn btn-primary">{busy?'Publishing…':'Publish notice'}</button>
      <p role="status">{status}</p>
    </form>
    <CampusPosts revision={revision}/>
  </div></main>;
}
