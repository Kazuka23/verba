-- Format baru di editor: warna, stabilo, ukuran, letak, jarak baris, dan huruf.
-- Artikel hanya menyimpan nama pilihannya. Daftarnya sama dengan src/lib/formats.ts.
create function private.is_known_format(attrs jsonb, names text[])
returns boolean
language sql immutable
set search_path = ''
as $$
  select not exists (
    select 1
    from jsonb_each(case when jsonb_typeof(attrs) = 'object' then attrs else '{}' end) given
    left join (values
      ('color', array['red', 'orange', 'green', 'blue', 'gray']),
      ('highlight', array['yellow', 'green', 'blue', 'pink']),
      ('size', array['small', 'large']),
      ('align', array['center', 'right']),
      ('spacing', array['tight', 'loose']),
      ('font', array['classic', 'modern'])
    ) known (name, options) on known.name = given.key
    where given.key = any (names)
      and given.value <> 'null'
      and (jsonb_typeof(given.value) <> 'string' or not (given.value #>> '{}') = any (known.options))
  );
$$;
revoke all on function private.is_known_format(jsonb, text[]) from public, anon, authenticated;

create or replace function private.is_valid_node(node jsonb, depth integer default 0)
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
    'listItem', 'codeBlock', 'hardBreak', 'horizontalRule', 'image'
  ) then
    return false;
  end if;
  if kind = 'text' and jsonb_typeof(node -> 'text') is distinct from 'string' then
    return false;
  end if;
  if kind = 'image' and not private.is_picture(node -> 'attrs' ->> 'src') then
    return false;
  end if;

  if not private.is_known_format(node -> 'attrs', array['align', 'spacing', 'font']) then
    return false;
  end if;

  if node ? 'marks' then
    if jsonb_typeof(node -> 'marks') <> 'array' then
      return false;
    end if;
    for mark in select value from jsonb_array_elements(node -> 'marks') loop
      if coalesce(mark ->> 'type', '') not in (
        'bold', 'italic', 'underline', 'strike', 'code', 'link', 'color', 'highlight', 'size'
      ) then
        return false;
      end if;
      if mark ->> 'type' = 'link'
        and not private.is_safe_link(mark -> 'attrs' ->> 'href') then
        return false;
      end if;
      if mark ->> 'type' in ('color', 'highlight', 'size') and not private.is_known_format(
        jsonb_build_object(mark ->> 'type', mark -> 'attrs' -> 'name'), array[mark ->> 'type']
      ) then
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
