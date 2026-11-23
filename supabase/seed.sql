-- Catálogo inicial derivado de index.html y Menú/detalle-producto.html.
-- Repetible: no sobrescribe precios existentes ni duplica nombres.
insert into public.producto(nombre, precio_catalogo) values
('Doble Cheese Burger', 45.00),
('Hamburguesa Clásica', 35.00),
('Bacon BBQ Burger', 48.00),
('Veggie Burger', 38.00),
('Chicken Crispy', 40.00),
('Combo Bacon BBQ', 62.00),
('Combo Doble Cheese', 58.00),
('Teriyaki Burger', 44.00),
('Doble Queso', 5.00),
('Tocino Adicional', 8.00),
('Carne Extra', 12.00),
('The Haus Double', 90.00),
('Bacon', 10.00),
('Aguacate', 8.00)
on conflict (nombre) do nothing;
