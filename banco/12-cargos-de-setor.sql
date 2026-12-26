-- Sócio, supervisor, CS, social media e treinador. Rode sozinho e antes do 13: o Postgres só aceita usar um perfil depois que ele foi gravado.
alter type public.perfil add value if not exists 'socio';
alter type public.perfil add value if not exists 'supervisor';
alter type public.perfil add value if not exists 'cs';
alter type public.perfil add value if not exists 'social_media';
alter type public.perfil add value if not exists 'treinador';
