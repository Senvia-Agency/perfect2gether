-- A regra de acesso das tabelas tl_phc_* corria uma vez por linha (cerca de 35 s nos contratos, acima do limite de 8 s).
-- Com o (select ...) corre uma vez por consulta. Quem pode ver os dados não muda.
-- Reversão: repetir o bloco com 'using (public.tl_phc_access())'.
do $$
declare
  p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and tablename like 'tl\_phc\_%' and policyname = tablename || '_read'
  loop
    execute format('alter policy %I on public.%I using ((select public.tl_phc_access()))', p.policyname, p.tablename);
  end loop;
end $$;
