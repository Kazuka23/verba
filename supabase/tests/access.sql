-- Menguji aturan akses sebagai admin, penulis, user biasa, dan pengunjung.
-- Jalankan di SQL Editor project "verba". Hasilnya selalu tampil sebagai galat:
-- "HASIL: semua lulus" berarti baik, dan galat itu yang membatalkan semua data uji.
do $test$
declare
  admin uuid := gen_random_uuid(); writer uuid := gen_random_uuid(); other uuid := gen_random_uuid();
  a uuid; b uuid; w uuid; cat uuid; n int; old_drafts int; old_articles int; msg text := '';
  good jsonb := '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Halo","marks":[{"type":"link","attrs":{"href":"https://contoh.com"}}]}]}]}';
  styled jsonb := '{"type":"doc","attrs":{"font":"classic"},"content":[{"type":"paragraph","attrs":{"align":"justify","spacing":null},"content":[{"type":"text","text":"x","marks":[{"type":"color","attrs":{"name":"red"}},{"type":"highlight","attrs":{"name":"yellow"}},{"type":"size","attrs":{"name":"large"}},{"type":"underline"},{"type":"strike"}]}]},{"type":"horizontalRule"}]}';
  bad jsonb;
begin
  insert into auth.users(id, email) values
    (admin, 'admin@akses.test'), (writer, 'penulis@akses.test'), (other, 'lain@akses.test');
  perform private.add_writer('admin@akses.test', 'Admin Uji', true);
  perform private.add_writer('Penulis@akses.test', 'Penulis Uji');
  -- Tulisan yang sudah ada tidak ikut dihitung.
  select count(*) into old_drafts from public.drafts;
  select count(*) into old_articles from public.articles;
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

  update public.drafts set content=styled where id=b; perform public.publish_article(b);
  assert (select content from public.articles where id=b)=styled, 'format baru diterima';

  -- isi berbahaya ditolak saat terbit
  foreach bad in array array[
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"javascript:alert(1)"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"/\\evil.example"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link","attrs":{"href":"//evil.example"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"link"}]}]}]}',
    '{"type":"doc","content":[{"type":"image","attrs":{"src":"https://evil.example/a.png"}}]}',
    '{"type":"doc","content":[{"type":"image"}]}',
    '{"type":"doc","attrs":{"font":"url(//evil.example)"},"content":[]}',
    '{"type":"doc","content":[{"type":"paragraph","attrs":{"align":"justify;x"}}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"color","attrs":{"name":"#fff"}}]}]}]}',
    '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"x","marks":[{"type":"size","attrs":{"name":["large"]}}]}]}]}',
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
  begin update public.articles set title='x' where id=a; msg:=msg||' LOLOS tulis artikel langsung'; exception when insufficient_privilege then null; end;
  begin perform private.add_writer('lain@akses.test','X',true); msg:=msg||' LOLOS add_writer'; exception when insufficient_privilege then null; end;
  begin insert into private.admins values (other); msg:=msg||' LOLOS tambah admin'; exception when insufficient_privilege then null; end;
  begin perform public.remove_category(cat); msg:=msg||' LOLOS rubrik terpakai'; exception when foreign_key_violation then null; end;
  perform public.remove_category(cat, (select id from public.categories where slug='sains'));
  select count(*) into n from public.articles x join public.categories c on c.id=x.category_id where c.slug='sains' and x.id in (a, b); assert n=2, 'artikel dipindah';
  reset role;

  -- PENULIS
  perform set_config('request.jwt.claims', json_build_object('sub',writer,'role','authenticated')::text, true);
  set local role authenticated;
  assert not public.is_admin(), 'penulis bukan admin';
  assert public.my_profile() = '{"name":"Penulis Uji","role":"writer"}', 'profil penulis';
  select count(*) into n from public.drafts; assert n=0, 'draft admin tak terlihat penulis';
  insert into public.drafts(title,slug,category_id,content,headline,pick,author_id)
    values ('W','w',(select id from public.categories where slug='sains'),good,true,true,
      (select id from public.authors where name='Admin Uji')) returning id into w;
  assert (select not headline and not pick from public.drafts where id=w), 'penulis tak bisa memilih headline';
  assert (select x.name from public.drafts d join public.authors x on x.id=d.author_id where d.id=w)='Penulis Uji', 'penulis tak bisa memakai nama lain';
  update public.drafts set headline=true, author_id=(select id from public.authors where name='Admin Uji') where id=w;
  assert (select not headline from public.drafts where id=w), 'headline tetap';
  assert (select x.name from public.drafts d join public.authors x on x.id=d.author_id where d.id=w)='Penulis Uji', 'nama tetap';
  perform public.publish_article(w);
  assert (select x.name from public.articles y join public.authors x on x.id=y.author_id where y.id=w)='Penulis Uji', 'terbit atas nama penulis';
  update public.drafts set title='bobol' where id=a; get diagnostics n=row_count; assert n=0, 'penulis ubah draft admin';
  delete from public.drafts where id=a; get diagnostics n=row_count; assert n=0, 'penulis hapus draft admin';
  delete from public.articles where id=a; get diagnostics n=row_count; assert n=0, 'penulis tarik artikel admin';
  begin update public.articles set title='x' where id=w; msg:=msg||' LOLOS penulis tulis artikel langsung'; exception when insufficient_privilege then null; end;
  begin perform public.publish_article(a); msg:=msg||' LOLOS penulis terbitkan draft admin'; exception when no_data_found then null; end;
  begin insert into public.categories(name,slug) values('X','x'); msg:=msg||' LOLOS penulis tambah rubrik'; exception when insufficient_privilege then null; end;
  begin perform public.remove_category((select id from public.categories where slug='ekonomi')); msg:=msg||' LOLOS penulis hapus rubrik'; exception when insufficient_privilege then null; end;
  begin update public.authors set name='X' where name='Penulis Uji'; msg:=msg||' LOLOS penulis ganti nama'; exception when insufficient_privilege then null; end;
  insert into storage.objects(bucket_id,name) values('article-images', gen_random_uuid()||'.webp');
  begin insert into storage.objects(bucket_id,name) values('article-images', 'jahat.svg'); msg:=msg||' LOLOS svg'; exception when insufficient_privilege then null; end;
  reset role;

  -- Admin menjadikan tulisan penulis headline, lalu penulis memperbaruinya.
  perform set_config('request.jwt.claims', json_build_object('sub',admin,'role','authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.drafts; assert n=old_drafts+3, 'admin melihat semua draft';
  update public.drafts set headline=true where id=w; perform public.publish_article(w);
  assert (select x.name from public.articles y join public.authors x on x.id=y.author_id where y.id=w)='Penulis Uji', 'nama tetap setelah disunting admin';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub',writer,'role','authenticated')::text, true);
  set local role authenticated;
  update public.drafts set title='W2', headline=false where id=w; perform public.publish_article(w);
  assert (select headline and title='W2' from public.articles where id=w), 'headline pilihan admin bertahan';
  delete from public.articles where id=w; get diagnostics n=row_count; assert n=1, 'penulis menarik artikelnya';
  reset role;

  -- USER BIASA
  perform set_config('request.jwt.claims', json_build_object('sub',other,'role','authenticated','user_metadata',json_build_object('is_admin',true))::text, true);
  set local role authenticated;
  assert not public.is_admin(), 'bukan admin';
  assert public.my_profile() is null, 'bukan anggota redaksi';
  select count(*) into n from public.drafts; assert n=0, 'draft tak terlihat user biasa';
  select count(*) into n from public.articles; assert n=old_articles+2, 'artikel terbit terbaca';
  begin insert into public.drafts(title) values('x'); msg:=msg||' LOLOS insert draft'; exception when insufficient_privilege then null; end;
  begin insert into public.categories(name,slug) values('X','x'); msg:=msg||' LOLOS insert rubrik'; exception when insufficient_privilege then null; end;
  begin update public.articles set title='bobol' where id=a; msg:=msg||' LOLOS update artikel'; exception when insufficient_privilege then null; end;
  delete from public.articles where id=a; get diagnostics n=row_count; assert n=0, 'hapus artikel';
  begin perform public.publish_article(a); msg:=msg||' LOLOS publish'; exception when no_data_found then null; end;
  begin insert into storage.objects(bucket_id,name) values('article-images', gen_random_uuid()||'.webp'); msg:=msg||' LOLOS unggah'; exception when insufficient_privilege then null; end;
  reset role;

  -- PENGUNJUNG
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  select count(*) into n from public.articles; assert n=old_articles+2, 'pengunjung baca artikel';
  begin perform 1 from public.drafts; msg:=msg||' LOLOS baca draft'; exception when insufficient_privilege then null; end;
  begin delete from public.articles where id=a; msg:=msg||' LOLOS hapus'; exception when insufficient_privilege then null; end;
  begin insert into public.categories(name,slug) values('X','x'); msg:=msg||' LOLOS rubrik anon'; exception when insufficient_privilege then null; end;
  begin perform public.publish_article(a); msg:=msg||' LOLOS publish anon'; exception when insufficient_privilege then null; end;
  begin perform public.is_admin(); msg:=msg||' LOLOS is_admin anon'; exception when insufficient_privilege then null; end;
  begin perform public.my_profile(); msg:=msg||' LOLOS my_profile anon'; exception when insufficient_privilege then null; end;
  begin perform private.is_admin(); msg:=msg||' LOLOS private anon'; exception when insufficient_privilege then null; end;
  begin insert into storage.objects(bucket_id,name) values('article-images', gen_random_uuid()||'.webp'); msg:=msg||' LOLOS unggah anon'; exception when insufficient_privilege then null; end;
  reset role;
  raise exception 'HASIL:%', case when msg='' then ' semua lulus' else msg end;
end $test$;
