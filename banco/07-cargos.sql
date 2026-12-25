-- Cargos novos. Rode sozinho e antes do 08: o Postgres só aceita usar um perfil depois que ele foi gravado.
alter type public.perfil add value if not exists 'gestor_comercial';
alter type public.perfil add value if not exists 'trafego';
alter type public.perfil add value if not exists 'estrategista';
alter type public.perfil add value if not exists 'consultor';
