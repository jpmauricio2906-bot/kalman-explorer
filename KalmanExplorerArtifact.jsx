import { useState, useMemo, useEffect } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceDot } from "recharts";

function lcg(seed) { let s=seed>>>0; return()=>{ s=(Math.imul(1664525,s)+1013904223)>>>0; return s/2**32; }; }
function gauss(r) { let u=0,v=0; while(!u)u=r(); while(!v)v=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }
function makeSignal(type,n,Q,R,seed){
  const r=lcg(seed);const truth=[],meas=[];let x=0;
  for(let k=0;k<n;k++){
    const w=gauss(r)*Math.sqrt(Q);
    if(type==="walk")x+=w;
    else if(type==="sine")x=10*Math.sin(k*0.35)+gauss(r)*0.3;
    else if(type==="step"){if(k===Math.floor(n/3))x=8;if(k===Math.floor(2*n/3))x=2;x+=w*0.15;}
    else x=5+gauss(r)*0.15;
    truth.push(x);meas.push(x+gauss(r)*Math.sqrt(R));
  }
  return{truth,meas};
}
function kalmanFilter(meas,Q,R,x0,P0){
  const steps=[];let xh=x0,P=P0;
  for(let k=0;k<meas.length;k++){
    const prevX=xh,prevP=P,z=meas[k];
    const xPrior=xh,Pprior=P+Q,K=Pprior/(Pprior+R),innov=z-xh;
    const xPost=xPrior+K*innov,Ppost=(1-K)*Pprior;
    steps.push({k:k+1,prevX,prevP,z,xPrior,Pprior,K,innov,xPost,Ppost});
    xh=xPost;P=Ppost;
  }
  return steps;
}
function rtsSmooth(steps){
  const n=steps.length;const xs=Array(n),Ps=Array(n);
  xs[n-1]=steps[n-1].xPost;Ps[n-1]=steps[n-1].Ppost;
  for(let k=n-2;k>=0;k--){
    const A=steps[k].Ppost/steps[k+1].Pprior;
    xs[k]=steps[k].xPost+A*(xs[k+1]-steps[k+1].xPrior);
    Ps[k]=Math.max(0,steps[k].Ppost+A*A*(Ps[k+1]-steps[k+1].Pprior));
  }
  return steps.map((s,i)=>({...s,xSmooth:xs[i],Psmooth:Ps[i]}));
}

const C={bg:"#070d1a",card:"#0d1a2e",border:"#1a3554",cyan:"#22d3ee",green:"#34d399",violet:"#a78bfa",amber:"#fbbf24",rose:"#fb7185",text:"#e2e8f0",muted:"#718496",dim:"#1e3a5f"};
const mono="'Courier New',monospace";
const f=(v,d=4)=>Number(v).toFixed(d);
const f2=v=>f(v,2);const f3=v=>f(v,3);

