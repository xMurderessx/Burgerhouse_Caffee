# Texto extraído del PDF

Fuente: [ER-CRUD.pdf](../ER-CRUD/ER-CRUD.pdf). La posición visual debe cotejarse con las imágenes.

## Página 1

HITO 4 · DEBATE 3 
UNA SOLA TRANSACCIÓN 
Referencia comparativa: Jardines del Cerro (Karen Selena Quispe Arancibia) 
BURGERHOUSE & COFFEE 
Vadit Sabrina Soux Vargas · Repositorio: github.com/xMurderessx/react-app   01 / 15 
INFORME TÉCNICO / DECISIÓN APLICADA 
BurgerHouse 
& Coffee 
Hito4 · Debate 3 
Control de pedidos, consistencia de importes y 
autorización por titularidad. 
LÍNEAS + TOTAL 
Vadit Sabrina Soux Vargas 

![Página 1](imagenes/pagina-001.png)

## Página 2

HITO 4 · DEBATE 3 
El análisis se centra en BurgerHouse; Jardines del Cerro se usa como referente y contrapunto. 
BURGERHOUSE & COFFEE 
Objetivo y referente 
MismocriteriodelinformedeKaren:riesgo→decisión→verificación → caso límite. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   02 / 15 
Jardines del Cerro   BurgerHouse & Coffee 
Sirve como metodología para documentar el estado 
inicial y la evidencia de una prueba. 
SuDebate 3estudiaelformulario de solicitudes y el 
cambio de servicio. 
El ejemplo distingue una mejora de interfaz 
existente de seguridad de backend pendiente. 
Verticalslice: menú→carrito→ resumen → 
confirmación de demostración. 
Decisión: control de titularidad y actualización 
atómica de líneas + total. 
Riesgo futuro: un navegador intenta cambiar dueño, 
estado o total de un pedido. 

![Página 2](imagenes/pagina-002.png)

## Página 3

01 
HITO 4 · DEBATE 3 
02   03   04 
BURGERHOUSE & COFFEE 
Vertical slice seleccionado 
Elegir producto   Ajustar cantidad 
Implementado   actualmente   en   React;   no   equivale   a   una   API   real   de   pedidos. 
Calcular importes   Solo demostración 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   03 / 15 
MENÚ   CARRITO   RESUMEN   CONFIRMACIÓN →   →   → 
Alcance observado 
En src/App.jsxsemantieneel carrito en React, se persiste en localStorage y se calcula el subtotal por suma de líneas. 
src/components/Overlays.jsx muestra el carrito, el envío y el total; la pantalla de confirmación indica que no se cobra ni 
se envía un pedido real. 

![Página 3](imagenes/pagina-003.png)

## Página 4

HITO 4 · DEBATE 3 
RIESGO PREVISTO · No es una vulnerabilidad ya comprobada 
BURGERHOUSE & COFFEE 
Riesgo inicial y consecuencia 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   04 / 15 
RIESGO: CONFIAR EN EL NAVEGADOR   CONSECUENCIA 
Autorizar una operación solo por conocer el 
identificador del pedido. 
Aceptar un cliente_id enviado por el navegador sin 
comprobar la sesión. 
Permitir modificar total, precio_aplicado o estado en 
una petición del cliente. 
Pedido con propietario o importe alterado. 
Lectura o modificación de pedidos de otra 
persona. 
Inconsistencia entre líneas y total; posible pérdida 
económica. 

![Página 4](imagenes/pagina-004.png)

## Página 5

HITO 4 · DEBATE 3   BURGERHOUSE & COFFEE 
Mejora existente en React 
Al modificar el carrito, React actualiza su estado y vuelve a calcular los 
importes visibles. 
Carrito   coherente   en   pantalla:   cambio   de   cantidad,   recálculo   y   estado   local. 
Sí: existe lógica local para cantidades y 
subtotal. 
No: no verifica identidad real, propiedad del 
pedido ni transacciones en base de datos. 
Sí: se informa claramente que el checkout es 
demostrativo. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   05 / 15 
Código revisado   Qué demuestra / qué NO 
totalPantalla = subtotal + envío 
si cantidadNueva <= 0: quitar línea 
subtotal = Σ(precio × cantidad) 
// Simplificación de la lógica observada 
cantidadNueva = cantidad + delta 

