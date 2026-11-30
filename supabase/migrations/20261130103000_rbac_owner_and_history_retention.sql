-- Commercial hardening: real owner RBAC in can_access/rpc_core, lock-free reads,
-- owner_id in clinic payload, aura_history retention (100/clinic), and request_results TTL.
-- Review and apply in staging first; never apply automatically to production.
begin;

create or replace function aura_private.can_access(p_clinic uuid, p_owner boolean default false)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
 select aura_private.account_active()
  and exists(
   select 1
   from aura_private.identity() u
   join public.aura_clinics c on c.id = p_clinic
   join public.aura_members m on m.clinic_id = c.id and m.email = u.email
   where not p_owner or c.owner_id = u.user_id
  );
$$;

create or replace function aura_private.rpc_core(p_action text, p_clinic uuid, p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
 v_uid uuid := auth.uid();
 v_email text;
 v_list jsonb;
 v_clinic public.aura_clinics%rowtype;
 v_id uuid;
 v_owner boolean;
 v_data jsonb;
 v_revision bigint;
 v_member text;
 v_role text;
begin
 if v_uid is null then raise exception 'Entre na sua conta Aura' using errcode='42501'; end if;
 select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null and not coalesce(is_anonymous, false);
 if v_email is null then raise exception 'Confirme seu e-mail antes de continuar' using errcode='42501'; end if;

 if p_action = 'create' then
  perform pg_advisory_xact_lock(hashtextextended(v_uid::text, 0));
  if (select count(*) from public.aura_clinics where owner_id = v_uid) >= (select max_clinics from aura_private.licenses where email = v_email) then
   raise exception 'Limite de clínicas por conta atingido';
  end if;
  v_data = jsonb_build_object(
   'names', jsonb_build_array('Minha profissional'),
   'percent', 100,
   'inactivePros', '[]'::jsonb,
   'patients', '[]'::jsonb,
   'appointments', '[]'::jsonb,
   'records', '[]'::jsonb,
   'products', '[]'::jsonb,
   'expenses', '[]'::jsonb
  );
  insert into public.aura_clinics(owner_id, name, data) values(v_uid, trim(p_body->>'name'), v_data) returning id into v_id;
  insert into public.aura_members(clinic_id, email, role) values(v_id, v_email, 'owner');
  return jsonb_build_object('id', v_id);
 end if;

 select coalesce(
  jsonb_agg(
   jsonb_build_object(
    'id', c.id,
    'name', c.name,
    'owner_id', c.owner_id,
    'role', case when c.owner_id = v_uid then 'owner' else coalesce(m.role, 'manager') end
   )
   order by c.updated_at desc
  ),
  '[]'::jsonb
 )
 into v_list
 from public.aura_clinics c
 join public.aura_members m on m.clinic_id = c.id and m.email = v_email
 where aura_private.can_access(c.id, false);

 if p_clinic is null or not aura_private.can_access(p_clinic, false) then
  if p_action = 'get' then p_clinic = (v_list->0->>'id')::uuid;
  else raise exception 'Clínica não autorizada' using errcode='42501';
  end if;
 end if;
 if p_clinic is null then
  return jsonb_build_object('user', v_email, 'clinics', v_list, 'data', null);
 end if;

 -- Lock row only for write operations; polling reads (get/history) never contend on FOR UPDATE.
 if p_action in ('get', 'history') then
  select * into v_clinic from public.aura_clinics where id = p_clinic;
 else
  select * into v_clinic from public.aura_clinics where id = p_clinic for update;
 end if;

 v_owner = (v_clinic.owner_id = v_uid);
 select case when v_owner then 'owner' else coalesce(m.role, 'manager') end
 into v_role
 from public.aura_members m
 where m.clinic_id = p_clinic and m.email = v_email;

 if p_action = 'get' then
  return jsonb_build_object(
   'user', v_email,
   'clinics', v_list,
   'clinic', jsonb_build_object('id', v_clinic.id, 'name', v_clinic.name, 'owner_id', v_clinic.owner_id, 'role', coalesce(v_role, 'manager')),
   'data', v_clinic.data,
   'revision', v_clinic.revision,
   'members', case when v_owner then (
    select coalesce(jsonb_agg(jsonb_build_object('email', m.email, 'role', m.role)), '[]'::jsonb)
    from public.aura_members m where m.clinic_id = p_clinic
   ) else '[]'::jsonb end
  );
 end if;

 if p_action = 'member' then
  if not v_owner then raise exception 'Somente a responsável gerencia acessos' using errcode='42501'; end if;
  v_member = lower(trim(p_body->>'email'));
  if v_member is null or v_member !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or v_member = v_email then
   raise exception 'Informe o e-mail da outra profissional';
  end if;
  if not coalesce((p_body->>'remove')::boolean, false) and not aura_private.is_licensed(v_member) then
   raise exception 'A profissional precisa de autorização de uso da Aura' using errcode='42501';
  end if;
  if coalesce((p_body->>'remove')::boolean, false) then
   delete from public.aura_members where clinic_id = p_clinic and email = v_member and role in ('owner', 'editor', 'manager');
  else
   insert into public.aura_members(clinic_id, email, role) values(p_clinic, v_member, 'manager') on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
 end if;

 if p_action = 'history' then
  if not v_owner then raise exception 'Somente a responsável consulta o histórico de backups' using errcode='42501'; end if;
  return jsonb_build_object(
   'history',
   (select coalesce(jsonb_agg(x.v), '[]'::jsonb) from (
    select jsonb_build_object('id', h.id, 'actor', h.actor, 'date', h.created_at, 'action', h.action, 'revision', h.revision) v
    from public.aura_history h
    where h.clinic_id = p_clinic
    order by h.revision desc, h.created_at desc
    limit 50
   ) x)
  );
 end if;

 v_revision = (p_body->>'revision')::bigint;
 if v_revision is null or v_revision <> v_clinic.revision then
  raise exception 'Outra pessoa atualizou a clínica. Exporte sua cópia e recarregue.' using errcode='40001';
 end if;

 if p_action = 'restore' then
  if not v_owner then raise exception 'Somente a responsável restaura backups' using errcode='42501'; end if;
  select h.data into v_data from public.aura_history h where h.id = (p_body->>'backup')::uuid and h.clinic_id = p_clinic;
  if v_data is null then raise exception 'Backup não encontrado'; end if;
 elsif p_action = 'save' then
  v_data = p_body->'data';
 else
  raise exception 'Operação inválida';
 end if;

 if v_data is null or jsonb_typeof(v_data) <> 'object'
  or jsonb_typeof(v_data->'patients') is distinct from 'array'
  or jsonb_typeof(v_data->'records') is distinct from 'array'
  or jsonb_typeof(v_data->'appointments') is distinct from 'array'
  or jsonb_typeof(v_data->'names') is distinct from 'array'
  or jsonb_array_length(v_data->'names') not between 1 and 20
  or octet_length(v_data::text) > 3000000 then
  raise exception 'Dados inválidos ou limite de tamanho excedido';
 end if;

 insert into public.aura_history(clinic_id, actor, action, data, revision)
 values(
  p_clinic,
  v_email,
  case when p_action = 'restore' then 'Restauração de backup' else left(coalesce(p_body->>'label', 'Atualização de registros'), 120) end,
  v_clinic.data,
  v_clinic.revision
 );

 -- Retain at most 100 snapshots per clinic to prevent unbounded JSONB storage growth.
 delete from public.aura_history
 where id in (
  select id from public.aura_history
  where clinic_id = p_clinic
  order by revision desc, created_at desc
  offset 100
 );

 update public.aura_clinics set data = v_data, revision = revision + 1, updated_at = now() where id = p_clinic;
 return jsonb_build_object('revision', v_clinic.revision + 1);
end;
$$;
revoke all on function aura_private.rpc_core(text, uuid, jsonb) from public, anon, authenticated;

create or replace function aura_private.rpc(p_action text, p_clinic uuid, p_body jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
 u record;
 l aura_private.licenses%rowtype;
 v jsonb;
 old_data jsonb;
 old_revision bigint;
 rid uuid;
 h text;
 cached aura_private.request_results%rowtype;
 v_admin boolean;
 delete_owner uuid;
 delete_view jsonb;
begin
 select * into u from aura_private.identity();
 if u.user_id is null then raise exception 'AURA_AUTH_REQUIRED' using errcode='42501'; end if;
 if jsonb_typeof(p_body) <> 'object' or octet_length(p_body::text) > 3000000 then
  raise exception 'Payload inválido' using errcode='22023';
 end if;
 v_admin = aura_private.is_admin();

 if p_action = 'get' then
  perform aura_private.limit_request('read', 120);
  insert into aura_private.licenses(email) values(u.email) on conflict do nothing;
  select * into l from aura_private.licenses where email = u.email;
  if not aura_private.account_active() then
   return jsonb_build_object(
    'user', u.email,
    'data', null,
    'clinics', '[]'::jsonb,
    'is_admin', v_admin,
    'access', jsonb_build_object(
     'status', case
      when l.status = 'active' and l.expires_at <= now() then 'expired'
      when l.status = 'active' and u.session_created < l.revoked_before then 'reauthenticate'
      when l.status = 'active' and exists(select 1 from auth.mfa_factors f where f.user_id = u.user_id and f.status = 'verified') and coalesce(auth.jwt()->>'aal', '') <> 'aal2' then 'mfa_required'
      else l.status
     end,
     'expires_at', l.expires_at
    )
   );
  end if;
  if p_clinic is not null and not aura_private.can_access(p_clinic, false) then
   raise exception 'Clínica não autorizada' using errcode='42501';
  end if;
  v = aura_private.rpc_core(p_action, p_clinic, p_body);
  return v || jsonb_build_object('is_admin', v_admin, 'access', jsonb_build_object('status', 'active', 'expires_at', l.expires_at));
 end if;

 if not aura_private.account_active() then raise exception 'AURA_ACCESS_DENIED' using errcode='42501'; end if;
 if p_action not in ('create', 'save', 'restore', 'member', 'history', 'export', 'delete_preview', 'delete_clinic') then
  raise exception 'Operação inválida' using errcode='22023';
 end if;
 if p_action <> 'create' and (p_clinic is null or not aura_private.can_access(p_clinic, false)) then
  raise exception 'Clínica não autorizada' using errcode='42501';
 end if;

 if p_action = 'delete_preview' then
  if not aura_private.can_access(p_clinic, true) then
   raise exception 'CLINIC_OWNER_REQUIRED' using errcode='42501';
  end if;
  perform aura_private.limit_request('read', 120);
  select jsonb_build_object(
   'id', c.id,
   'name', c.name,
   'revision', c.revision,
   'members', (select count(*) from public.aura_members m where m.clinic_id = c.id),
   'patients', jsonb_array_length(coalesce(c.data->'patients', '[]')),
   'appointments', jsonb_array_length(coalesce(c.data->'appointments', '[]')),
   'records', jsonb_array_length(coalesce(c.data->'records', '[]')),
   'products', jsonb_array_length(coalesce(c.data->'products', '[]')),
   'expenses', jsonb_array_length(coalesce(c.data->'expenses', '[]')),
   'history', (select count(*) from public.aura_history hh where hh.clinic_id = c.id)
  ) into delete_view from public.aura_clinics c where c.id = p_clinic;
  return delete_view;
 end if;

 if p_action = 'history' then
  perform aura_private.limit_request('read', 120);
  return aura_private.rpc_core(p_action, p_clinic, p_body);
 end if;

 if p_action in ('member', 'restore', 'delete_clinic') and (
  coalesce(auth.jwt()->>'aal', '') <> 'aal2'
  or not exists(select 1 from auth.mfa_factors f where f.user_id = u.user_id and f.status = 'verified')
 ) then
  raise exception 'AURA_MFA_REQUIRED' using errcode='42501';
 end if;

 perform aura_private.limit_request('write', 30);
 begin
  rid = (p_body->>'requestId')::uuid;
 exception when others then
  raise exception 'Identificador de requisição inválido' using errcode='22023';
 end;
 if rid is null then raise exception 'Identificador de requisição ausente' using errcode='22023'; end if;

 perform pg_advisory_xact_lock(hashtextextended(u.user_id::text || rid::text, 0));
 h = encode(sha256(convert_to(jsonb_build_object('action', p_action, 'clinic', p_clinic, 'body', p_body)::text, 'UTF8')), 'hex');
 select * into cached from aura_private.request_results r where r.user_id = u.user_id and r.request_id = rid;
 if found then
  if cached.body_hash <> h then raise exception 'Identificador já usado com outro conteúdo' using errcode='22023'; end if;
  return cached.response;
 end if;

 if p_action = 'delete_clinic' then
  select c.owner_id into delete_owner from public.aura_clinics c where c.id = p_clinic;
  if delete_owner is distinct from u.user_id and not v_admin then
   raise exception 'CLINIC_OWNER_REQUIRED' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(delete_owner::text, 0));
  perform 1 from public.aura_clinics c where c.id = p_clinic for update;
  if not found or not aura_private.account_active() or not aura_private.can_access(p_clinic, true) then
   raise exception 'Clínica não autorizada' using errcode='42501';
  end if;
  select jsonb_build_object(
   'id', c.id,
   'name', c.name,
   'revision', c.revision,
   'members', (select count(*) from public.aura_members m where m.clinic_id = c.id),
   'patients', jsonb_array_length(coalesce(c.data->'patients', '[]')),
   'appointments', jsonb_array_length(coalesce(c.data->'appointments', '[]')),
   'records', jsonb_array_length(coalesce(c.data->'records', '[]')),
   'products', jsonb_array_length(coalesce(c.data->'products', '[]')),
   'expenses', jsonb_array_length(coalesce(c.data->'expenses', '[]')),
   'history', (select count(*) from public.aura_history hh where hh.clinic_id = c.id)
  ) into delete_view from public.aura_clinics c where c.id = p_clinic;
  if p_body->'confirmed' is distinct from 'true'::jsonb or p_body->>'confirmation' is distinct from delete_view->>'name' then
   raise exception 'Digite o nome completo da clínica e confirme a exclusão.' using errcode='22023';
  end if;
  if p_body->'preview' is distinct from delete_view then
   raise exception 'A clínica mudou. Feche esta janela e confira novamente os dados antes de excluir.' using errcode='40001';
  end if;
  delete from public.aura_clinics where id = p_clinic;
  v = jsonb_build_object('ok', true, 'deleted', true, 'id', p_clinic);
  insert into aura_private.request_results(user_id, request_id, body_hash, response) values(u.user_id, rid, h, v);
  insert into aura_private.platform_audit(actor_id, action, target, details) values(u.user_id, 'clinic.delete', p_clinic::text, jsonb_build_object('request_id', rid, 'summary', delete_view));
  return v;
 end if;

 if p_action in ('save', 'restore') then
  select data, revision into old_data, old_revision from public.aura_clinics where id = p_clinic for update;
  if (p_body->>'revision')::bigint is distinct from old_revision then
   raise exception 'Outra profissional alterou a clínica. Exporte sua cópia e recarregue.' using errcode='40001';
  end if;
  if p_action = 'save' then
   perform aura_private.assert_state(p_body->'data', old_data);
  else
   if not aura_private.can_access(p_clinic, true) then
    raise exception 'Somente a responsável restaura backups' using errcode='42501';
   end if;
   select data into old_data from public.aura_history where clinic_id = p_clinic and id = (p_body->>'backup')::uuid;
   if old_data is null then raise exception 'Backup não encontrado' using errcode='22023'; end if;
   perform aura_private.assert_state(old_data, '{}');
  end if;
 end if;

 if p_action = 'export' then
  v = jsonb_build_object('ok', true);
 else
  v = aura_private.rpc_core(p_action, p_clinic, p_body);
 end if;

 insert into aura_private.request_results(user_id, request_id, body_hash, response) values(u.user_id, rid, h, v);
 delete from aura_private.request_results where user_id = u.user_id and created_at < now() - interval '7 days';
 insert into aura_private.platform_audit(actor_id, action, target, details) values(u.user_id, 'clinic.' || p_action, p_clinic::text, jsonb_build_object('request_id', rid, 'revision', v->'revision'));
 return v;
end;
$$;
revoke all on function aura_private.rpc(text, uuid, jsonb) from public, anon;
grant execute on function aura_private.rpc(text, uuid, jsonb) to authenticated;

commit;
