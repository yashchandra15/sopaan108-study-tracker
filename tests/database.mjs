// Disposable embedded PostgreSQL only. Does not connect to a Supabase project.
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite')
const db = new PGlite()
try {
  // Minimal prerequisites for the focus and community migrations.
  await db.exec(`
    create role service_role bypassrls;
    create role anon;
    create role authenticated;
    create schema sopaan_private;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    create table public.plans(owner uuid primary key references auth.users, data jsonb, version integer default 1);
    alter table public.plans enable row level security;
  `)
  const dir = 'supabase/migrations/'
  for(const name of readdirSync(dir).sort().filter(s => s.startsWith('202701') && s.endsWith('.sql'))) {
    console.log(name)
    await db.exec(readFileSync(dir + name, 'utf8'))
  }
  await db.exec(readFileSync('tests/community.sql','utf8'))
  console.log('PASS tests/community.sql')
} finally {
  await db.close()
}
