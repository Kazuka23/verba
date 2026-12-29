-- Menambah pilihan rata kanan kiri.
create or replace function private.is_known_format(attrs jsonb, names text[])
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
      ('align', array['center', 'right', 'justify']),
      ('spacing', array['tight', 'loose']),
      ('font', array['classic', 'modern'])
    ) known (name, options) on known.name = given.key
    where given.key = any (names)
      and given.value <> 'null'
      and (jsonb_typeof(given.value) <> 'string' or not (given.value #>> '{}') = any (known.options))
  );
$$;
