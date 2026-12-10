-- ============================================================
-- DATOS DE DEMOSTRACIÓN - techfix_db (PostgreSQL)
-- TechFix Manager - re-ejecutable: VACÍA todas las tablas y carga
-- un caso coherente (órdenes en todos los estados, facturas y
-- remitos solo de trabajos terminados, cajas con su arqueo).
-- Contraseñas: admin123 / tecnico123 / recepcion123
-- Requiere las migraciones aplicadas.
-- ============================================================

SET client_encoding = 'UTF8';

BEGIN;

TRUNCATE TABLE
  remito_items,
  remitos,
  movimientos_caja,
  factura_pagos,
  factura_items,
  facturas,
  cajas,
  orden_repuesto_detalles,
  orden_detalles,
  ordenes_servicio,
  equipos,
  usuarios,
  clientes,
  servicios,
  repuestos,
  configuracion_taller
RESTART IDENTITY CASCADE;

-- ------------------------------------------------------------
-- DATOS DEL TALLER
-- ------------------------------------------------------------
INSERT INTO configuracion_taller (id, nombre, telefono, email, direccion) VALUES
(1, 'TechFix', '1147001234', 'contacto@techfix.com', 'Av. del Libertador 1850, Vicente López');

-- ------------------------------------------------------------
-- USUARIOS
-- ------------------------------------------------------------
INSERT INTO usuarios (id, nombre, email, password_hash, rol, activo) VALUES
(1, 'Admin TechFix', 'admin@techfix.com', '$2a$11$1uPLPS9YXijKEgcCWKi4MujppnoKTGIh/Y.fwxVeTUW4emio0dtUC', 'Admin', true),
(2, 'Carlos Gomez', 'tecnico@techfix.com', '$2a$11$uMaqvpUwfPKgOj.zFV/XZO4nMhWwG0g1KBI8z00vbpC3/nx7UMhfW', 'Tecnico', true),
(3, 'Maria Lopez', 'recepcion@techfix.com', '$2a$11$Jcs81lwhP8UVkAGFJPdfN.XlBAYOzdstW2RogLM8i93sUO8fhr2ta', 'Recepcion', true);

-- ------------------------------------------------------------
-- CLIENTES
-- ------------------------------------------------------------
INSERT INTO clientes (id, nombre, apellido, telefono, email, direccion, fecha_alta) VALUES
(1, 'Juan', 'Pérez', '1155551234', 'juan.perez@gmail.com', 'Av. Corrientes 1234, CABA', '2026-08-03'),
(2, 'Lucía', 'Gómez', '1144442345', 'lucia.gomez@hotmail.com', 'Belgrano 567, Vicente López', '2026-08-11'),
(3, 'Martín', 'Rodríguez', '1133333456', 'martin.rodriguez@outlook.com', 'Av. Santa Fe 4567, CABA', '2026-08-19'),
(4, 'Ana', 'Fernández', '1122224567', 'ana.fernandez@gmail.com', 'Mendoza 890, San Isidro', '2026-09-02'),
(5, 'Pedro', 'Sánchez', '1161115678', 'pedro.sanchez@gmail.com', 'Rivadavia 2345, CABA', '2026-09-14'),
(6, 'Sofía', 'Martínez', '1158246790', 'sofia.martinez@gmail.com', 'Italia 1520, Martínez', '2026-09-28'),
(7, 'Diego', 'Romero', '1147893215', 'diego.romero@yahoo.com', 'Av. Maipú 2100, Olivos', '2026-10-06'),
(8, 'Valentina', 'Torres', '1136987412', 'valentina.torres@gmail.com', 'Lavalle 745, CABA', '2026-10-20'),
(9, 'Joaquín', 'Díaz', '1152369874', 'joaquin.diaz@outlook.com', '9 de Julio 380, San Fernando', '2026-11-04'),
(10, 'Camila', 'Álvarez', '1165478932', 'camila.alvarez@gmail.com', 'Sarmiento 1190, Tigre', '2026-11-18');

