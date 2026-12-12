// Deploy only on Supabase. No secret is part of the static game.
import { tutor } from './tutor.mjs';
const env = Object.fromEntries([
  'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'RA_OWNER_ID',
  'RA_SITE_ORIGIN', 'OPENAI_API_KEY', 'RA_AI_MODEL'
].map(k => [k, Deno.env.get(k)]));
Deno.serve((r: Request) => tutor(r, env));
