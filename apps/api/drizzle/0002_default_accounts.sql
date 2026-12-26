-- New users get a default account at sign-up. Users who registered before that
-- and never created one could not record transactions, so give them the same
-- account. Users who have any account, even an archived one, are left as they are.
INSERT INTO "accounts" ("user_id", "name", "type")
SELECT "users"."id", 'Checking account', 'checking'
FROM "users"
WHERE NOT EXISTS (SELECT 1 FROM "accounts" WHERE "accounts"."user_id" = "users"."id");
