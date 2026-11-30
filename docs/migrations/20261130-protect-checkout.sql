-- Apply before releasing server-verified pricing. No historical rows are changed.
-- The application must have SUPABASE_SERVICE_ROLE_KEY configured server-side.
BEGIN;
REVOKE ALL ON TABLE public.orders, public.coupons FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.products FROM anon, authenticated;
GRANT ALL ON TABLE public.orders, public.coupons, public.products TO service_role;
COMMIT;

-- Verify: all six write permissions must be false.
SELECT role_name, table_name,
  has_table_privilege(role_name, 'public.' || table_name, 'INSERT') AS can_insert,
  has_table_privilege(role_name, 'public.' || table_name, 'UPDATE') AS can_update,
  has_table_privilege(role_name, 'public.' || table_name, 'DELETE') AS can_delete
FROM (VALUES ('anon'), ('authenticated')) AS r(role_name)
CROSS JOIN (VALUES ('orders'), ('coupons'), ('products')) AS t(table_name);
