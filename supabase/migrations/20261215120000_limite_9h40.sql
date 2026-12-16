-- JORNADA-42H: limite padrão de segurança de 9h40 (580 minutos).
-- Esta migration deve ser aplicada manualmente pelo responsável pelo Supabase.

alter table public.profiles
  alter column limite_minutos set default 580;

update public.profiles
set limite_minutos = 580
where limite_minutos = 600;
