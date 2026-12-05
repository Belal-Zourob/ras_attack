import { pool } from './client.js'

/**
 * Creates the database schema on startup if it does not exist yet.
 * Mirrors the Drizzle schema in ./schema.ts. Safe to run repeatedly.
 */
export async function migrate(): Promise<void> {
  await pool.query(`
    create table if not exists users (
      id uuid primary key default gen_random_uuid(),
      subject text not null unique,
      username text not null unique,
      email text,
      created_at timestamptz not null default now()
    );

    create table if not exists notes (
      id uuid primary key default gen_random_uuid(),
      owner_id uuid not null references users(id) on delete cascade,
      title text not null default '',
      content text not null default '',
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create table if not exists attachments (
      id uuid primary key default gen_random_uuid(),
      note_id uuid not null references notes(id) on delete cascade,
      filename text not null,
      mime_type text not null,
      size integer not null,
      storage_path text not null,
      created_at timestamptz not null default now()
    );

    do $$ begin
      if not exists (select 1 from pg_type where typname = 'share_permission') then
        create type share_permission as enum ('read', 'write');
      end if;
    end $$;

    create table if not exists shares (
      id uuid primary key default gen_random_uuid(),
      note_id uuid not null references notes(id) on delete cascade,
      recipient_id uuid not null references users(id) on delete cascade,
      permission share_permission not null default 'read',
      created_at timestamptz not null default now()
    );

    create index if not exists notes_owner_id_idx on notes (owner_id);
    create index if not exists shares_recipient_id_idx on shares (recipient_id);
    create unique index if not exists shares_note_recipient_idx on shares (note_id, recipient_id);
    create index if not exists attachments_note_id_idx on attachments (note_id);

    create table if not exists help_articles (
      id uuid primary key default gen_random_uuid(),
      topic text not null unique,
      title text not null,
      body text not null default '',
      created_at timestamptz not null default now()
    );

    insert into help_articles (topic, title, body) values
      ('Getting started', 'Create your first note', 'Open your vault and choose "New note", give it a title, and start writing.'),
      ('Search', 'Find a note quickly', 'Use the search box in your vault to filter notes by title and content.'),
      ('Formatting', 'Format your text', 'Use the Home tab of the editor ribbon, or press Ctrl/Cmd+B for bold.'),
      ('Sharing', 'Share a note', 'Open a note and use the Share panel to give another user read or write access.'),
      ('Backup', 'Back up your vault', 'The Backup page lets you export all of your notes as a single file.')
    on conflict (topic) do nothing;
  `)
}