![Página 5](imagenes/pagina-005.png)

## Página 6

HITO 4 · DEBATE 3 
1 × Bs 30 + 2 × Bs 12 
Subtotal Bs 54 + Bs 15 
P1: 1 → 2 
Quitar P2 (2 unidades) 
Quitar P1 
Carrito vacío, envío Bs 0 
Subtotal Bs 54 
Total Bs 69 
Subtotal Bs 84 
Subtotal Bs 60 
0 líneas 
Total Bs 0 
PRUEBA UNITARIA AISLADA · NO ES PRUEBA DEL SITIO NI DE LA API 
BURGERHOUSE & COFFEE 
Prueba aislada ejecutada 
Estado inicial 
Con envío 
Cambiar cantidad 
Eliminar una línea 
Vaciar carrito 
Total final 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   06 / 15 
Resultadosobtenidos · 6/6comprobaciones correctas 

![Página 6](imagenes/pagina-006.png)

## Página 7

id_cliente · PK 
identidad autenticada 
HITO 4 · DEBATE 3 
id_pedido · PK 
cliente_id · FK 
fecha_hora 
estado 
total (servidor) 
id_detalle   ·   PK
pedido_id   ·   FK
producto_id · FK
cantidad
precio_aplicado 
id_producto · PK 
nombre 
precio_catálogo 
BURGERHOUSE & COFFEE 
Modelo de datos corregido 
CLIENTE   PEDIDO 
Retroalimentación:   separar   detalle_pedido   del   pedido   y   conservar   precio   aplicado. 
LÍNEA DE PEDIDO   PRODUCTO 
Invariante: Total del pedido = Σ (cantidad × precio_aplicado). El precio aplicado se guarda por línea; el cliente no envía ni modifica el 
total. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   07 / 15 
1 → N   1 → N   N ← 1 

![Página 7](imagenes/pagina-007.png)

## Página 8

HITO 4 · DEBATE 3 
01 
02 
03 
04 
05 
↓ 
↓ 
↓ 
↓ 
Control necesario en base de datos: transacción + bloqueo/condición de estado para evitar carreras. 
BURGERHOUSE & COFFEE 
Decisión técnica: actualización atómica 
AUTORIZAR 
CONFIRMAR 
ACTUALIZAR 
AUTENTICAR 
RECALCULAR   Σ de las líneas vigentes 
Pedido propio y pendiente 
La sesión define cliente_id 
Cantidad válida en la línea 
COMMIT; si falla: ROLLBACK 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   08 / 15 

![Página 8](imagenes/pagina-008.png)

## Página 9

Crear pedido 
Consultar pedido 
Modificar cantidades 
Borrado físico (DELETE) 
Actualizar estado (cancelar) 
HITO 4 · DEBATE 3 
Cancelar asigna estado = cancelado y conserva el registro. No se permite cancelar un pedido entregado o ya cancelado. 
Solo propios 
NO permitido 
Permitido con sesión 
Solo propio y pendiente 
Solo propio y pendiente 
Según rol 
Según función 
Según rol y estado 
NO permitido en flujo habitual 
Pendiente; preparación según política 
BURGERHOUSE & COFFEE 
Matriz de permisos y cancelación 
OPERACIÓN   CLIENTE (DUEÑO)   PERSONAL AUTORIZADO 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   09 / 15 

![Página 9](imagenes/pagina-009.png)

## Página 10

HITO 4 · DEBATE 3 
Los valores ilustran la prueba; no son precios del menú real. 
BURGERHOUSE & COFFEE 
Registro inicial de pruebas A / B 
Estado 
Línea L-1 
Línea L-2 
Propietario 
Total guardado 
A 
Bs 54 
1 × Bs 30 
2 × Bs 12 
pendiente 
P-101 | dueño=A | pendiente 
L-1=(1,30) | L-2=(2,12) | total=54 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   10 / 15 
Pedido P-101 · Cliente A   Huella de estado inicial 
Antes decadaintento, registraren la base de datos el 
pedido completo y sus líneas (propietario, estado, 
cantidades, precios y total). 

![Página 10](imagenes/pagina-010.png)

## Página 11

