export const GAMES = [
 {id:'color',name:'Color Clash',category:'Focus',color:'purple',icon:'◈',tag:'Think twice. Tap once.',description:'Choose the ink color. Ignore what the word says.',art:'color'},
 {id:'memory',name:'Grid Glimpse',category:'Memory',color:'blue',icon:'▦',tag:'Gone in a blink.',description:'Remember the glowing tiles, then tap every one of them.',art:'memory'},
 {id:'math',name:'Number Rush',category:'Math',color:'orange',icon:'✳',tag:'Give your calculator a break.',description:'Find the answer to each equation. Accuracy builds your combo.',art:'math'},
 {id:'odd',name:'Odd One Out',category:'Focus',color:'pink',icon:'◎',tag:'One of these is different.',description:'Find the one symbol that differs from all the others.',art:'odd'},
 {id:'rule',name:'Rule Switch',category:'Flexibility',color:'green',icon:'⌘',tag:'New rule. New move.',description:'The rule changes! Pick the number that follows the current instruction.',art:'rule'},
 {id:'sequence',name:'Next Up',category:'Logic',color:'yellow',icon:'⋯',tag:'Find the hidden rhythm.',description:'Discover the pattern and choose the next number in the sequence.',art:'sequence'}
];
export function seeded(seed) { let n=2166136261; for(const c of seed) n=Math.imul(n^c.charCodeAt(0),16777619); return ()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;}; }
export function shuffle(a,r=Math.random) {const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
export function question(id,round,difficulty,r=Math.random) {
 const int=(a,b)=>a+Math.floor(r()*(b-a+1));
 const choices=answer=>shuffle([...new Set([answer,answer+int(1,5),answer-int(1,5),answer+int(6,10)])],r);
 if(id==='color'){const colors=['Violet','Lime','Coral','Blue','Pink'].slice(0,3+difficulty);const answer=int(0,colors.length-1);let word=int(0,colors.length-2);if(word>=answer)word++;return {prompt:'Tap the INK COLOR',word:colors[word],ink:['#bc9cff','#d5fa70','#ff9f83','#85c8ff','#efa7d4'][answer],options:colors,answer};}
 if(id==='memory'){const size=difficulty===2?4:3;const count=Math.min(size*size-2,3+difficulty+Math.floor(round/3));return {prompt:'Remember the glowing tiles',size,targets:shuffle(Array.from({length:size*size},(_,i)=>i),r).slice(0,count),preview:Math.max(750,1800-difficulty*350)};}
 if(id==='odd'){const pair=[['✦','✧'],['⊕','⊗'],['◉','◎']][int(0,2)];const size=3+difficulty;const answer=int(0,size*size-1);return {prompt:'Find the odd symbol',options:Array.from({length:size*size},(_,i)=>pair[i===answer?1:0]),answer,size};}
 let answer,word;
 if(id==='math'){const a=int(2,12+difficulty*12),b=int(2,9+difficulty*8);const multiply=round%3===2;answer=multiply?a*b:a+b;word=`${a} ${multiply?'×':'+'} ${b}`;}
 if(id==='sequence'){const start=int(1,10),step=int(2,5+difficulty*3),times=round%3===2;const arr=Array.from({length:4},(_,i)=>times?start*2**i:start+i*step);answer=times?start*16:start+4*step;word=arr.join(' · ')+' · ?';}
 if(id==='rule'){const options=shuffle(Array.from({length:4},(_,i)=>int(1,9+difficulty*20)+i*(12+difficulty*20)),r);const high=round%2===0;answer=high?Math.max(...options):Math.min(...options);return {prompt:high?'Pick the LARGEST number':'Pick the SMALLEST number',word:high?'GO HIGH':'GO LOW',options,answer:options.indexOf(answer)};}
 const options=choices(answer);return {prompt:id==='math'?'Solve the equation':'What comes next?',word,options,answer:options.indexOf(answer)};
}
export function scoreAnswer(combo,difficulty) {return 100+difficulty*25+Math.min(combo,5)*20;}
export function localDate(d=new Date()) {return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function streak(dates,today=localDate()) {const days=new Set(dates);const d=new Date(today+'T12:00:00');if(!days.has(today)) d.setDate(d.getDate()-1);let count=0;while(days.has(localDate(d))){count++;d.setDate(d.getDate()-1);}return count;}