-- ------------------------------------------------------------
-- EQUIPOS (IMEI único; las notebooks no tienen)
-- ------------------------------------------------------------
INSERT INTO equipos (id, cliente_id, tipo, marca, modelo, imei, descripcion) VALUES
(1, 1, 'Smartphone', 'Samsung', 'Galaxy A54', '356938035643809', 'Color negro, con funda'),
(2, 2, 'Notebook', 'Dell', 'Inspiron 15', NULL, 'Incluye cargador'),
(3, 3, 'Smartphone', 'Apple', 'iPhone 11', '353918056789012', 'Color blanco'),
(4, 4, 'Smartphone', 'Samsung', 'Galaxy S21', '356938035643817', 'Color gris'),
(5, 3, 'Notebook', 'Lenovo', 'IdeaPad 3', NULL, 'Sin cargador'),
(6, 4, 'Tablet', 'Samsung', 'Galaxy Tab A8', '351756061523998', 'Con teclado externo'),
(7, 5, 'Notebook', 'HP', 'Pavilion 14', NULL, 'Incluye cargador y mochila'),
(8, 6, 'Smartphone', 'Motorola', 'Moto G73', '358240051234567', 'Color azul'),
(9, 7, 'Smartphone', 'Xiaomi', 'Redmi Note 12', '861234052345678', 'Pantalla con protector'),
(10, 8, 'Smartphone', 'Apple', 'iPhone 13', '352099001761481', 'Color rojo'),
(11, 9, 'Notebook', 'Asus', 'VivoBook 15', NULL, 'Teclado en español'),
(12, 10, 'Smartphone', 'Samsung', 'Galaxy A34', '354123098765432', 'Color lima'),
(13, 1, 'Tablet', 'Apple', 'iPad 9', '357894561237890', 'Con funda tipo libro'),
(14, 6, 'Notebook', 'Acer', 'Aspire 5', NULL, 'Incluye cargador');

