-- Verba: rubrik, draft, dan artikel terbit.
-- Draft dan artikel terbit sengaja dipisah. Aturan akses Postgres bekerja per
-- baris, jadi bila keduanya satu tabel, suntingan yang belum terbit ikut terbaca.

-- Skema ini tidak dilayani oleh API.
create schema private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- Diisi manual lewat SQL. Tidak ada jalan dari situs untuk menambah admin.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated;

create function private.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from private.admins where user_id = (select auth.uid()));
$$;

-- Dipakai dashboard dan Edge Function untuk menanyakan hal yang sama lewat API.
create function public.is_admin()
returns boolean
language sql stable security invoker
set search_path = ''
as $$
  select private.is_admin();
$$;

-- Pemeriksa isi. Pasangannya di situs: src/lib/safe-url.ts dan ArticleContent.tsx.

create function private.is_safe_link(link text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select link is not null
    and char_length(link) <= 2000
    and strpos(link, chr(92)) = 0
    and link !~ '[[:cntrl:]]'
    and (link ~* '^(https?://|mailto:|tel:)' or link ~ '^#' or link ~ '^/($|[^/])');
$$;

create function private.is_picture(src text)
returns boolean
language sql immutable
set search_path = ''
as $$
  select coalesce(src ~ '^/gambar/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(webp|jpg|png)$', false);
$$;

create function private.is_valid_cover(cover jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select cover is null or coalesce(
    jsonb_typeof(cover) = 'object'
    and private.is_picture(cover ->> 'src')
    and jsonb_typeof(cover -> 'width') = 'number'
    and jsonb_typeof(cover -> 'height') = 'number'
    and char_length(cover ->> 'alt') <= 300
    and char_length(cover ->> 'caption') <= 300, false);
$$;

create function private.is_valid_node(node jsonb, depth integer default 0)
returns boolean
language plpgsql immutable
set search_path = ''
as $$
declare
  kind text := node ->> 'type';
  mark jsonb;
  child jsonb;
begin
  if depth > 20 or jsonb_typeof(node) is distinct from 'object' or kind is null then
    return false;
  end if;
  if (kind = 'doc') <> (depth = 0) or kind not in (
    'doc', 'text', 'paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList',
    'listItem', 'codeBlock', 'hardBreak', 'image'
  ) then
    return false;
  end if;
  if kind = 'text' and jsonb_typeof(node -> 'text') is distinct from 'string' then
    return false;
  end if;
  if kind = 'image' and not private.is_picture(node -> 'attrs' ->> 'src') then
    return false;
  end if;

  if node ? 'marks' then
    if jsonb_typeof(node -> 'marks') <> 'array' then
      return false;
    end if;
    for mark in select value from jsonb_array_elements(node -> 'marks') loop
      if coalesce(mark ->> 'type', '') not in ('bold', 'italic', 'code', 'link') then
        return false;
      end if;
      if mark ->> 'type' = 'link'
        and not private.is_safe_link(mark -> 'attrs' ->> 'href') then
        return false;
      end if;
    end loop;
  end if;

  if node ? 'content' then
    if jsonb_typeof(node -> 'content') <> 'array' then
      return false;
    end if;
    for child in select value from jsonb_array_elements(node -> 'content') loop
      if not private.is_valid_node(child, depth + 1) then
        return false;
      end if;
    end loop;
  end if;
  return true;
end;
$$;

-- Hanya admin yang menulis ke tabel, jadi hanya login yang perlu menjalankannya.
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on all functions in schema private to authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  position integer not null default 0,
  constraint categories_name check (name = btrim(name) and char_length(name) between 1 and 40),
  constraint categories_slug check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100
  )
);
create unique index categories_name_key on public.categories (lower(name));

-- Draft boleh belum lengkap, jadi yang dibatasi hanya bentuk dan ukurannya.
create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  slug text not null default '',
  summary text not null default '',
  category_id uuid references public.categories (id),
  cover jsonb,
  content jsonb not null default '{"type": "doc", "content": []}',
  headline boolean not null default false,
  pick boolean not null default false,
  edited_at timestamptz not null default now(),
  constraint drafts_title check (char_length(title) <= 200),
  constraint drafts_slug check (char_length(slug) <= 100),
  constraint drafts_summary check (char_length(summary) <= 500),
  constraint drafts_cover check (private.is_valid_cover(cover)),
  constraint drafts_content check (
    jsonb_typeof(content) = 'object' and octet_length(content::text) <= 500000
  )
);
create index drafts_category_id_idx on public.drafts (category_id);

