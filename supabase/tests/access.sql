-- Menguji aturan akses sebagai admin, user biasa, dan pengunjung.
-- Jalankan di SQL Editor project "verba". Hasilnya selalu tampil sebagai galat:
-- "HASIL: semua lulus" berarti baik, dan galat itu yang membatalkan semua data uji.
do $test$
declare
  admin uuid := gen_random_uuid(); other uuid := gen_random_uuid();
  a uuid; b uuid; cat uuid; n int; msg text := '';
  good jsonb := '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Halo","marks":[{"type":"link","attrs":{"href":"https://contoh.com"}}]}]}]}';
  bad jsonb;
begin
  insert into auth.users(id) values (admin),(other);
  insert into private.admins values (admin);
  select id into cat from public.categories where slug='opini';

  -- ADMIN
  perform set_config('request.jwt.claims', json_build_object('sub',admin,'role','authenticated')::text, true);
  set local role authenticated;
  assert public.is_admin(), 'admin dikenali';
  insert into public.drafts(title,slug,category_id,content,headline) values ('A','a',cat,good,true) returning id into a;
  insert into public.drafts(title,slug,category_id,content,headline) values ('B','b',cat,good,true) returning id into b;
  perform public.publish_article(a); perform public.publish_article(b);
  select count(*) into n from public.articles where headline; assert n=1, 'satu headline';
  update public.drafts set title='RAHASIA' where id=a;
  assert (select title from public.articles where id=a)='A', 'suntingan tidak bocor';

  -- isi berbahaya ditolak saat terbit
  foreach bad in array array[
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"javascript:alert(1)"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"/\\evil.example"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"//evil.example"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link"}]}]}]}',
    '{"type":"doc","content":[{"type":"image","attrs":{"src":"https://evil.example/a.png"}}]}',
    '{"type":"doc","content":[{"type":"image"}]}',
    '{"type":"doc","content":[{"type":"iframe"}]}', '{"type":"doc","content":{}}', '{"type":"text","text":"x"}', '{}'
  ]::jsonb[] loop
    begin
      update public.drafts set content=bad where id=a; perform public.publish_article(a);
      msg := msg || ' LOLOS:' || bad::text;
    exception when check_violation then null; end;
  end loop;
  begin update public.drafts set cover='{"src":"https://x.y/a.png","width":1,"height":1,"alt":"","caption":""}' where id=a; msg:=msg||' LOLOS cover'; exception when check_violation then null; end;
  begin update public.drafts set slug='../x' where id=b; perform public.publish_article(b); msg:=msg||' LOLOS slug'; exception when check_violation then null; end;
  begin update public.drafts set slug='a' where id=b; perform public.publish_article(b); msg:=msg||' LOLOS slug ganda'; exception when unique_violation then null; end;
  begin insert into private.admins values (other); msg:=msg||' LOLOS tambah admin'; exception when insufficient_privilege then null; end;
  begin perform public.remove_category(cat); msg:=msg||' LOLOS rubrik terpakai'; exception when foreign_key_violation then null; end;
  perform public.remove_category(cat, (select id from public.categories where slug='sains'));
  select count(*) into n from public.articles x join public.categories c on c.id=x.category_id where c.slug='sains'; assert n=2, 'artikel dipindah';
  reset role;

  -- USER BIASA
  perform set_config('request.jwt.claims', json_build_object('sub',other,'role','authenticated','user_metadata',json_build_object('is_admin',true))::text, true);
  set local role authenticated;
  assert not public.is_admin(), 'bukan admin';
  select count(*) into n from public.drafts; assert n=0, 'draft tak terlihat user biasa';
  select count(*) into n from public.articles; assert n=2, 'artikel terbit terbaca';
  begin insert into public.drafts(title) values('x'); msg:=msg||' LOLOS insert draft'; exception when insufficient_privilege then null; end;
  begin insert into public.categories(name,slug) values('X','x'); msg:=msg||' LOLOS insert rubrik'; exception when insufficient_privilege then null; end;
  update public.articles set title='bobol'; get diagnostics n=row_count; assert n=0, 'update artikel';
  delete from public.articles; get diagnostics n=row_count; assert n=0, 'hapus artikel';
  begin perform public.publish_article(a); msg:=msg||' LOLOS publish'; exception when no_data_found then null; end;
  begin insert into storage.objects(bucket_id,name) values('article-images', gen_random_uuid()||'.webp'); msg:=msg||' LOLOS unggah'; exception when insufficient_privilege then null; end;
  reset role;

  -- PENGUNJUNG
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into n from public.articles; assert n=2, 'pengunjung baca artikel';
  begin perform 1 from public.drafts; msg:=msg||' LOLOS baca draft'; exception when insufficient_privilege then null; end;
  begin delete from public.articles; msg:=msg||' LOLOS hapus'; exception when insufficient_privilege then null; end;
  begin insert into public.categories(name,slug) values('X','x'); msg:=msg||' LOLOS rubrik anon'; exception when insufficient_privilege then null; end;
  begin perform public.publish_article(a); msg:=msg||' LOLOS publish anon'; exception when insufficient_privilege then null; end;
  begin perform public.is_admin(); msg:=msg||' LOLOS is_admin anon'; exception when insufficient_privilege then null; end;
  begin perform private.is_admin(); msg:=msg||' LOLOS private anon'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects(bucket_id,name) values('article-images', gen_random_uuid()||'.webp'); msg:=msg||' LOLOS unggah anon'; exception when insufficient_privilege then null; end;
  reset role;
  raise exception 'HASIL:%', case when msg='' then ' semua lulus' else msg end;
end $test$;
