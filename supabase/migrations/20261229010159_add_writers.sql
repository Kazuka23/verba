-- Redaksi dengan lebih dari satu orang.
-- Admin mengurus semuanya. Penulis hanya mengurus tulisannya sendiri: tidak bisa
-- membuka draft orang lain, mengatur rubrik, atau memilih headline.

-- Nama yang tampil di artikel. Tidak memuat akun pemiliknya.
create table public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  constraint authors_name check (name = btrim(name) and char_length(name) between 1 and 80)
);
alter table public.authors enable row level security;
revoke all on public.authors from public, anon, authenticated;
grant select on public.authors to anon, authenticated;
create policy "Everyone reads author names" on public.authors
for select to anon, authenticated using (true);

-- Akun mana memakai nama yang mana. Admin juga punya baris di sini.
create table private.writers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  author_id uuid not null references public.authors (id)
);
create index writers_author_id_idx on private.writers (author_id);
alter table private.writers enable row level security;
revoke all on private.writers from public, anon, authenticated;

create function private.author_id()
returns uuid
language sql stable security definer
set search_path = ''
as $$
  select author_id from private.writers where user_id = (select auth.uid());
$$;

create function private.my_profile()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'name', author.name,
    'role', case when private.is_admin() then 'admin' else 'writer' end
  )
  from private.writers writer
  join public.authors author on author.id = writer.author_id
  where writer.user_id = (select auth.uid());
$$;

-- Null untuk akun yang bukan anggota redaksi. Dipakai dashboard dan publish-site.
create function public.my_profile()
returns jsonb
language sql stable security invoker
set search_path = ''
as $$
  select private.my_profile();
$$;

-- Mendaftarkan anggota redaksi. Hanya untuk SQL Editor:
--   select private.add_writer('email@contoh.com', 'Nama Lengkap');
--   select private.add_writer('email@contoh.com', 'Nama Lengkap', as_admin => true);
create function private.add_writer(email text, name text, as_admin boolean default false)
returns void
language plpgsql security invoker
set search_path = ''
as $$
declare
  account uuid;
  author uuid;
begin
  select u.id into account from auth.users u where lower(u.email) = lower(btrim(add_writer.email));
  if account is null then
    raise exception 'Belum ada user dengan email itu di Authentication.';
  end if;
  if exists (select 1 from private.writers w where w.user_id = account) then
    raise exception 'Akun itu sudah terdaftar.';
  end if;
  insert into public.authors (name) values (btrim(add_writer.name)) returning id into author;
  insert into private.writers (user_id, author_id) values (account, author);
  if as_admin then
    insert into private.admins (user_id) values (account) on conflict do nothing;
  end if;
end;
$$;

-- Tulisan yang sudah ada milik pengelola situs.
insert into public.authors (name) values ('Syaban Ibrahim');
insert into private.writers (user_id, author_id)
select admins.user_id, authors.id from private.admins, public.authors;

alter table public.drafts add column author_id uuid references public.authors (id);
alter table public.articles add column author_id uuid references public.authors (id);
update public.drafts set author_id = (select id from public.authors);
update public.articles set author_id = (select id from public.authors);
alter table public.drafts
  alter column author_id set not null,
  alter column author_id set default private.author_id();
alter table public.articles alter column author_id set not null;
create index drafts_author_id_idx on public.drafts (author_id);
create index articles_author_id_idx on public.articles (author_id);

-- Yang tidak boleh diatur penulis dikembalikan ke nilai semula. Fungsi milik
-- database, seperti penerbitan, tidak berjalan sebagai "authenticated".
create function private.guard_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and not private.is_admin() then
    if tg_op = 'INSERT' then
      new.author_id := private.author_id();
      new.headline := false;
      new.pick := false;
    else
      new.author_id := old.author_id;
      new.headline := old.headline;
      new.pick := old.pick;
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_draft
before insert or update on public.drafts
for each row execute function private.guard_draft();

create policy "Writers use their own drafts" on public.drafts
for all to authenticated
using (author_id = (select private.author_id()))
with check (author_id = (select private.author_id()));

-- Artikel terbit hanya berubah lewat dua fungsi di bawah, bukan ditulis langsung.
drop policy "Admin adds articles" on public.articles;
drop policy "Admin changes articles" on public.articles;
revoke insert, update on public.articles from authenticated;
create policy "Writers withdraw their own articles" on public.articles
for delete to authenticated using (author_id = (select private.author_id()));

create function private.publish_article(article_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  draft public.drafts;
begin
  select * into draft from public.drafts d
  where d.id = article_id
    and (private.is_admin() or d.author_id = private.author_id())
  for update;
  if not found then
    raise exception 'draft_missing' using errcode = 'P0002';
  end if;
  if draft.headline then
    update public.articles set headline = false where headline and id <> article_id;
    update public.drafts set headline = false where headline and id <> article_id;
  end if;
  insert into public.articles
    (id, title, slug, summary, category_id, cover, content, headline, pick, author_id)
  values
    (draft.id, draft.title, draft.slug, draft.summary, draft.category_id, draft.cover,
     draft.content, draft.headline, draft.pick, draft.author_id)
  on conflict (id) do update set
    title = excluded.title, slug = excluded.slug, summary = excluded.summary,
    category_id = excluded.category_id, cover = excluded.cover, content = excluded.content,
    headline = excluded.headline, pick = excluded.pick, author_id = excluded.author_id;
end;
$$;

create or replace function public.publish_article(article_id uuid)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.publish_article(article_id);
$$;

create function private.remove_category(category_id uuid, move_to uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
#variable_conflict use_variable
begin
  if not private.is_admin() then
    raise exception 'permission denied' using errcode = '42501';
  end if;
  if (select count(*) from public.categories) <= 1 then
    raise exception 'last_category' using errcode = 'P0001';
  end if;
  if move_to is not null and move_to <> category_id then
    update public.drafts d set category_id = move_to where d.category_id = remove_category.category_id;
    update public.articles a set category_id = move_to where a.category_id = remove_category.category_id;
  end if;
  delete from public.categories c where c.id = remove_category.category_id;
end;
$$;

create or replace function public.remove_category(category_id uuid, move_to uuid default null)
returns void
language sql security invoker
set search_path = ''
as $$
  select private.remove_category(category_id, move_to);
$$;

revoke all on function
  private.author_id(), private.my_profile(), private.add_writer(text, text, boolean),
  private.guard_draft(), private.publish_article(uuid), private.remove_category(uuid, uuid),
  public.my_profile()
from public, anon, authenticated;
grant execute on function
  private.author_id(), private.my_profile(), private.publish_article(uuid),
  private.remove_category(uuid, uuid), public.my_profile()
to authenticated;

-- Penulis boleh mengunggah gambar, dan hanya melihat unggahannya sendiri.
create policy "Writers see their own images" on storage.objects
for select to authenticated
using (
  bucket_id = 'article-images'
  and (select private.author_id()) is not null
  and owner_id = (select auth.uid())::text
);
create policy "Writers add article images" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'article-images'
  and (select private.author_id()) is not null
  and private.is_picture('/gambar/' || name)
);
