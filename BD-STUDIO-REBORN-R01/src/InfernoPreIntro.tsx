import type {CSSProperties} from 'react'
import infernoSkull from './assets/inferno-skull.jpg'
import './inferno-pre-intro.css'

const sparks=Array.from({length:18},(_,i)=>({
 '--spark-x':`${9+(i*29)%82}%`,
 '--spark-y':`${45+(i*17)%47}%`,
 '--spark-drift':`${-78+(i*67)%156}px`,
 '--spark-rise':`${-56-(i*33)%124}px`,
 '--spark-delay':`${180+(i*71)%660}ms`,
 '--spark-speed':`${690+(i*47)%510}ms`,
 '--spark-size':`${2+(i%3)}px`,
} as CSSProperties))

export function InfernoPreIntro(){
 return <section className="bd-preintro" aria-label="BD INFERNO pre-intro">
  <i className="bd-preintro-rules" aria-hidden="true"/>
  <div className="bd-preintro-lockup">
   <div className="bd-preintro-portrait">
    <i className="bd-preintro-aura" aria-hidden="true"/>
    <img src={infernoSkull} alt="" decoding="async" fetchPriority="high"/>
    <svg viewBox="0 0 240 240" className="bd-preintro-wisps" aria-hidden="true">
     <defs><linearGradient id="bd-preintro-flame" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0" stopColor="#f34012" stopOpacity=".84"/><stop offset=".55" stopColor="#ff9935" stopOpacity=".57"/><stop offset="1" stopColor="#ffebba" stopOpacity="0"/>
     </linearGradient></defs>
     <path d="M56 207 C43 174 38 172 49 139 C53 123 34 111 53 89 C47 115 62 121 63 139 C66 163 50 176 65 201Z"/>
     <path d="M175 207 C187 188 203 174 192 155 C182 138 201 117 191 93 C211 114 198 139 205 156 C216 183 197 196 186 208Z"/>
     <path d="M88 60 C96 44 107 51 115 25 C118 44 125 46 117 57 C113 68 111 69 102 75Z"/>
    </svg>
    <div className="bd-preintro-sparks" aria-hidden="true">{sparks.map((style,i)=><i key={i} style={style}/>)}</div>
   </div>
   <div className="bd-preintro-title">
    <h1>BD <strong>INFERNO</strong></h1>
    <p>SIGNATURE SERIES</p>
   </div>
  </div>
 </section>
}
