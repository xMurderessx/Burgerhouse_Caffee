-- Fuentes: portada y detalle actuales + https://github.com/xMurderessx/Burgerhouse_Caffee/blob/be92d0293bafa150368250b70b61fe6db28b9876/app.js
-- No reemplaza precios de productos ya existentes.
begin;
alter table public.producto add column descripcion text;
alter table public.producto add column imagen text;
alter table public.producto add column categoria text check(categoria in ('hamburguesa','combo','bebida','acompanamiento','extra'));
alter table public.producto add column disponible boolean not null default true;
insert into public.producto(nombre,precio_catalogo) values('Artisanal Latte',30.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Cold Brew',28.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Coca-Cola',15.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Jugo Natural',20.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Curly Fries',35.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Onion Rings',30.00) on conflict(nombre) do nothing;
insert into public.producto(nombre,precio_catalogo) values('Ensalada César',45.00) on conflict(nombre) do nothing;
update public.producto set descripcion='Espresso de origen único con leche vaporizada y arte latte.',imagen='https://images.unsplash.com/photo-1541167760496-1628856ab772?q=80&w=400',categoria='bebida' where nombre='Artisanal Latte';
update public.producto set descripcion='Café infusionado en frío durante 12 horas para un sabor suave y potente.',imagen='https://images.unsplash.com/photo-1517701604599-bb29b565090c?q=80&w=400',categoria='bebida' where nombre='Cold Brew';
update public.producto set descripcion='Refresco clásico de cola.',imagen='https://images.unsplash.com/photo-1622483767028-3f66f32aef97?q=80&w=400',categoria='bebida' where nombre='Coca-Cola';
update public.producto set descripcion='Jugo de naranja o maracuyá recién exprimido.',imagen='https://images.unsplash.com/photo-1613478223719-2ab802602423?q=80&w=400',categoria='bebida' where nombre='Jugo Natural';
update public.producto set descripcion='Papas fritas en espiral, crujientes y perfectamente sazonadas.',imagen='https://images.unsplash.com/photo-1576107232684-1279f390859f?q=80&w=400',categoria='acompanamiento' where nombre='Curly Fries';
update public.producto set descripcion='Crujientes aros de cebolla con salsa especial.',imagen='https://images.unsplash.com/photo-1639024471283-03518883512d?q=80&w=400',categoria='acompanamiento' where nombre='Onion Rings';
update public.producto set descripcion='Lechuga romana, crutones, queso parmesano y aderezo César.',imagen='https://images.unsplash.com/photo-1540420773420-3366772f4999?q=80&w=400',categoria='acompanamiento' where nombre='Ensalada César';
update public.producto set descripcion='Doble carne de res artesanal, doble queso cheddar fundido, lechuga fresca, tomate y nuestra salsa secreta.',imagen='https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',categoria='hamburguesa' where nombre='Doble Cheese Burger';
update public.producto set descripcion='Carne de res 100% a la parrilla, queso americano, lechuga, tomate, cebolla morada y pepinillos.',imagen='https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=600&q=80',categoria='hamburguesa' where nombre='Hamburguesa Clásica';
update public.producto set descripcion='Carne de res, crujiente tocino ahumado, aros de cebolla empanizados, queso cheddar y abundante salsa BBQ.',imagen='https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80',categoria='hamburguesa' where nombre='Bacon BBQ Burger';
update public.producto set descripcion='Medallón de garbanzos y lentejas, palta fresca, espinaca, tomate y mayonesa vegana en pan artesanal.',imagen='https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80',categoria='hamburguesa' where nombre='Veggie Burger';
update public.producto set descripcion='Pechuga de pollo frita extracrujiente, ensalada de col, pepinillos dulces y mayonesa picante.',imagen='https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=600&q=80',categoria='hamburguesa' where nombre='Chicken Crispy';
update public.producto set descripcion='Incluye Bacon BBQ Burger + Papas Fritas medianas + Gaseosa helada de 500ml.',imagen='https://images.unsplash.com/photo-1551782450-17144efb9c50?auto=format&fit=crop&w=600&q=80',categoria='combo' where nombre='Combo Bacon BBQ';
update public.producto set descripcion='Incluye Doble Cheese Burger + Papas grandes con cheddar + Bebida a elección.',imagen='https://images.unsplash.com/photo-1568901346375-23c9450c58cd',categoria='combo' where nombre='Combo Doble Cheese';
update public.producto set descripcion='Carne de res marinada, piña asada, queso mozzarella, lechuga y glaseado dulce teriyaki.',imagen='https://images.unsplash.com/photo-1586190848861-99aa4a171e90',categoria='hamburguesa' where nombre='Teriyaki Burger';
update public.producto set descripcion='Doble carne de res jugosa, queso cheddar americano derretido, lechuga fresca, rodajas de tomate maduro y nuestra inconfundible salsa secreta en un pan brioche tostado.',imagen='assets/images/the-haus-double.jpg',categoria='hamburguesa' where nombre='The Haus Double';
update public.producto set descripcion=nombre,imagen='assets/product-placeholder.svg',categoria='extra' where nombre='Doble Queso';
update public.producto set descripcion=nombre,imagen='assets/product-placeholder.svg',categoria='extra' where nombre='Tocino Adicional';
update public.producto set descripcion=nombre,imagen='assets/product-placeholder.svg',categoria='extra' where nombre='Carne Extra';
update public.producto set descripcion=nombre,imagen='assets/product-placeholder.svg',categoria='extra' where nombre='Bacon';
update public.producto set descripcion=nombre,imagen='assets/product-placeholder.svg',categoria='extra' where nombre='Aguacate';
alter table public.producto alter column categoria set not null;

create or replace function public.validar_cantidad_acumulada()
returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform 1 from public.pedido where id_pedido=new.pedido_id for update;
  if TG_OP='INSERT' and not exists(select 1 from public.producto where id_producto=new.producto_id and disponible) then
    raise exception 'Producto no disponible';
  end if;
  if new.cantidad + coalesce((select sum(cantidad) from public.detalle_pedido
    where pedido_id=new.pedido_id and producto_id=new.producto_id and id_detalle<>new.id_detalle),0) > 100 then
    raise exception 'Máximo 100 unidades por producto, sumando sus personalizaciones';
  end if;
  return new;
end $$;
revoke all on function public.validar_cantidad_acumulada() from public,anon,authenticated;
commit;
