import Scenes from '../ui/Scenes';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Identity, ThemeButton } from '../ui/Identity';
import { Eye, EyeOff, LockKeyhole, UserRound, ArrowRight, GraduationCap, Presentation, Landmark } from 'lucide-react';

export default function Login() {
  const {login,enterDemo}=useAuth();
  const navigate=useNavigate();
  const [visible,show]=useState(false);
  const [error,fail]=useState('');
  const [help,toggle]=useState(false);
  const [busy,load]=useState(false);
  async function submit(e) {
    e.preventDefault();
    if(busy) return;
    const form=new FormData(e.currentTarget);
    const id=form.get('username').trim();
    if(!id) return fail('Enter your email or register number.');
    fail('');
    load(true);
    try {
      const account=await login(id, form.get('password'));
      navigate(account.must_change_password?'/change-password':'/',{replace:true});
    } catch (err) {
      fail(err.response?.data?.error || 'Could not sign in. Check your credentials and try again.');
    } finally { load(false); }
  }
  return <main className="entry">
    <Scenes/>
    <section className="sign-in">
      <header><Identity/><ThemeButton/></header>
      <div className="entry-fields">
        <div className="kicker">Computer Science &amp; Engineering</div>
        <h1>Welcome back<span>.</span></h1>
        <p>Sign in to your Inceptron account.</p>
        <form onSubmit={submit}>
          <label htmlFor="login-email">Email or register number</label>
          <div className="entry-field"><UserRound size={18}/>
            <input required id="login-email" name="username" autoComplete="username" placeholder="you@siet.ac.in or register number"/>
          </div>
          <div className="between">
            <label htmlFor="login-password">Password</label>
            <button type="button" aria-expanded={help} onClick={()=>toggle(!help)}>Forgot password?</button>
          </div>
          <div className="entry-field">
            <LockKeyhole size={18}/>
            <input id="login-password" required name="password" type={visible?'text':'password'} autoComplete="current-password" placeholder="Enter your password"/>
            <button type="button" className="i-icon" aria-label={visible?'Hide password':'Show password'} onClick={()=>show(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button>
          </div>
          {help && <p role="status">Contact the CSE administrator to reset your password.</p>}
          {error && <p role="alert">{error}</p>}
          <button id="login-submit" className="btn btn-primary" disabled={busy}>{busy?'Signing in…':'Sign in'}<ArrowRight size={19}/></button>
        </form>
        <h2>Explore the demo</h2>
        <nav aria-label="Demo roles">
          {[[GraduationCap,'Student'],[Presentation,'Advisor'],[Landmark,'HOD']].map(([Icon,role])=>
            <button key={role} disabled={busy} type="button" aria-label={role+' demo'} onClick={()=>{enterDemo(role.toLowerCase());navigate('/',{replace:true});}}>
              <Icon size={21} strokeWidth={1.7}/>{role}
            </button>)}
        </nav>
        <small>Fictional accounts · No password required</small>
      </div>
      <footer>SIET <span>/</span> Department of Computer Science &amp; Engineering</footer>
    </section>
  </main>;
}
