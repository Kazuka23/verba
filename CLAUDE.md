# Verba Syaban

## Security rules

Data lives in its own Supabase project, `verba` (`olpkvvumubwexbrgjxxn`). These rules are enforced in `supabase/migrations` and checked by `supabase/tests/access.sql`:

- Store drafts and published versions in separate tables. Visitors must never be able to read a draft, including unpublished edits to a live article.
- Enable RLS on every table and revoke default grants. Visitors only read published articles, categories, and author names. Admins write everything. Writers only read and change their own articles, and cannot set headline, pick, author, or categories.
- Identify admins and writers by user ID in private tables (`private.admins`, `private.writers`). Readers never have accounts. Never use `user_metadata`, and never rely on hiding the page in the frontend.
- Published articles change only through `publish_article` and `remove_category`, never through direct writes.
- Text formats are stored as names (for example `color: red`), never as raw CSS. Keep `src/lib/formats.ts` and `private.is_known_format` in step.
- Validate article content, slugs, and lengths in the database, not only in the editor.
- Storage: public read, admin and writer upload, JPG/PNG/WebP only, no SVG, with a size limit.
- Never commit `secret` or `service_role` keys. This repo is public.
- Never touch the `portfolio-syaban` Supabase project. It belongs to another site.
- The Cloudflare Deploy Hook URL is a secret. It lives only in the Supabase secret `PAGES_DEPLOY_HOOK`.