create table public.articles (
  id uuid primary key references public.drafts (id) on delete cascade,
  title text not null,
  slug text not null unique,
  summary text not null,
  category_id uuid not null references public.categories (id),
  cover jsonb,
  content jsonb not null,
  headline boolean not null,
  pick boolean not null,
  published_at timestamptz not null default now(),
  constraint articles_title check (char_length(btrim(title)) between 1 and 200),
  constraint articles_slug check (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100
  ),
  constraint articles_summary check (char_length(summary) <= 500),
  constraint articles_cover check (private.is_valid_cover(cover)),
  constraint articles_content check (
    octet_length(content::text) <= 500000 and private.is_valid_node(content)
  )
);
create index articles_category_id_idx on public.articles (category_id);
create index articles_published_at_idx on public.articles (published_at desc);
-- Situs hanya punya satu headline.
create unique index articles_one_headline on public.articles (headline) where headline;

create function private.touch_draft()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.edited_at := now();
  return new;
end;
$$;
revoke all on function private.touch_draft() from public, anon, authenticated;

create trigger touch_draft
before update of title, slug, summary, cover, content on public.drafts
for each row execute function private.touch_draft();

alter table public.categories enable row level security;
alter table public.drafts enable row level security;
alter table public.articles enable row level security;

revoke all on public.categories, public.drafts, public.articles from public, anon, authenticated;
grant select on public.categories, public.articles to anon, authenticated;
grant insert, update, delete on public.categories, public.articles to authenticated;
grant select, insert, update, delete on public.drafts to authenticated;

create policy "Everyone reads categories" on public.categories
for select to anon, authenticated using (true);
create policy "Admin adds categories" on public.categories
for insert to authenticated with check ((select private.is_admin()));
create policy "Admin changes categories" on public.categories
for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admin removes categories" on public.categories
for delete to authenticated using ((select private.is_admin()));

create policy "Everyone reads published articles" on public.articles
for select to anon, authenticated using (true);
create policy "Admin adds articles" on public.articles
for insert to authenticated with check ((select private.is_admin()));
create policy "Admin changes articles" on public.articles
for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admin removes articles" on public.articles
for delete to authenticated using ((select private.is_admin()));

create policy "Only admin uses drafts" on public.drafts
for all to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

-- Menyalin draft menjadi versi yang dilihat pembaca, dalam satu langkah.
create function public.publish_article(article_id uuid)
returns void
language plpgsql security invoker
set search_path = ''
as $$
declare
  draft public.drafts;
begin
  select * into draft from public.drafts where id = article_id for update;
  if not found then
    raise exception 'draft_missing' using errcode = 'P0002';
  end if;
  if draft.headline then
    update public.articles set headline = false where headline and id <> article_id;
    update public.drafts set headline = false where headline and id <> article_id;
  end if;
  insert into public.articles
    (id, title, slug, summary, category_id, cover, content, headline, pick)
  values
    (draft.id, draft.title, draft.slug, draft.summary, draft.category_id, draft.cover,
     draft.content, draft.headline, draft.pick)
  on conflict (id) do update set
    title = excluded.title, slug = excluded.slug, summary = excluded.summary,
    category_id = excluded.category_id, cover = excluded.cover, content = excluded.content,
    headline = excluded.headline, pick = excluded.pick;
end;
$$;

-- Menghapus rubrik setelah artikelnya dipindahkan.
create function public.remove_category(category_id uuid, move_to uuid default null)
returns void
language plpgsql security invoker
set search_path = ''
as $$
#variable_conflict use_variable
begin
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

revoke all on function public.publish_article(uuid) from public, anon;
revoke all on function public.remove_category(uuid, uuid) from public, anon;
grant execute on function public.publish_article(uuid) to authenticated;
grant execute on function public.remove_category(uuid, uuid) to authenticated;

insert into public.categories (name, slug, position) values
  ('Opini', 'opini', 0),
  ('Teknologi', 'teknologi', 1),
  ('Sains', 'sains', 2),
  ('Ekonomi', 'ekonomi', 3);

-- Gambar artikel. Siapa saja boleh melihat, hanya admin yang boleh menyimpan.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('article-images', 'article-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']);

create policy "Admin sees article images" on storage.objects
for select to authenticated
using (bucket_id = 'article-images' and (select private.is_admin()));
create policy "Admin adds article images" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'article-images'
  and (select private.is_admin())
  and private.is_picture('/gambar/' || name)
);
create policy "Admin removes article images" on storage.objects
for delete to authenticated
using (bucket_id = 'article-images' and (select private.is_admin()));
