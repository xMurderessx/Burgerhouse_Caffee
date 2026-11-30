import assert from 'node:assert/strict';
import { vincularItem, lineasCarrito, normalizarCarrito } from '../lib/cart-products.js';
const products = [
  { id_producto: 'a', nombre: 'Burger', precio_catalogo: 35 },
  { id_producto: 'b', nombre: 'Queso', precio_catalogo: 5 },
];
const item = vincularItem({ title: 'Burger (+ Queso)', price: 0.01, quantity: 2 }, products);
assert.deepEqual(item.productIds, ['a', 'b']);
assert.equal(item.price, 40);
const renamed = products.map(product => ({ ...product, nombre: product.nombre + ' nuevo' }));
assert.equal(vincularItem(item, renamed).title, 'Burger nuevo (+ Queso nuevo)');
assert.deepEqual(lineasCarrito([{ ...item, title: 'Nombre alterado', price: 0.01 }], renamed), [
  { producto_id: 'a', cantidad: 2 }, { producto_id: 'b', cantidad: 2 },
]);
assert.throws(() => lineasCarrito([{ title: 'Burger', quantity: 1 }], products), /vincular/);
assert.throws(() => lineasCarrito([{ ...item, quantity: -1 }], products), /cantidad/);
assert.throws(() => lineasCarrito([{ ...item, quantity: 51 }, { ...item, quantity: 50 }], products), /100/);
assert.throws(() => lineasCarrito([item], products.slice(1)), /disponible/);
console.log('Carrito: UUID persistentes, cambio de nombre, precios, borrador antiguo y cantidades verificados.');
const customProducts=[...products,{id_producto:'h',nombre:'The Haus Double',precio_catalogo:90}];
const plain=vincularItem({title:'The Haus Double',quantity:60},customProducts);
const custom=vincularItem({title:'The Haus Double',quantity:40,personalizaciones:['sin_cebolla']},customProducts);
assert.match(custom.title,/Sin cebolla/);
assert.equal(custom.price,plain.price);
assert.equal(lineasCarrito([plain,custom],customProducts).length,2);
assert.throws(()=>lineasCarrito([plain,{...custom,quantity:41}],customProducts),/100/);
assert.equal(normalizarCarrito([{...plain,quantity:101}],customProducts)[0].quantity,100);
assert.equal(normalizarCarrito([plain,{...custom,quantity:80}],customProducts)[1].quantity,40);
assert.throws(()=>vincularItem({...custom,personalizaciones:['inventado']},customProducts),/Personalización/);
console.log('Variantes: personalización, precio sin cambios, límite acumulado y reparación de borradores verificados.');
