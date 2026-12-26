-- O cargo criado pela direção. Rode sozinho e antes do 17: o Postgres só aceita usar um perfil depois que ele foi gravado.
alter type public.perfil add value if not exists 'personalizado';