function Tag({children,color}){return<span style={{fontFamily:mono,fontSize:10,letterSpacing:1.5,textTransform:"uppercase",background:color+"22",color,border:`1px solid ${color}55`,borderRadius:3,padding:"2px 7px",display:"inline-block"}}>{children}</span>;}
function EqBlock({label,symbolic,substituted,result,color}){
  return<div style={{padding:"9px 12px",background:"#061122",borderRadius:5,marginBottom:7,borderLeft:`3px solid ${color||C.dim}`}}>
    {label&&<div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,textTransform:"uppercase",marginBottom:3}}>{label}</div>}
    <div style={{color:C.muted,fontSize:11,fontFamily:mono,lineHeight:1.5}}>{symbolic}</div>
    <div style={{color:"#c0cfe0",fontSize:11,fontFamily:mono,lineHeight:1.5}}>{substituted}</div>
    <div style={{color:color||C.cyan,fontSize:15,fontWeight:"bold",fontFamily:mono}}>= {f3(result)}</div>
  </div>;
}
function KGauge({K}){
  return<div style={{margin:"2px 0 10px"}}>
    <div style={{display:"flex",justifyContent:"space-between",fontSize:10,color:C.muted,fontFamily:mono,marginBottom:3}}>
      <span>◀ Trust MODEL (K→0)</span><span style={{color:C.amber}}>K = {f3(K)}</span><span>Trust MEAS (K→1) ▶</span>
    </div>
    <div style={{height:6,background:C.border,borderRadius:3,overflow:"hidden"}}>
      <div style={{height:"100%",width:`${K*100}%`,background:`linear-gradient(90deg,${C.violet}99,${C.amber})`,borderRadius:3,transition:"width 0.25s ease"}}/>
    </div>
  </div>;
}
function InfoCard({label,val,color}){
  return<div style={{background:"#061122",borderRadius:5,padding:"8px 10px",borderTop:`2px solid ${color}`}}>
    <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginBottom:3}}>{label}</div>
    <div style={{color,fontSize:15,fontWeight:"bold",fontFamily:mono}}>{f3(val)}</div>
  </div>;
}
function Slider({label,value,min,max,step,onChange,color=C.cyan}){
  return<div>
    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
      <span style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,textTransform:"uppercase"}}>{label}</span>
      <span style={{color,fontSize:11,fontFamily:mono}}>{f2(value)}</span>
    </div>
    <input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)} style={{width:"100%",accentColor:color,cursor:"pointer"}}/>
  </div>;
}
const ChartTT=({active,payload,label})=>{
  if(!active||!payload?.length)return null;
  return<div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:6,padding:"6px 10px"}}>
    <div style={{color:C.cyan,fontFamily:mono,fontSize:11,marginBottom:3}}>k = {label}</div>
    {payload.filter(p=>p.value!=null).map(p=><div key={p.name} style={{color:p.stroke||p.color,fontFamily:mono,fontSize:11}}>{p.name}: {f2(p.value)}</div>)}
  </div>;
};
const MiniTT=({active,payload,label})=>{
  if(!active||!payload?.length)return null;
  return<div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:4,padding:"4px 8px"}}>
    {payload.map(p=><div key={p.name} style={{color:p.stroke||C.text,fontFamily:mono,fontSize:10}}>k={label} {p.name}: {f3(p.value)}</div>)}
  </div>;
};

