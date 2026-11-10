-- Grant backend service_role full DML access on public tables,
-- and allow read-only public catalog lookup for active categories & areas.

GRANT USAGE ON SCHEMA public TO service_role, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT ON public.categories, public.areas TO anon, authenticated;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT TO anon, authenticated USING (active = 1);
CREATE POLICY "Public read areas" ON public.areas FOR SELECT TO anon, authenticated USING (active = 1);