-- ------------------------------------------------------------
-- SERVICIOS
-- ------------------------------------------------------------
INSERT INTO servicios (id, nombre, descripcion, precio, activo, imagen_url) VALUES
(1, 'Diagnóstico general', 'Revisión completa del equipo', 1500, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/servicios/4a79cf01014648b7b0958e6998298bb3.jpg'),
(2, 'Cambio de pantalla', 'Reemplazo de pantalla completa', 25000, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/d6f6cec20abe45adb32eba2d4eaa4818.jpg'),
(3, 'Reemplazo de batería', 'Cambio de batería original o equivalente', 8000, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/3c4d7656b81b4b0db28b8ec02e8ab163.jpg'),
(4, 'Cambio de módulo de carga', 'Reemplazo del flex y conector de carga', 5500, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/bcb821406a424be7873a08f94df09b6f.jpg'),
(5, 'Instalación de software', 'Formateo e instalación de sistema operativo', 3500, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/servicios/96c74caed597400dba54e4e443d52c2a.jpg'),
(6, 'Recuperación de datos', 'Respaldo y recuperación de información', 12000, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/servicios/5e1a6fbdf7cc4e8b922bde2e2bcc3937.jpg'),
(7, 'Limpieza interna', 'Limpieza de polvo y cambio de pasta térmica', 4000, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/eeb76e67949449a9ba5388ca3dc36d95.jpg'),
(8, 'Reparación de placa', 'Reparación de componentes de la placa madre', 18000, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/fbc74d4438b4494e95efdbd54751ade6.jpg'),
(9, 'Cambio de teclado', 'Reemplazo de teclado integrado', 9500, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/servicios/f1d01ff0a83e462a8dbee81197275eaa.jpg'),
(10, 'Actualización de firmware', 'Actualización de software de sistema', 2500, false, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/servicios/96c74caed597400dba54e4e443d52c2a.jpg');

-- ------------------------------------------------------------
-- REPUESTOS
-- ------------------------------------------------------------
INSERT INTO repuestos (id, nombre, descripcion, precio, stock, activo, imagen_url) VALUES
(1, 'Pantalla LCD Galaxy A54', 'Pantalla original Samsung', 14000, 5, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/d6f6cec20abe45adb32eba2d4eaa4818.jpg'),
(2, 'Batería iPhone 11', 'Batería de reemplazo certificada', 9500, 4, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/3c4d7656b81b4b0db28b8ec02e8ab163.jpg'),
(3, 'Cable de carga USB-C', 'Cable reforzado 1m', 1500, 25, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/bcb821406a424be7873a08f94df09b6f.jpg'),
(4, 'Flex de carga Galaxy S21', 'Flex conector de carga', 3800, 8, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/d3039255d62e4a4da5bdb8789a710cd8.jpg'),
(5, 'Teclado notebook Dell', 'Teclado español', 7200, 3, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/c77e940611bc46db989ee3b5e6ea9041.jpg'),
(6, 'Disco SSD 240GB', 'SSD SATA 240GB', 8900, 6, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/fb0018d99cdd4b4ea01a4d02295cbc1e.jpg'),
(7, 'Memoria RAM 8GB DDR4', 'Módulo DDR4 3200MHz', 11000, 5, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/dd903de72fa147f28e6bcd863dc3b0e5.jpg'),
(8, 'Placa madre Lenovo', 'Placa de repuesto', 45000, 1, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/fbc74d4438b4494e95efdbd54751ade6.jpg'),
(9, 'Módulo WiFi HP', 'Tarjeta WiFi + Bluetooth', 6500, 2, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/54d64fd106ae4ae7845d6189fde174ee.jpg'),
(10, 'Lector de tarjeta SD', 'Lector integrado', 2200, 10, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/9e8de0b2cda74e52a1a397d84afdaa74.jpg'),
(11, 'Cooler notebook', 'Ventilador de repuesto', 3300, 7, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/eeb76e67949449a9ba5388ca3dc36d95.jpg'),
(12, 'Webcam HD USB', 'Cámara externa 1080p', 4800, 9, true, 'https://htvbibkiuruugelayepw.supabase.co/storage/v1/object/public/StorageFix/imagenes/repuestos/835c2875a20745feaf32fd554d82915b.jpg');

-- Marca de los repuestos (filtro en la pestaña Repuestos)
UPDATE repuestos SET marca = CASE id
  WHEN 1 THEN 'Samsung' WHEN 2 THEN 'Apple' WHEN 3 THEN 'Genérico'
  WHEN 4 THEN 'Samsung' WHEN 5 THEN 'Dell' WHEN 6 THEN 'Kingston'
  WHEN 7 THEN 'Kingston' WHEN 8 THEN 'Lenovo' WHEN 9 THEN 'HP'
  WHEN 10 THEN 'Genérico' WHEN 11 THEN 'Genérico' WHEN 12 THEN 'Logitech' END;

-- ------------------------------------------------------------
-- ÓRDENES DE SERVICIO
-- ------------------------------------------------------------
INSERT INTO ordenes_servicio (id, numero_orden, equipo_id, usuario_id, fecha_ingreso, fecha_estimada, problema_reportado, diagnostico, solucion, estado, costo, observaciones, fecha_entrega) VALUES
(1, 'ORD-000001', 1, 2, '2026-10-05 10:00-03', '2026-10-08 09:00-03', 'Pantalla rota tras una caída', 'Pantalla LCD fracturada', 'Pantalla reemplazada y probada', 'Entregado', 39000, 'Garantía de 30 días', '2026-10-08 16:30-03'),
(2, 'ORD-000002', 2, 2, '2026-10-12 09:30-03', '2026-10-16 09:00-03', 'No enciende', 'Corto en el circuito de alimentación', 'Placa reparada y memoria reemplazada', 'Entregado', 29000, NULL, '2026-10-16 15:00-03'),
(3, 'ORD-000003', 3, 2, '2026-10-21 11:00-03', '2026-10-23 09:00-03', 'La batería dura muy poco', 'Batería con ciclo de vida agotado', 'Batería reemplazada', 'Entregado', 17500, NULL, '2026-10-23 12:00-03'),
(4, 'ORD-000004', 4, 2, '2026-11-02 10:30-03', '2026-11-04 09:00-03', 'No carga', 'Conector de carga dañado', 'Flex de carga reemplazado', 'Entregado', 9300, NULL, '2026-11-04 14:00-03'),
(5, 'ORD-000005', 6, 2, '2026-11-09 12:00-03', '2026-11-11 09:00-03', 'No lee tarjetas de memoria', 'Lector dañado', 'Lector de tarjeta reemplazado', 'Entregado', 3700, NULL, '2026-11-11 16:00-03'),
(6, 'ORD-000006', 7, 2, '2026-11-17 15:00-03', '2026-11-20 09:00-03', 'No conecta a WiFi', 'Módulo WiFi defectuoso', 'Módulo WiFi reemplazado', 'Entregado', 8000, 'Se probó conexión en 2.4 y 5 GHz', '2026-11-20 11:15-03'),
(7, 'ORD-000007', 5, 2, '2026-11-23 09:00-03', NULL, 'Se calienta y se apaga', 'Falla en la placa madre', NULL, 'Cancelado', 0, 'El cliente decidió no reparar', NULL),
(8, 'ORD-000008', 8, 2, '2026-11-26 10:15-03', '2026-12-01 09:00-03', 'Pantalla con líneas verticales', 'Panel dañado', 'Pantalla reemplazada', 'Entregado', 25000, NULL, '2026-12-01 17:20-03'),
(9, 'ORD-000009', 9, 2, '2026-11-30 11:40-03', '2026-12-04 09:00-03', 'El sistema se reinicia solo', 'Sistema operativo dañado', 'Reinstalación completa con respaldo', 'Listo', 15500, 'Avisar al cliente para el retiro', NULL),
(10, 'ORD-000010', 11, 2, '2026-12-01 09:20-03', '2026-12-07 09:00-03', 'Muy lenta al iniciar', 'Disco mecánico deteriorado', 'Disco SSD instalado y sistema migrado', 'Listo', 12400, 'Avisar al cliente para el retiro', NULL),
(11, 'ORD-000011', 14, 2, '2026-12-02 16:05-03', '2026-12-09 09:00-03', 'Hace ruido y se apaga', 'Ventilador trabado', 'Cooler reemplazado y limpieza interna', 'Listo', 7300, NULL, NULL),
(12, 'ORD-000012', 10, 2, '2026-12-03 10:00-03', '2026-12-12 09:00-03', 'La batería se hincha', 'Batería defectuosa', NULL, 'EnReparacion', 17500, 'Presupuesto aprobado', NULL),
(13, 'ORD-000013', 13, 2, '2026-12-04 12:30-03', '2026-12-14 09:00-03', 'No enciende', 'Falla en la placa de alimentación', NULL, 'EnReparacion', 18000, NULL, NULL),
(14, 'ORD-000014', 12, 2, '2026-12-07 09:45-03', '2026-12-15 09:00-03', 'El puerto de carga hace falso contacto', 'Puerto de carga desgastado', NULL, 'Presupuestado', 7000, 'Esperando respuesta del cliente', NULL),
(15, 'ORD-000015', 5, 2, '2026-12-07 17:10-03', '2026-12-16 09:00-03', 'Teclas que no responden', 'Teclado dañado por líquido', NULL, 'Presupuestado', 9500, NULL, NULL),
(16, 'ORD-000016', 1, 2, '2026-12-08 10:20-03', NULL, 'No reconoce la SIM', NULL, NULL, 'EnDiagnostico', 0, NULL, NULL),
(17, 'ORD-000017', 4, 2, '2026-12-09 11:00-03', NULL, 'La cámara trasera no enfoca', NULL, NULL, 'EnDiagnostico', 0, NULL, NULL),
(18, 'ORD-000018', 3, 2, '2026-12-09 18:00-03', NULL, 'No suena el parlante', NULL, NULL, 'Recibido', 0, 'Ingresado por recepción', NULL),
(19, 'ORD-000019', 7, 2, '2026-12-10 09:30-03', NULL, 'Mantenimiento preventivo', NULL, NULL, 'Recibido', 0, NULL, NULL);

-- ------------------------------------------------------------
-- LÍNEAS DE SERVICIO
-- ------------------------------------------------------------
INSERT INTO orden_detalles (id, orden_id, servicio_id, cantidad, precio, subtotal) VALUES
(1, 1, 2, 1, 25000, 25000),
(2, 2, 8, 1, 18000, 18000),
(3, 3, 3, 1, 8000, 8000),
(4, 4, 4, 1, 5500, 5500),
(5, 5, 1, 1, 1500, 1500),
(6, 6, 1, 1, 1500, 1500),
(7, 8, 2, 1, 25000, 25000),
(8, 9, 5, 1, 3500, 3500),
(9, 9, 6, 1, 12000, 12000),
(10, 10, 5, 1, 3500, 3500),
(11, 11, 7, 1, 4000, 4000),
(12, 12, 3, 1, 8000, 8000),
(13, 13, 8, 1, 18000, 18000),
(14, 14, 4, 1, 5500, 5500),
(15, 15, 9, 1, 9500, 9500);

-- ------------------------------------------------------------
-- LÍNEAS DE REPUESTO
-- ------------------------------------------------------------
INSERT INTO orden_repuesto_detalles (id, orden_id, repuesto_id, cantidad, precio, subtotal) VALUES
(1, 1, 1, 1, 14000, 14000),
(2, 2, 7, 1, 11000, 11000),
(3, 3, 2, 1, 9500, 9500),
(4, 4, 4, 1, 3800, 3800),
(5, 5, 10, 1, 2200, 2200),
(6, 6, 9, 1, 6500, 6500),
(7, 10, 6, 1, 8900, 8900),
(8, 11, 11, 1, 3300, 3300),
(9, 12, 2, 1, 9500, 9500),
(10, 14, 3, 1, 1500, 1500);

-- ------------------------------------------------------------
-- CAJAS (cerradas)
-- ------------------------------------------------------------
INSERT INTO cajas (id, estado, fecha_apertura, fecha_cierre, saldo_inicial, efectivo_esperado, monto_contado, usuario_apertura_id, usuario_cierre_id, observaciones_cierre) VALUES
(1, 'Cerrada', '2026-10-08 09:00-03', '2026-10-08 19:00-03', 10000, 46500, 46500, 3, 3, 'Arqueo sin diferencias'),
(2, 'Cerrada', '2026-10-16 09:00-03', '2026-10-16 19:00-03', 10000, 10000, 10000, 3, 3, 'Arqueo sin diferencias'),
(3, 'Cerrada', '2026-10-23 09:00-03', '2026-10-23 19:00-03', 10000, 24500, 24500, 3, 3, 'Arqueo sin diferencias'),
(4, 'Cerrada', '2026-11-04 09:00-03', '2026-11-04 19:00-03', 10000, 19300, 19300, 3, 3, 'Arqueo sin diferencias'),
(5, 'Cerrada', '2026-11-11 09:00-03', '2026-11-11 19:00-03', 10000, 10000, 10000, 3, 3, 'Arqueo sin diferencias'),
(6, 'Cerrada', '2026-11-20 09:00-03', '2026-11-20 19:00-03', 10000, 16500, 16400, 3, 3, 'Faltaron $100 de cambio'),
(7, 'Cerrada', '2026-12-01 09:00-03', '2026-12-01 19:00-03', 10000, 10000, 10000, 3, 3, 'Arqueo sin diferencias');

-- ------------------------------------------------------------
-- FACTURAS
-- ------------------------------------------------------------
INSERT INTO facturas (id, numero, tipo, estado, orden_id, cliente_id, cliente_nombre, cliente_direccion, usuario_id, caja_id, fecha, subtotal, descuento, total) VALUES
(1, 'FAC-000001', 'C', 'Emitida', 1, 1, 'Juan Pérez', 'Av. Corrientes 1234, CABA', 3, 1, '2026-10-08 16:45-03', 39000, 0, 39000),
(2, 'FAC-000002', 'C', 'Emitida', 2, 2, 'Lucía Gómez', 'Belgrano 567, Vicente López', 3, 2, '2026-10-16 16:45-03', 29000, 0, 29000),
(3, 'FAC-000003', 'C', 'Emitida', 3, 3, 'Martín Rodríguez', 'Av. Santa Fe 4567, CABA', 3, 3, '2026-10-23 16:45-03', 17500, 0, 17500),
(4, 'FAC-000004', 'C', 'Emitida', 4, 4, 'Ana Fernández', 'Mendoza 890, San Isidro', 3, 4, '2026-11-04 16:45-03', 9300, 0, 9300),
(5, 'FAC-000005', 'C', 'Emitida', 5, 4, 'Ana Fernández', 'Mendoza 890, San Isidro', 3, 5, '2026-11-11 16:45-03', 3700, 0, 3700),
(6, 'FAC-000006', 'C', 'Emitida', 6, 5, 'Pedro Sánchez', 'Rivadavia 2345, CABA', 3, 6, '2026-11-20 16:45-03', 8000, 0, 8000),
(7, 'FAC-000007', 'C', 'Emitida', 8, 6, 'Sofía Martínez', 'Italia 1520, Martínez', 3, 7, '2026-12-01 16:45-03', 25000, 0, 25000);
INSERT INTO factura_items (id, factura_id, tipo, descripcion, cantidad, precio_unitario, subtotal) VALUES
(1, 1, 'Servicio', 'Cambio de pantalla', 1, 25000, 25000),
(2, 1, 'Repuesto', 'Pantalla LCD Galaxy A54', 1, 14000, 14000),
(3, 2, 'Servicio', 'Reparación de placa', 1, 18000, 18000),
(4, 2, 'Repuesto', 'Memoria RAM 8GB DDR4', 1, 11000, 11000),
(5, 3, 'Servicio', 'Reemplazo de batería', 1, 8000, 8000),
(6, 3, 'Repuesto', 'Batería iPhone 11', 1, 9500, 9500),
(7, 4, 'Servicio', 'Cambio de módulo de carga', 1, 5500, 5500),
(8, 4, 'Repuesto', 'Flex de carga Galaxy S21', 1, 3800, 3800),
(9, 5, 'Servicio', 'Diagnóstico general', 1, 1500, 1500),
(10, 5, 'Repuesto', 'Lector de tarjeta SD', 1, 2200, 2200),
(11, 6, 'Servicio', 'Diagnóstico general', 1, 1500, 1500),
(12, 6, 'Repuesto', 'Módulo WiFi HP', 1, 6500, 6500),
(13, 7, 'Servicio', 'Cambio de pantalla', 1, 25000, 25000);
INSERT INTO factura_pagos (id, factura_id, metodo_pago, monto) VALUES
(1, 1, 'Efectivo', 39000),
(2, 2, 'Transferencia', 29000),
(3, 3, 'Efectivo', 17500),
(4, 4, 'Efectivo', 9300),
(5, 5, 'MercadoPago', 3700),
(6, 6, 'Efectivo', 8000),
(7, 7, 'TarjetaDebito', 25000);

-- ------------------------------------------------------------
-- MOVIMIENTOS DE CAJA
-- ------------------------------------------------------------
INSERT INTO movimientos_caja (id, caja_id, tipo, metodo_pago, monto, descripcion, fecha, usuario_id, factura_id) VALUES
(1, 1, 'Ingreso', 'Efectivo', 39000, 'Cobro factura FAC-000001 · ORD-000001', '2026-10-08 16:45-03', 3, 1),
(2, 1, 'Egreso', 'Efectivo', 2500, 'Compra de insumos de limpieza', '2026-10-08 17:30-03', 3, NULL),
(3, 2, 'Ingreso', 'Transferencia', 29000, 'Cobro factura FAC-000002 · ORD-000002', '2026-10-16 16:45-03', 3, 2),
(4, 3, 'Ingreso', 'Efectivo', 17500, 'Cobro factura FAC-000003 · ORD-000003', '2026-10-23 16:45-03', 3, 3),
(5, 3, 'Egreso', 'Efectivo', 3000, 'Envío de repuestos', '2026-10-23 17:30-03', 3, NULL),
(6, 4, 'Ingreso', 'Efectivo', 9300, 'Cobro factura FAC-000004 · ORD-000004', '2026-11-04 16:45-03', 3, 4),
(7, 5, 'Ingreso', 'MercadoPago', 3700, 'Cobro factura FAC-000005 · ORD-000005', '2026-11-11 16:45-03', 3, 5),
(8, 6, 'Ingreso', 'Efectivo', 8000, 'Cobro factura FAC-000006 · ORD-000006', '2026-11-20 16:45-03', 3, 6),
(9, 6, 'Egreso', 'Efectivo', 1500, 'Librería', '2026-11-20 17:30-03', 3, NULL),
(10, 7, 'Ingreso', 'TarjetaDebito', 25000, 'Cobro factura FAC-000007 · ORD-000008', '2026-12-01 16:45-03', 3, 7);

-- ------------------------------------------------------------
-- REMITOS
-- ------------------------------------------------------------
INSERT INTO remitos (id, numero, estado, orden_id, cliente_id, cliente_nombre, cliente_direccion, usuario_id, fecha, total) VALUES
(1, 'REM-000001', 'Emitido', 1, 1, 'Juan Pérez', 'Av. Corrientes 1234, CABA', 3, '2026-10-08 16:50-03', 39000),
(2, 'REM-000002', 'Emitido', 4, 4, 'Ana Fernández', 'Mendoza 890, San Isidro', 3, '2026-11-04 14:10-03', 9300),
(3, 'REM-000003', 'Emitido', 8, 6, 'Sofía Martínez', 'Italia 1520, Martínez', 3, '2026-12-01 17:25-03', 25000);
INSERT INTO remito_items (id, remito_id, tipo, descripcion, cantidad, precio_unitario, subtotal) VALUES
(1, 1, 'Servicio', 'Cambio de pantalla', 1, 25000, 25000),
(2, 1, 'Repuesto', 'Pantalla LCD Galaxy A54', 1, 14000, 14000),
(3, 2, 'Servicio', 'Cambio de módulo de carga', 1, 5500, 5500),
(4, 2, 'Repuesto', 'Flex de carga Galaxy S21', 1, 3800, 3800),
(5, 3, 'Servicio', 'Cambio de pantalla', 1, 25000, 25000);

-- ------------------------------------------------------------
-- AVANCE DE SECUENCIAS
-- ------------------------------------------------------------
SELECT setval(pg_get_serial_sequence('usuarios', 'id'), (SELECT MAX(id) FROM usuarios));
SELECT setval(pg_get_serial_sequence('clientes', 'id'), (SELECT MAX(id) FROM clientes));
SELECT setval(pg_get_serial_sequence('equipos', 'id'), (SELECT MAX(id) FROM equipos));
SELECT setval(pg_get_serial_sequence('servicios', 'id'), (SELECT MAX(id) FROM servicios));
SELECT setval(pg_get_serial_sequence('repuestos', 'id'), (SELECT MAX(id) FROM repuestos));
SELECT setval(pg_get_serial_sequence('ordenes_servicio', 'id'), (SELECT MAX(id) FROM ordenes_servicio));
SELECT setval(pg_get_serial_sequence('orden_detalles', 'id'), (SELECT MAX(id) FROM orden_detalles));
SELECT setval(pg_get_serial_sequence('orden_repuesto_detalles', 'id'), (SELECT MAX(id) FROM orden_repuesto_detalles));
SELECT setval(pg_get_serial_sequence('cajas', 'id'), (SELECT MAX(id) FROM cajas));
SELECT setval(pg_get_serial_sequence('facturas', 'id'), (SELECT MAX(id) FROM facturas));
SELECT setval(pg_get_serial_sequence('factura_items', 'id'), (SELECT MAX(id) FROM factura_items));
SELECT setval(pg_get_serial_sequence('factura_pagos', 'id'), (SELECT MAX(id) FROM factura_pagos));
SELECT setval(pg_get_serial_sequence('movimientos_caja', 'id'), (SELECT MAX(id) FROM movimientos_caja));
SELECT setval(pg_get_serial_sequence('remitos', 'id'), (SELECT MAX(id) FROM remitos));
SELECT setval(pg_get_serial_sequence('remito_items', 'id'), (SELECT MAX(id) FROM remito_items));

COMMIT;
