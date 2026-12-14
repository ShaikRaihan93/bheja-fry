import assert from 'node:assert/strict';
import {GAMES,seeded,question,streak,scoreAnswer} from '../../src/main/resources/static/arcade/engine.mjs';
for(const g of GAMES)for(let d=0;d<3;d++)for(let n=0;n<100;n++){
 const q=question(g.id,n%8,d,seeded(`${g.id}:${d}:${n}`));
 assert.deepEqual(q,question(g.id,n%8,d,seeded(`${g.id}:${d}:${n}`)));
 if(g.id==='memory'){assert.equal(new Set(q.targets).size,q.targets.length);assert(q.targets.every(i=>i>=0&&i<q.size*q.size));continue;}
 assert(q.answer>=0&&q.answer<q.options.length);
 if(g.id==='math'){const [a,op,b]=q.word.split(' ');assert.equal(q.options[q.answer],op==='+'?Number(a)+Number(b):Number(a)*Number(b));}
 if(g.id==='rule')assert.equal(q.options[q.answer],q.word==='GO HIGH'?Math.max(...q.options):Math.min(...q.options));
 if(g.id==='sequence'){const arr=q.word.split(' · ').slice(0,4).map(Number);assert.equal(q.options[q.answer],n%8%3===2?arr[3]*2:arr[3]+arr[1]-arr[0]);}
}
assert.equal(streak(['2026-12-12','2026-12-13'],'2026-12-14'),2);
assert.equal(streak(['2026-12-10'],'2026-12-14'),0);
assert.equal(streak(['2026-12-12','2026-12-13','2026-12-14','2026-12-14'],'2026-12-14'),3);
assert.equal(streak(['2026-11-30','2026-12-01'],'2026-12-01'),2);
assert(scoreAnswer(3,2)>scoreAnswer(1,0));
console.log('PASS: 1,800 generated puzzles, arithmetic and pattern answers, daily determinism, combo scoring, streak boundaries');
