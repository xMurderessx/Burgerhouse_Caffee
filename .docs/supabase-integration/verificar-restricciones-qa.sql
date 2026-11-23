begin;
do $qa$ declare n integer:=0; begin
  begin insert into public.cliente values(gen_random_uuid()); raise exception 'Se aceptó cliente sin Auth'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.personal values(gen_random_uuid()); raise exception 'Se aceptó personal sin Auth'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.pedido(cliente_id,costo_envio,direccion,metodo_entrega,metodo_pago,request_id) values(gen_random_uuid(),15,'QA', 'delivery','cash',gen_random_uuid()); raise exception 'Se aceptó pedido sin cliente'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values(gen_random_uuid(),'5691a29d-2148-4a9d-a417-de7f2d93980b',1,45); raise exception 'Se aceptó detalle sin pedido'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values('2e3b2600-dcdf-4830-9fca-e9d8dcc550aa',gen_random_uuid(),1,45); raise exception 'Se aceptó detalle sin producto'; exception when foreign_key_violation then n:=n+1; end;
  begin insert into public.detalle_pedido(pedido_id,producto_id,cantidad,precio_aplicado) values('2e3b2600-dcdf-4830-9fca-e9d8dcc550aa','5691a29d-2148-4a9d-a417-de7f2d93980b',0,45); raise exception 'Se aceptó cantidad cero'; exception when check_violation then n:=n+1; end;
  begin insert into public.cliente values('20f96f36-560e-44e5-be93-cc5ecfbac477'); raise exception 'Se aceptó cliente duplicado'; exception when unique_violation then n:=n+1; end;
  begin insert into public.personal values('0a9cf07c-296b-4788-8ef8-6f0c1bda60d9'); raise exception 'Se aceptó personal duplicado'; exception when unique_violation then n:=n+1; end;
  begin insert into public.producto(id_producto,nombre,precio_catalogo) values('5691a29d-2148-4a9d-a417-de7f2d93980b','QA PK f4352dc4-718f-4431-ab41-7a0d2d6d5e79',1); raise exception 'Se aceptó producto con PK duplicada'; exception when unique_violation then n:=n+1; end;
  if n<>9 then raise exception 'Comprobaciones incompletas'; end if;
end $qa$;
rollback;