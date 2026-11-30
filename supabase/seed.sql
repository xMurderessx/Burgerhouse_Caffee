-- Catálogo derivado de portada/detalle y data/catalogo-recuperado.json (fuente Git documentada).
-- Ejecutar tras las migraciones. No reemplaza precios existentes.
insert into public.producto(nombre, precio_catalogo, descripcion, imagen, categoria) values
('Doble Cheese Burger', 45.00, 'Doble carne de res artesanal, doble queso cheddar fundido, lechuga fresca, tomate y nuestra salsa secreta.', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80', 'hamburguesa'),
('Hamburguesa Clásica', 35.00, 'Carne de res 100% a la parrilla, queso americano, lechuga, tomate, cebolla morada y pepinillos.', 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=600&q=80', 'hamburguesa'),
('Bacon BBQ Burger', 48.00, 'Carne de res, crujiente tocino ahumado, aros de cebolla empanizados, queso cheddar y abundante salsa BBQ.', 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?auto=format&fit=crop&w=600&q=80', 'hamburguesa'),
('Veggie Burger', 38.00, 'Medallón de garbanzos y lentejas, palta fresca, espinaca, tomate y mayonesa vegana en pan artesanal.', 'https://images.unsplash.com/photo-1525059696034-4967a8e1dca2?auto=format&fit=crop&w=600&q=80', 'hamburguesa'),
('Chicken Crispy', 40.00, 'Pechuga de pollo frita extracrujiente, ensalada de col, pepinillos dulces y mayonesa picante.', 'https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?auto=format&fit=crop&w=600&q=80', 'hamburguesa'),
('Combo Bacon BBQ', 62.00, 'Incluye Bacon BBQ Burger + Papas Fritas medianas + Gaseosa helada de 500ml.', 'https://images.unsplash.com/photo-1551782450-17144efb9c50?auto=format&fit=crop&w=600&q=80', 'combo'),
('Combo Doble Cheese', 58.00, 'Incluye Doble Cheese Burger + Papas grandes con cheddar + Bebida a elección.', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd', 'combo'),
('Teriyaki Burger', 44.00, 'Carne de res marinada, piña asada, queso mozzarella, lechuga y glaseado dulce teriyaki.', 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90', 'hamburguesa'),
('Doble Queso', 5.00, 'Doble Queso', 'assets/product-placeholder.svg', 'extra'),
('Tocino Adicional', 8.00, 'Tocino Adicional', 'assets/product-placeholder.svg', 'extra'),
('Carne Extra', 12.00, 'Carne Extra', 'assets/product-placeholder.svg', 'extra'),
('The Haus Double', 90.00, 'Doble carne de res jugosa, queso cheddar americano derretido, lechuga fresca, rodajas de tomate maduro y nuestra inconfundible salsa secreta en un pan brioche tostado.', 'assets/images/the-haus-double.jpg', 'hamburguesa'),
('Bacon', 10.00, 'Bacon', 'assets/product-placeholder.svg', 'extra'),
('Aguacate', 8.00, 'Aguacate', 'assets/product-placeholder.svg', 'extra'),
('Artisanal Latte', 30.00, 'Espresso de origen único con leche vaporizada y arte latte.', 'https://images.unsplash.com/photo-1541167760496-1628856ab772?q=80&w=400', 'bebida'),
('Cold Brew', 28.00, 'Café infusionado en frío durante 12 horas para un sabor suave y potente.', 'https://images.unsplash.com/photo-1517701604599-bb29b565090c?q=80&w=400', 'bebida'),
('Coca-Cola', 15.00, 'Refresco clásico de cola.', 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?q=80&w=400', 'bebida'),
('Jugo Natural', 20.00, 'Jugo de naranja o maracuyá recién exprimido.', 'https://images.unsplash.com/photo-1613478223719-2ab802602423?q=80&w=400', 'bebida'),
('Curly Fries', 35.00, 'Papas fritas en espiral, crujientes y perfectamente sazonadas.', 'https://images.unsplash.com/photo-1576107232684-1279f390859f?q=80&w=400', 'acompanamiento'),
('Onion Rings', 30.00, 'Crujientes aros de cebolla con salsa especial.', 'https://images.unsplash.com/photo-1639024471283-03518883512d?q=80&w=400', 'acompanamiento'),
('Ensalada César', 45.00, 'Lechuga romana, crutones, queso parmesano y aderezo César.', 'https://images.unsplash.com/photo-1540420773420-3366772f4999?q=80&w=400', 'acompanamiento')
on conflict (nombre) do nothing;
