import {useEffect,useState} from 'react';
import client from '../api/client';

export function CampusPosts() {
  const [posts,setPosts] = useState([]);
  useEffect(()=>{
    let active=true;
    client.get('/campus-events').then(({data})=>{if(active)setPosts(data);}).catch(()=>{});
    return ()=>{active=false;};
  },[]);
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