export default function KalmanExplorer(){
  const[scenario,setScenario]=useState("walk");
  const[Q,setQ]=useState(1.0);const[R,setR]=useState(3.0);
  const[n,setN]=useState(20);const[P0,setP0]=useState(2.0);
  const[seed,setSeed]=useState(42);
  const[activeStep,setActiveStep]=useState(1);
  const[showTrue,setShowTrue]=useState(true);
  const[showSmooth,setShowSmooth]=useState(true);

  useEffect(()=>{setActiveStep(v=>Math.min(v,n));},[n]);
  useEffect(()=>{
    const h=e=>{if(e.key==="ArrowRight")setActiveStep(v=>Math.min(n,v+1));if(e.key==="ArrowLeft")setActiveStep(v=>Math.max(1,v-1));};
    window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h);
  },[n]);

  const{truth,meas}=useMemo(()=>makeSignal(scenario,n,Q,R,seed),[scenario,n,Q,R,seed]);
  const steps=useMemo(()=>rtsSmooth(kalmanFilter(meas,Q,R,0,P0)),[meas,Q,R,P0]);
  const chartData=useMemo(()=>steps.map((s,i)=>({k:i+1,truth:+truth[i].toFixed(3),meas:+s.z.toFixed(3),filt:+s.xPost.toFixed(3),smooth:+s.xSmooth.toFixed(3)})),[steps,truth]);

  const s=steps[activeStep-1];
  if(!s)return null;

  const tb=(active,color,label,onClick)=><button onClick={onClick} style={{padding:"3px 8px",fontSize:10,fontFamily:mono,cursor:"pointer",background:active?color+"22":"transparent",border:`1px solid ${active?color:C.border}`,color:active?color:C.muted,borderRadius:4}}>{label}</button>;
  const nb=(onClick,label,disabled)=><button onClick={onClick} disabled={disabled} style={{padding:"5px 11px",fontFamily:mono,fontSize:13,cursor:disabled?"default":"pointer",background:"transparent",border:`1px solid ${C.border}`,color:disabled?C.dim:C.text,borderRadius:4}}>{label}</button>;
  const ureduct=s.Ppost>0.0001?((1-s.Psmooth/s.Ppost)*100).toFixed(1):"0.0";

  return(
    <div style={{background:C.bg,minHeight:"100vh",color:C.text,padding:"14px 16px",fontFamily:"'Segoe UI',sans-serif"}}>

      <div style={{textAlign:"center",marginBottom:16}}>
        <div style={{fontFamily:mono,fontSize:20,letterSpacing:5,color:C.cyan}}>◈ KALMAN FILTER EXPLORER</div>
        <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginTop:3}}>Recursive Bayesian State Estimation · Interactive Step-by-Step</div>
      </div>

      {/* CONTROLS */}
      <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"12px 14px",marginBottom:12}}>
        <div style={{display:"flex",gap:5,marginBottom:12}}>
          {[["walk","Random Walk"],["sine","Sine Wave"],["step","Step Signal"],["constant","Constant"]].map(([id,label])=>(
            <button key={id} onClick={()=>{setScenario(id);setActiveStep(1);}} style={{flex:1,padding:"4px 2px",fontSize:10,fontFamily:mono,cursor:"pointer",background:scenario===id?C.cyan+"22":"transparent",border:`1px solid ${scenario===id?C.cyan:C.border}`,color:scenario===id?C.cyan:C.muted,borderRadius:4}}>{label}</button>
          ))}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:10}}>
          <Slider label="Q Process Noise"   value={Q}  min={0.01} max={5}  step={0.01} onChange={setQ}  color={C.green}/>
          <Slider label="R Meas. Noise"     value={R}  min={0.01} max={10} step={0.01} onChange={setR}  color={C.amber}/>
          <Slider label="P₀ Initial Cov"    value={P0} min={0.01} max={10} step={0.01} onChange={setP0} color={C.violet}/>
          <div>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
              <span style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,textTransform:"uppercase"}}>N Steps</span>
              <span style={{color:C.cyan,fontSize:11,fontFamily:mono}}>{n}</span>
            </div>
            <input type="range" min={5} max={50} step={1} value={n} onChange={e=>setN(+e.target.value)} style={{width:"100%",accentColor:C.cyan,cursor:"pointer"}}/>
          </div>
        </div>
        <div style={{display:"flex",gap:8,marginTop:8,alignItems:"center",flexWrap:"wrap"}}>
          <span style={{color:C.muted,fontSize:10,fontFamily:mono}}>SEED:</span>
          <input type="number" value={seed} onChange={e=>setSeed(+e.target.value)} style={{width:55,background:"#061122",border:`1px solid ${C.border}`,color:C.text,borderRadius:4,padding:"2px 5px",fontSize:11,fontFamily:mono}}/>
          <button onClick={()=>setSeed(Math.floor(Math.random()*9999))} style={{background:C.dim,border:"none",color:C.muted,borderRadius:4,padding:"2px 7px",cursor:"pointer",fontFamily:mono,fontSize:11}}>↺</button>
          <div style={{flex:1}}/>
          {tb(showTrue,C.violet,"True State",()=>setShowTrue(v=>!v))}
          {tb(showSmooth,C.rose,"Smoothed",()=>setShowSmooth(v=>!v))}
        </div>
      </div>

      {/* CHART */}
      <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 4px 4px",marginBottom:10}}>
        <div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,padding:"0 10px 5px"}}>STATE ESTIMATES · click any point to inspect</div>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartData} onClick={d=>d?.activeLabel&&setActiveStep(+d.activeLabel)} style={{cursor:"pointer"}}>
            <CartesianGrid strokeDasharray="3 3" stroke={C.dim}/>
            <XAxis dataKey="k" stroke={C.muted} tick={{fontSize:9,fontFamily:mono}}/>
            <YAxis stroke={C.muted} tick={{fontSize:9,fontFamily:mono}} width={34}/>
            <Tooltip content={<ChartTT/>}/>
            {showTrue&&<Line dataKey="truth" name="True" stroke={C.violet} strokeWidth={1.5} strokeDasharray="5 3" dot={false}/>}
            <Line dataKey="meas" name="Meas" stroke={C.amber} strokeWidth={0} dot={{r:3,fill:C.amber}} activeDot={{r:5}}/>
            <Line dataKey="filt" name="Filtered" stroke={C.cyan} strokeWidth={2} dot={{r:2,fill:C.cyan}} activeDot={{r:5}}/>
            {showSmooth&&<Line dataKey="smooth" name="Smoothed" stroke={C.rose} strokeWidth={1.5} strokeDasharray="5 2" dot={false}/>}
            <ReferenceDot x={activeStep} y={chartData[activeStep-1]?.filt} r={7} fill={C.cyan} stroke="#070d1a" strokeWidth={2}/>
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* STEP NAV */}
      <div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:5,marginBottom:12}}>
        {nb(()=>setActiveStep(1),"|◀",activeStep===1)}
        {nb(()=>setActiveStep(v=>Math.max(1,v-1)),"◀ prev",activeStep===1)}
        <div style={{fontFamily:mono,color:C.text,fontSize:13,padding:"5px 14px",background:C.card,border:`1px solid ${C.cyan}55`,borderRadius:4}}>
          Step <span style={{color:C.cyan,fontWeight:"bold"}}>{activeStep}</span> / {n}
          <span style={{color:C.muted,fontSize:9,marginLeft:8}}>← →</span>
        </div>
        {nb(()=>setActiveStep(v=>Math.min(n,v+1)),"next ▶",activeStep===n)}
        {nb(()=>setActiveStep(n),"▶|",activeStep===n)}
      </div>

      {/* INPUT */}
      <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",marginBottom:10}}>
        <div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:2,marginBottom:7}}>INPUT  ·  k = {activeStep}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:7}}>
          <InfoCard label="x̂ₖ₋₁ prev estimate"  val={s.prevX} color={C.cyan}/>
          <InfoCard label="Pₖ₋₁ prev cov"        val={s.prevP} color={C.green}/>
          <InfoCard label="zₖ  measurement"       val={s.z}     color={C.amber}/>
          <InfoCard label="Q  process noise"      val={Q}       color={C.green}/>
          <InfoCard label="R  meas. noise"        val={R}       color={C.amber}/>
        </div>
      </div>

      {/* PREDICT | UPDATE */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
        <div style={{background:C.card,border:`1px solid ${C.cyan}44`,borderRadius:8,padding:"11px 12px"}}>
          <div style={{marginBottom:7}}><Tag color={C.cyan}>① Predict</Tag></div>
          <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginBottom:9}}>Project state forward using model</div>
          <EqBlock label="Prior State  (F=1)"
            symbolic="x̂⁻ₖ  =  F · x̂ₖ₋₁"
            substituted={`     =  1 × ${f3(s.prevX)}`}
            result={s.xPrior} color={C.cyan}/>
          <EqBlock label="Prior Covariance"
            symbolic="P⁻ₖ  =  Pₖ₋₁ + Q"
            substituted={`     =  ${f3(s.prevP)} + ${f3(Q)}`}
            result={s.Pprior} color={C.cyan}/>
          <div style={{padding:"7px 9px",background:"#061122",borderRadius:4,fontSize:10,color:C.muted,fontFamily:mono}}>
            ⚠ Uncertainty GROWS +Q each step. Large Q → trusts measurements more.
          </div>
        </div>

        <div style={{background:C.card,border:`1px solid ${C.green}44`,borderRadius:8,padding:"11px 12px"}}>
          <div style={{marginBottom:7}}><Tag color={C.green}>② Update</Tag></div>
          <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginBottom:9}}>Correct with measurement, shrink uncertainty</div>
          <EqBlock label="Kalman Gain  (blending weight)"
            symbolic="Kₖ  =  P⁻ₖ / (P⁻ₖ + R)"
            substituted={`    =  ${f3(s.Pprior)} / (${f3(s.Pprior)} + ${f3(R)})`}
            result={s.K} color={C.amber}/>
          <KGauge K={s.K}/>
          <EqBlock label="Innovation — surprise signal"
            symbolic="νₖ  =  zₖ − x̂⁻ₖ"
            substituted={`    =  ${f3(s.z)} − ${f3(s.xPrior)}`}
            result={s.innov} color={s.innov>=0?C.green:C.rose}/>
          <EqBlock label="Posterior State Estimate"
            symbolic="x̂ₖ  =  x̂⁻ₖ + Kₖ · νₖ"
            substituted={`    =  ${f3(s.xPrior)} + ${f3(s.K)} × ${f3(s.innov)}`}
            result={s.xPost} color={C.cyan}/>
          <EqBlock label="Posterior Covariance"
            symbolic="Pₖ  =  (1 − Kₖ) · P⁻ₖ"
            substituted={`    =  ${f3(1-s.K)} × ${f3(s.Pprior)}`}
            result={s.Ppost} color={C.green}/>
        </div>
      </div>

      {/* RTS */}
      <div style={{background:C.card,border:`1px solid ${C.rose}44`,borderRadius:8,padding:"11px 12px",marginBottom:8}}>
        <div style={{marginBottom:5}}><Tag color={C.rose}>③ RTS Smoother — backward pass</Tag></div>
        <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginBottom:9}}>
          Non-causal: uses ALL data (z₁…zₙ). Aₖ = Pₖ/P⁻ₖ₊₁ · x̂ˢₖ = x̂ₖ + Aₖ·(x̂ˢₖ₊₁ − x̂⁻ₖ₊₁) · Pˢₖ ≤ Pₖ always
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:7}}>
          <InfoCard label="x̂ˢₖ  Smoothed State"    val={s.xSmooth} color={C.rose}/>
          <InfoCard label="Pˢₖ  Smoothed Cov"       val={s.Psmooth} color={C.rose}/>
          <InfoCard label="x̂ₖ   Filtered State"     val={s.xPost}   color={C.cyan}/>
          <InfoCard label="Pₖ   Filtered Cov"        val={s.Ppost}   color={C.green}/>
          <div style={{background:"#061122",borderRadius:5,padding:"8px 10px",borderTop:`2px solid ${C.muted}`}}>
            <div style={{color:C.muted,fontSize:10,fontFamily:mono,marginBottom:3}}>Uncertainty Reduction</div>
            <div style={{color:C.rose,fontSize:15,fontWeight:"bold",fontFamily:mono}}>{ureduct}%</div>
            <div style={{color:C.muted,fontSize:9,fontFamily:mono,marginTop:1}}>smoother vs filter</div>
          </div>
        </div>
      </div>

      {/* HISTORY */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:8}}>
        <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"7px 4px 3px"}}>
          <div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,padding:"0 8px 4px"}}>KALMAN GAIN  K</div>
          <ResponsiveContainer width="100%" height={100}>
            <LineChart data={steps.map((st,i)=>({k:i+1,K:+st.K.toFixed(4)}))} onClick={d=>d?.activeLabel&&setActiveStep(+d.activeLabel)} style={{cursor:"pointer"}}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.dim}/>
              <XAxis dataKey="k" stroke={C.muted} tick={{fontSize:9}}/>
              <YAxis domain={[0,1]} stroke={C.muted} tick={{fontSize:9}} width={26}/>
              <Tooltip content={<MiniTT/>}/>
              <Line dataKey="K" name="K" stroke={C.amber} strokeWidth={2} dot={{r:2,fill:C.amber}}/>
              <ReferenceDot x={activeStep} y={+s.K.toFixed(4)} r={5} fill={C.amber} stroke={C.bg} strokeWidth={2}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"7px 4px 3px"}}>
          <div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:1,padding:"0 8px 4px"}}>COVARIANCE  P</div>
          <ResponsiveContainer width="100%" height={100}>
            <LineChart data={steps.map((st,i)=>({k:i+1,Pfilt:+st.Ppost.toFixed(4),Psmooth:+st.Psmooth.toFixed(4)}))} onClick={d=>d?.activeLabel&&setActiveStep(+d.activeLabel)} style={{cursor:"pointer"}}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.dim}/>
              <XAxis dataKey="k" stroke={C.muted} tick={{fontSize:9}}/>
              <YAxis stroke={C.muted} tick={{fontSize:9}} width={26}/>
              <Tooltip content={<MiniTT/>}/>
              <Line dataKey="Pfilt"   name="P filt"   stroke={C.cyan} strokeWidth={2} dot={false}/>
              <Line dataKey="Psmooth" name="P smooth" stroke={C.rose} strokeWidth={2} dot={false} strokeDasharray="4 2"/>
              <ReferenceDot x={activeStep} y={+s.Ppost.toFixed(4)} r={5} fill={C.cyan} stroke={C.bg} strokeWidth={2}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* LEGEND */}
      <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 12px",display:"flex",flexWrap:"wrap",gap:10,marginBottom:8}}>
        {[[C.violet,"─ ─","True State (unobservable)"],[C.amber,"●","Measurements zₖ (noisy)"],[C.cyan,"───","Filtered x̂ₖ (causal: z₁…zₖ)"],[C.rose,"╌╌╌","Smoothed x̂ˢₖ (uses all z₁…zₙ)"],[C.amber,"K","Kalman Gain: 0=trust model, 1=trust sensor"],[C.green,"P","Error covariance (uncertainty)"]].map(([col,sym,lbl])=>(
          <div key={lbl} style={{display:"flex",alignItems:"center",gap:5}}>
            <span style={{color:col,fontSize:13}}>{sym}</span>
            <span style={{color:C.muted,fontSize:10,fontFamily:mono}}>{lbl}</span>
          </div>
        ))}
      </div>

      {/* QUICK REF */}
      <div style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"9px 12px"}}>
        <div style={{color:C.muted,fontSize:10,fontFamily:mono,letterSpacing:2,marginBottom:7}}>QUICK REFERENCE</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:7}}>
          {[["What is K?","K∈[0,1] blends model vs measurement. K→0 when R is small (precise sensor). K→1 when Q is large (noisy model)."],["What is ν?","Innovation = surprise in the measurement. Filter adds K·ν to the prediction. More surprise → bigger correction."],["Why does P converge?","P stabilizes to P∞ (Riccati solution). Larger Q or smaller R → higher steady-state K and P∞."],["Filter vs Smoother?","Filter is real-time (causal). Smoother is offline (non-causal). Smoother always achieves P_smooth ≤ P_filter."]].map(([title,body])=>(
            <div key={title} style={{background:"#061122",borderRadius:5,padding:"7px 9px"}}>
              <div style={{color:C.cyan,fontSize:11,fontFamily:mono,marginBottom:3}}>{title}</div>
              <div style={{color:C.muted,fontSize:10,fontFamily:mono,lineHeight:1.6}}>{body}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{textAlign:"center",marginTop:10,color:C.dim,fontSize:9,fontFamily:mono}}>
        ◈ Kalman Filter Explorer · Adjust Q/R · Click chart points · ← → keyboard navigation
      </div>
    </div>
  );
}
