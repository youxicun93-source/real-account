import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tutor} from '../server/ra-tutor/tutor.mjs';
const env={SUPABASE_URL:'https://demo.supabase.co',SUPABASE_ANON_KEY:'test',RA_SITE_ORIGIN:'https://app.test',RA_OWNER_ID:'test-user',RA_AI_MODEL:'model',OPENAI_API_KEY:'dummy'};
const ask={mode:'chat',messages:[{role:'user',content:'勉強の計画'}]};
const quiz={mode:'quiz',topic:'構造',count:1};
const questions=[{question:'練習問題',options:['あ','い','う','え'],answer:1,explanation:'テスト'}];
function mock({owner='test-user',remaining=3,response='テスト',status=200}={}){
 const calls=[];
 async function send(url,o){
  calls.push(url);
  if(url.startsWith(env.SUPABASE_URL)){
   assert.equal(o.headers.authorization,'Bearer auth');
   return Response.json(url.endsWith('/auth/v1/user')?{id:owner}:remaining-->0);
  }
  assert.equal(url,'https://api.openai.com/v1/responses');
  assert.equal(o.headers.authorization,'Bearer dummy');
  assert.equal(JSON.parse(o.body).store,false);
  return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:response}]}]},{status});
 }
 const run=(body=ask,origin=env.RA_SITE_ORIGIN)=>tutor(new Request('https://test.invalid/',{
   method:'POST',headers:{origin,authorization:'Bearer auth','content-type':'application/json'},body:JSON.stringify(body)
 }),env,send);
 return {calls,run};
}
test('Origin, quiz count and role restrictions apply before any request',async()=>{
 const {calls,run}=mock();
 assert.equal((await run(ask,'https://other.invalid')).status,403);
 assert.equal((await run({...quiz,count:6})).status,400);
 assert.equal((await run({mode:'chat',messages:[{role:'system',content:'x'}]})).status,400);
 assert.equal(calls.length,0);
});
test('Only the owner can reserve a slot',async()=>{
 const {calls,run}=mock({owner:'other'});
 assert.equal((await run()).status,403);
 assert.equal(calls.length,1);
});
test('Three reservations, fourth blocked before paid request',async()=>{
 const {calls,run}=mock();
 for(let i=0;i<3;i++)assert.deepEqual(await (await run()).json(),{answer:'テスト'});
 assert.equal((await run()).status,429);
 assert.equal(calls.filter(x=>x.includes('openai.com')).length,3);
});
test('Validate quiz format and avoid disclosing upstream errors',async()=>{
 assert.deepEqual(await (await mock({response:JSON.stringify({questions})}).run(quiz)).json(),{questions});
 assert.equal((await mock().run(quiz)).status,502);
 assert.equal((await mock({status:500}).run()).status,502);
});
