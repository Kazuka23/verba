# Verba Syaban

## Security rules

Data lives in its own Supabase project, `verba` (`olpkvvumubwexbrgjxxn`). These rules are enforced in `supabase/migrations` and checked by `supabase/tests/access.sql`:

- Store drafts and published versions in separate tables. Visitors must never be able to read a draft, including unpublished edits to a live article.
- Enable RLS on every table and revoke default grants. Visitors only read published articles and categories. Only the admin writes.
- Identify the admin by user ID in a private table. Never use `user_metadata`, and never rely on hiding the page in the frontend.
- Validate article content, slugs, and lengths in the database, not only in the editor.
- Storage: public read, admin write, JPG/PNG/WebP only, no SVG, with a size limit.
- Never commit `secret` or `service_role` keys. This repo is public.
- Never touch the `portfolio-syaban` Supabase project. It belongs to another site.
- The Cloudflare Deploy Hook URL is a secret. It lives only in the Supabase secret `PAGES_DEPLOY_HOOK`.
