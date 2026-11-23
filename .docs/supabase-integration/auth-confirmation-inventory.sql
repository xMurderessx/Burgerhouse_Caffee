-- Solo lectura; no devuelve correos, contraseñas ni tokens.
select jsonb_build_object(
 'confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
 'pending', (select count(*) from auth.users where email_confirmed_at is null),
 'accounts', (select jsonb_agg(jsonb_build_object('id',id,'email_confirmed',email_confirmed_at is not null) order by created_at) from auth.users)
) as inventory;
