import {ArrowUp} from 'lucide-react';
export default function Footer(){
  return <footer className="workspace-footer">
    <span>SIET · Computer Science &amp; Engineering</span>
    <details><summary>Contact</summary>
      <div>
        <a href="mailto:cse@siet.ac.in">cse@siet.ac.in</a>
        <a href="tel:+917504169999">+91 75041 69999</a>
        <a href="tel:+919444620505">+91 94446 20505</a>
        <a href="https://www.siet.ac.in">College website</a>
        <a href="https://www.linkedin.com/school/sri-shakthi-institute-of-engineering-&-technology/posts/">LinkedIn</a>
        <a href="https://www.instagram.com/cse_inceptron/">Instagram</a>
        <span>Coimbatore, Tamil Nadu 641 062</span>
      </div>
    </details>
    <button type="button" className="i-icon" aria-label="Back to top" onClick={()=>window.scrollTo(0,0)}><ArrowUp size={17}/></button>
  </footer>;
}
