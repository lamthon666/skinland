# Security remediation required before deployment

The current working tree contains only a sanitized database schema. Historical commits may still contain removed SQL exports and an old SteamAnalyst API key.

Before publishing or deploying:

1. Revoke the exposed SteamAnalyst key and create a replacement.
2. Rotate `SESSION_SECRET`, `ENCRYPTION_KEY`, `SEPAY_WEBHOOK_TOKEN`, database credentials, and any credentials that were ever stored with the leaked database exports.
3. Store replacements only in the deployment platform's secret manager; use `backend/.env.example` as the variable list.
4. Rewrite Git history to remove `data_export.sql`, `data_export_v2.sql`, historical user data in `skinland_db.sql`, and the exposed key. Coordinate this with collaborators because it requires a force-push and fresh clones.
5. Verify the rewritten repository with a secret scanner before making it public.

Do not restore the deleted database exports. Generate demo fixtures with synthetic identities and payment data instead.
