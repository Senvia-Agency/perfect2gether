-- Total Link: copia dos dados do PHC CS da Totallink (clientes, contratos, reclamacoes, angariacoes, fidelizacoes).
-- Tabelas proprias do Total Link (prefixo tl_), separadas das tabelas do P2G. So leitura para utilizadores com acesso ao Total Link.
create or replace function public.tl_phc_access() returns boolean language sql stable security definer set search_path to 'public' as $$
  select public.p2g_mfa_ok() and (
    auth.role() = 'service_role'
    or public.has_role(auth.uid(), 'super_admin'::app_role)
    or exists (select 1 from organization_members m join organization_profiles p on p.id = m.profile_id
               where m.user_id = auth.uid() and m.is_active and 'total_link' = any(p.systems)))
$$;

create table if not exists public.tl_phc_contratos (
  "u_contratosstamp" text primary key,
  "no" numeric,
  "nome" text,
  "ninterno" numeric,
  "ncontrato" text,
  "ncont" text,
  "vendedor" numeric,
  "vendnm" text,
  "sfid" text,
  "tipocont" text,
  "rinicial" numeric,
  "rfinal" numeric,
  "pinicial" numeric,
  "pfinal" numeric,
  "prazo" numeric,
  "statusc" text,
  "statusb" text,
  "obsc" text,
  "datac" timestamp,
  "obsb" text,
  "portab" text,
  "envequip" text,
  "nifnovo" boolean,
  "totalr" numeric,
  "ano" numeric,
  "equipenv" text,
  "ciclo" text,
  "datasb" timestamp,
  "utilstatb" text,
  "nutilstatb" numeric,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  "contoa" boolean,
  "oaativoop" boolean,
  "portped" text,
  "cav1" numeric,
  "datainst" timestamp,
  "horainst" text,
  "dataportab" timestamp,
  "horaportab" text,
  "responsbo" text,
  "contci" boolean,
  "ciativoop" boolean,
  "pendentesb" boolean,
  "equipent" boolean,
  "idsubextra" boolean,
  "iddowng" boolean,
  "iddescaqui" boolean,
  "idoutros" boolean,
  "enviocart" boolean,
  "instconcl" boolean,
  "portabconcl" boolean,
  "segmento" text,
  "penaliz" numeric,
  "felect" text,
  "markflag" text,
  "cicloentr" text,
  "anoentr" numeric,
  "integracao" text,
  "rgu" numeric,
  "nfamiliasi" numeric,
  "nfamiliasf" numeric,
  "pendentesrep" boolean,
  "nalarmes" numeric,
  "debitodir" text,
  "carteira" text,
  "datasla" timestamp,
  "cicloprev" text,
  "anoprev" numeric,
  "semanaent" numeric,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_contratos enable row level security;
create policy tl_phc_contratos_read on public.tl_phc_contratos for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_contratos is 'Copia do PHC CS Totallink (tabela u_contratos).';

create table if not exists public.tl_phc_reclamacoes (
  "u_reclamclstamp" text primary key,
  "vendedor" numeric,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  "vendnm" text,
  "datar" timestamp,
  "dataa" timestamp,
  "no" numeric,
  "nome" text,
  "ncont" text,
  "nprocess" text,
  "problema" text,
  "status" text,
  "datac" timestamp,
  "resolucao" text,
  "assunto" text,
  "subassunto" text,
  "csucesso" text,
  "nreclamcl" numeric,
  "statusprop" text,
  "valorprop" numeric,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_reclamacoes enable row level security;
create policy tl_phc_reclamacoes_read on public.tl_phc_reclamacoes for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_reclamacoes is 'Copia do PHC CS Totallink (tabela u_reclamcl).';

create table if not exists public.tl_phc_angariacoes (
  "stamp" text primary key,
  "bostamp" text,
  "dtactivacao" timestamp,
  "tipocliente" text,
  "tipoaccao" text,
  "meactual" numeric,
  "tarifario" text,
  "mefinal" numeric,
  "mevariacao" numeric,
  "estado" text,
  "quant" numeric,
  "pontos" numeric,
  "penalizacoes" numeric,
  "totpontos" numeric,
  "pontospendentes" numeric,
  "pontosrecusados" numeric,
  "impactopermanencia" text,
  "valorsubsidiacao" numeric,
  "subsidiacaodada" numeric,
  "valorpagocl" numeric,
  "portabilidade" text,
  "ed" numeric,
  "idupload" text,
  "idaow" text,
  "nifsnovos" text,
  "dtenviooriginais" timestamp,
  "obs" text,
  "fixomovel" text,
  "tsubsidiacao" numeric,
  "ciclo" text,
  "penalizacoest" numeric,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_angariacoes enable row level security;
create policy tl_phc_angariacoes_read on public.tl_phc_angariacoes for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_angariacoes is 'Copia do PHC CS Totallink (tabela CTR_Angariacao).';

create table if not exists public.tl_phc_fidelizacoes (
  "stamp" text primary key,
  "bostamp" text,
  "nconta" text,
  "ptstotais" numeric,
  "ptssubsidiados" numeric,
  "ptsclttrocados" numeric,
  "ptstransferidos" numeric,
  "nmodulosfidelizados" numeric,
  "aumentopermanencia" numeric,
  "cltselegiveis" text,
  "mesesfpermanencia" numeric,
  "referencia" text,
  "equipamento" text,
  "entregadirecta" text,
  "vendacruzada" text,
  "activacoes" numeric,
  "nupload" text,
  "dtenviooriginais" timestamp,
  "estado" text,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_fidelizacoes enable row level security;
create policy tl_phc_fidelizacoes_read on public.tl_phc_fidelizacoes for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_fidelizacoes is 'Copia do PHC CS Totallink (tabela CTR_Fidelizacao).';

create table if not exists public.tl_phc_estados_contrato (
  "u_statuscstamp" text primary key,
  "tipo" text,
  "descricao" text,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_estados_contrato enable row level security;
create policy tl_phc_estados_contrato_read on public.tl_phc_estados_contrato for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_estados_contrato is 'Copia do PHC CS Totallink (tabela u_statusc).';

create table if not exists public.tl_phc_tipos_contrato (
  "u_tcontratosstamp" text primary key,
  "ordem" numeric,
  "descricao" text,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_tipos_contrato enable row level security;
create policy tl_phc_tipos_contrato_read on public.tl_phc_tipos_contrato for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_tipos_contrato is 'Copia do PHC CS Totallink (tabela u_tcontratos).';

create table if not exists public.tl_phc_tipos_reclamacao (
  "u_tpreclstamp" text primary key,
  "no" numeric,
  "assunto" text,
  "sassunto" text,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_tipos_reclamacao enable row level security;
create policy tl_phc_tipos_reclamacao_read on public.tl_phc_tipos_reclamacao for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_tipos_reclamacao is 'Copia do PHC CS Totallink (tabela u_tprecl).';

create table if not exists public.tl_phc_ciclos (
  "u_ciclosstamp" text primary key,
  "cliclo" numeric,
  "datai" timestamp,
  "dataf" timestamp,
  "ano" numeric,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_ciclos enable row level security;
create policy tl_phc_ciclos_read on public.tl_phc_ciclos for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_ciclos is 'Copia do PHC CS Totallink (tabela u_ciclos).';

create table if not exists public.tl_phc_tpcontrato (
  "tpcontratostamp" text primary key,
  "tpcontrato" text,
  "codcontrato" numeric,
  "numcontrato" numeric,
  "diasavisoprev" numeric,
  "diasavisoint" numeric,
  "duracao" numeric,
  "codlupds" numeric,
  "ousrinis" text,
  "ousrdata" timestamp,
  "ousrhora" text,
  "usrinis" text,
  "usrdata" timestamp,
  "usrhora" text,
  "marcada" boolean,
  "codigoc" text,
  "dataactual" timestamp,
  "horaactual" text,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_tpcontrato enable row level security;
create policy tl_phc_tpcontrato_read on public.tl_phc_tpcontrato for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_tpcontrato is 'Copia do PHC CS Totallink (tabela tpcontrato).';

create table if not exists public.tl_phc_clientes (
  "clstamp" text primary key,
  "nome" text,
  "no" numeric,
  "estab" numeric,
  "vendnm" text,
  "ncont" text,
  "nome2" text,
  "fax" text,
  "telefone" text,
  "contacto" text,
  "morada" text,
  "local" text,
  "codpost" text,
  "zona" text,
  "tipo" text,
  "vendedor" numeric,
  "obs" text,
  "pais" numeric,
  "particular" boolean,
  "c1tele" text,
  "c1func" text,
  "c2tele" text,
  "c2tacto" text,
  "c3tele" text,
  "c3tacto" text,
  "segmento" text,
  "email" text,
  "tlmvl" text,
  "site" text,
  "classe" text,
  "inactivo" boolean,
  "area" text,
  "u_cae" text,
  "u_dtfinf" timestamp,
  "u_dtfinfc" timestamp,
  "u_dtimpcb" timestamp,
  "u_dtinif" timestamp,
  "u_nmesesf" numeric,
  "u_nmodequi" numeric,
  "u_nmodulos" numeric,
  "u_nrponto" numeric,
  "u_retencao" text,
  "ousrdata" timestamp,
  "usrdata" timestamp,
  "u_codcrc" text,
  "u_dircom" text,
  "c1email" text,
  "c2email" text,
  "c3email" text,
  "distrito" text,
  "iban" text,
  "u_notas" text,
  "u_datacrc" timestamp,
  "u_responsa" text,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_clientes enable row level security;
create policy tl_phc_clientes_read on public.tl_phc_clientes for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_clientes is 'Copia do PHC CS Totallink (tabela cl).';

create table if not exists public.tl_phc_dossiers (
  "bostamp" text primary key,
  "ndos" numeric,
  "nmdos" text,
  "obrano" numeric,
  "dataobra" timestamp,
  "no" numeric,
  "estab" numeric,
  "nome" text,
  "vendedor" numeric,
  "vendnm" text,
  "obs" text,
  "fechada" boolean,
  "datafecho" timestamp,
  "ousrdata" timestamp,
  "usrdata" timestamp,
  imported_at timestamptz not null default now()
);
alter table public.tl_phc_dossiers enable row level security;
create policy tl_phc_dossiers_read on public.tl_phc_dossiers for select to authenticated using (public.tl_phc_access());
comment on table public.tl_phc_dossiers is 'Copia do PHC CS Totallink (tabela bo).';

create index if not exists tl_phc_contratos_no_idx on public.tl_phc_contratos(no);
create index if not exists tl_phc_reclamacoes_no_idx on public.tl_phc_reclamacoes(no);
create index if not exists tl_phc_clientes_no_idx on public.tl_phc_clientes(no);
create index if not exists tl_phc_clientes_ncont_idx on public.tl_phc_clientes(ncont);
