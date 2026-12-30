import {useState} from 'react';
import {samplePDFs} from '../api/samplePDFs';

export default function SampleFile({kind,target}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  if (!sessionStorage.getItem('SIET_demo_role')) return null;
  async function attach(event) {
    const input=document.querySelector(target);
    setBusy(true);
    setError('');
    try {
      let file;
      if (kind==='roster') {
        file=new File(['name,regno,email,class,batch,dateOfBirth,password\nSam Example,DEMO026,sam@example.invalid,CSE-A,2025-2029,2007-01-01,sample-only'], 'sample-roster.csv',{type:'text/csv'});
      } else {
        const bytes=Uint8Array.from(atob(samplePDFs[kind]),c=>c.charCodeAt(0));
        file=new File([bytes],'sample-'+kind+'.pdf',{type:'application/pdf'});
      }
      const transfer=new DataTransfer();
      transfer.items.add(file);
      input.files=transfer.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    } catch {setError('Could not attach sample. Try again.');}
    finally {setBusy(false);}
  }
  return <div className="sample-file">
    <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={attach}>Use sample {kind}</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}