HITO 4 · DEBATE 3 
Rechazo; pedido + líneas iguales 
Rechazo; pedido + líneas iguales 
Rechazo; cantidades + total iguales 
Acceso rechazado; cero datos divulgados 
T02 
T03 
T04 
Evidencia exigida: snapshot ANTES = snapshot DESPUÉS en toda operación denegada. 
BURGERHOUSE & COFFEE 
Pruebas negativas: estado intacto 
B intenta cambiar L-1 
A cambia total o propietario 
A edita cantidad ya en preparación 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   11 / 15 
Resultados esperados · Aún no ejecutadosenlaAPI 
T01   B consulta P-101 de A 

![Página 11](imagenes/pagina-011.png)

## Página 12

HITO 4 · DEBATE 3   BURGERHOUSE & COFFEE 
Caso válido: A modifica un pedido pendiente 
Resultado esperado: la transacción actualiza L-1 y Pedido.total = 84 al mismo tiempo. No debe existir un estado intermedio persistido con 
L-1 = 2 y total = 54. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   12 / 15 
TOTAL = Bs 54 
ANTES · Pedido P-101 
Cliente A · pendiente 
TOTAL = Bs 84 
DESPUÉS · Cantidad L-1 = 2 
Cliente A · pendiente 
L-1: 
L-2: 
1 × Bs 30 = Bs 30 
2 × Bs 12 = Bs 24 
L-1: 
L-2: 
2 × Bs 30 = Bs 60 
2 × Bs 12 = Bs 24 
→ 

![Página 12](imagenes/pagina-012.png)

## Página 13

HITO 4 · DEBATE 3 
1 
2 
3 
4 
BURGERHOUSE & COFFEE 
Caso límite para el debate 
A lee: pedido pendiente. 
A envía cambio de cantidad. 
Recepción cambia a preparación. 
La API debe volver a validar el estado. 
¿Qué   pasa   si   el   pedido   entra   en   preparación   mientras   A   cambia   una   cantidad? 
Si preparación se guarda primero, el cambio de A se 
rechaza: no varía ninguna línea ni el total. 
Se serializan las operaciones mediante transacción y 
control de concurrencia. 
Si A confirma primero, líneas y total se guardan juntos; 
después puede pasar a preparación. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   13 / 15 
Escenario concurrente   Comportamiento seguro 

![Página 13](imagenes/pagina-013.png)

## Página 14

NTW · PARALELO P1 · HITO 4 · DEBATE 3 
Evidencia: estado anterior, acción y resultado visible. 
BURGERHOUSE & COFFEE 
Aporte de Jardines del Cerro 
Su informe distingue control de interfaz de la 
autorización de solicitudes que todavía requiere 
backend. 
La regla transferible es mantener datos dependientes 
coherentes y comprobar permisos por operación. 
Su formulario limpia personas y horario cuando cambia 
el servicio; así evita combinaciones anteriores.   Karen:   tu   mejora   evita   conservar   opciones   de   otro   servicio.
Como prueba adicional, sugiero cambiar restaurante → piscina
→   restaurante   y   verificar   que   las   selecciones   antiguas   no
reaparezcan. Para las futuras consultas, comprobaría también
que un visitante no pueda leer una solicitud ajena conociendo
su UUID. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   14 / 15 
Lección del caso de Karen   Comentario / caso límite a Karen 

![Página 14](imagenes/pagina-014.png)

## Página 15

HITO 4 · DEBATE 3 
Repositorio: github.com/xMurderessx/react-app   Web: xmurderessx.github.io/react-app/ 
BURGERHOUSE & COFFEE 
Evidencia, límites y conclusión 
Prueba de lógica aislada: 6/6 aserciones correctas. 
Carrito React con cantidades, subtotal y total visual. 
Confirmación de pedido explícitamente demostrativa. 
API, base de datos y autenticación real. 
Transacción atómica de línea + total y control de 
concurrencia. 
Pruebas con cuentas A/B y capturas antes / después. 
Conclusión: la interfaz ya recalcula importes, pero la seguridad del pedido depende del servidor. La decisión propuesta protege la 
titularidad y garantiza que un cambio permitido actualice líneas + total de forma indivisible. 
Modelo y controles: propuesta académica · No hay API de pedidos operativa verificada   15 / 15 
CONFIRMADO EN REVISIÓN DE CÓDIGO   PENDIENTE DE IMPLEMENTAR / PROBAR 

![Página 15](imagenes/pagina-015.png)
