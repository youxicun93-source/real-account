// Remote calls and billing are explicitly opt-in. No clients or SDKs required.
const subjects = ['計画','構造','法規','施工','環境・設備','おまかせ'];
const questionSchema = {
  type:'object', additionalProperties:false, required:['questions'],
  properties:{questions:{type:'array',items:{
    type:'object', additionalProperties:false,
    properties:{question:{type:'string'},options:{type:'array',items:{type:'string'}},
      answer:{type:'integer',enum:[0,1,2,3]},explanation:{type:'string'}},
    required:['question','options','answer','explanation']
  }}}
};
const text=(s,max)=>typeof s==='string' && s.trim().length>0 && s.length<=max;
function build(input){
  if(input?.mode==='chat'){
    const q=input.messages;
    if(!Array.isArray(q)||q.length>7||q.at(-1)?.role!=='user'||
       !q.every(m=>m && ['user','assistant'].includes(m.role) && text(m.content,m.role==='user'?1100:3500)))return;
    return {input:q.map(({role,content})=>({role,content})),max_output_tokens:1000};
  }
  if(input?.mode==='quiz'&&subjects.includes(input.topic)&&[1,3,5].includes(input.count)){
    return {
      input:'二級建築士の学習用に「'+input.topic+'」からオリジナル問題を'+input.count+'問作成してください。各問は重複のない選択肢4つと正解1つ。answerは0から3までの正答位置。根拠を簡潔に説明してください。',
      text:{format:{type:'json_schema',name:'practice',strict:true,schema:questionSchema}},
      max_output_tokens:500+input.count*550
    };
  }
}
export async function tutor(req,env,send=fetch){
  const origin=req.headers.get('origin');
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
  const reply=(code,body={error:'利用できません'})=>new Response(JSON.stringify(body),{status:code,headers});
  if(!origin||origin!==env.RA_SITE_ORIGIN||!origin.startsWith('https://'))return reply(403);
  Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply(405);
  const {SUPABASE_URL:url,SUPABASE_ANON_KEY:apikey,RA_OWNER_ID,OPENAI_API_KEY,RA_AI_MODEL}=env;
  if(!url||!apikey||!RA_OWNER_ID||!OPENAI_API_KEY||!RA_AI_MODEL)return reply(503);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return reply(401);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(415);
  let input;
  try{
    if(Number(req.headers.get('content-length'))>65536)return reply(413);
    const raw=await req.text();
    if(raw.length>24000)return reply(413);
    input=JSON.parse(raw);
  }catch{return reply(400)}
  const task=build(input);
  if(!task)return reply(400);
  const auth={authorization,apikey,'content-type':'application/json'};
  const call=(u,opts,ms=5000)=>send(u,{...opts,signal:AbortSignal.timeout(ms),redirect:'error'});
  try{
    const user=await call(url+'/auth/v1/user',{headers:auth});
    if(!user.ok)return reply(401);
    if((await user.json()).id!==RA_OWNER_ID)return reply(403);
    const slot=await call(url+'/rest/v1/rpc/ra2_reserve_tutor',{method:'POST',headers:auth,body:'{}'});
    if(!slot.ok)return reply(503);
    if(await slot.json()!==true)return reply(429);
    const r=await call('https://api.openai.com/v1/responses',{
      method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+OPENAI_API_KEY},
      body:JSON.stringify({model:RA_AI_MODEL,store:false,...task,
        instructions:'あなたはリアル アカウントの学習補助役です。勉強、仕事、生活の改善について具体的に日本語で答えてください。法改正や不明な内容は明示し、法令・公式の資料での確認を促してください。過去問原文は転載せず、AIの出力を公式正答として扱わないでください。'})
    },27000);
    if(!r.ok)return reply(r.status===429?429:502);
    const data=await r.json();
    const result=data.output?.flatMap(o=>o.type==='message'?o.content:[]).filter(o=>o?.type==='output_text').map(o=>o.text).join('');
    if(data.status!=='completed'||!result)return reply(502);
    if(input.mode==='chat')return reply(200,{answer:result.slice(0,3500)});
    const {questions}=JSON.parse(result);
    if(!Array.isArray(questions)||questions.length!==input.count||
       !questions.every(q=>q&&text(q.question,1000)&&text(q.explanation,1700)&&
         Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>text(o,500))&&
         new Set(q.options.map(o=>o.trim())).size===4&&[0,1,2,3].includes(q.answer)))return reply(502);
    return reply(200,{questions});
  }catch{return reply(502)}
}
