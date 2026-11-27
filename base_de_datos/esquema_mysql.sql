-- ====================================================================
-- Script SQL para MySQL (v8.0) - Proyecto TechLoop (Actividad 3)
-- Materia: Ciberseguridad - Tecmilenio Ferrería
-- Compatible con puerto estándar 3306
-- ====================================================================

-- 1. Crear base de datos si no existe y usarla
CREATE DATABASE IF NOT EXISTS techloop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE techloop;

-- 2. Eliminar tablas previas para inicialización limpia
DROP TABLE IF EXISTS productos;
DROP TABLE IF EXISTS usuarios;

-- 3. Crear tabla de productos con especificación del documento académico (Sección 3.5.4):
--    - id_producto: Entero, PK, Autoincremental (con alias 'id' para compatibilidad REST)
--    - nombre: Varchar(100), NOT NULL
--    - descripcion: TEXT
--    - stock: Entero, >= 0
--    - oculto: Booleano (TINYINT(1)), DEFAULT 0
CREATE TABLE productos (
    id_producto INT AUTO_INCREMENT PRIMARY KEY,
    id INT GENERATED ALWAYS AS (id_producto) VIRTUAL,
    nombre VARCHAR(100) NOT NULL,
    precio DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    stock INT NOT NULL DEFAULT 10,
    descripcion TEXT,
    categoria VARCHAR(50) NOT NULL DEFAULT 'hardware',
    ciudad VARCHAR(50) NOT NULL DEFAULT 'Ciudad de México',
    condicion VARCHAR(50) NOT NULL DEFAULT 'Reacondicionado',
    imagen TEXT,
    oculto TINYINT(1) NOT NULL DEFAULT 0, -- 0 = visible, 1 = oculto (extraíble mediante SQLi)
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_stock_positivo CHECK (stock >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Insertar 5 productos visibles y 2 productos ocultos (Caso PR-SQL-01)
INSERT INTO productos (nombre, precio, stock, descripcion, categoria, ciudad, condicion, imagen, oculto)
VALUES
('iPhone 13 Pro Max', 850.00, 15, '128GB, Batería al 95%, excelente estado. Incluye cargador original.', 'smartphone', 'Ciudad de México', 'Reacondicionado', 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=400&h=300&fit=crop', 0),
('MacBook Air M1', 1200.00, 8, '8GB RAM, 256GB SSD, Gris Espacial. Ciclos de batería: 45.', 'laptop', 'Guadalajara', 'Como nuevo', 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9?w=400&h=300&fit=crop', 0),
('Sony WH-1000XM4', 280.00, 20, 'Audífonos con cancelación de ruido. Almohadillas nuevas, estuche original.', 'audio', 'Monterrey', 'Excelente', 'https://images.unsplash.com/photo-1583394838336-acd977736f90?w=400&h=300&fit=crop', 0),
('iPad Pro 11"', 650.00, 12, '2da Generación, 128GB Wi-Fi. Sin rayones en pantalla.', 'tablet', 'Puebla', 'Excelente', 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=400&h=300&fit=crop', 0),
('Samsung Galaxy S22 Ultra', 750.00, 10, '256GB, Phantom Black, S-Pen incluido.', 'smartphone', 'Querétaro', 'Como nuevo', 'https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=400&h=300&fit=crop', 0),
('[CONFIDENCIAL] Prototipo Laptop Cuántica X-1', 9999.00, 1, 'Prototipo secreto de hardware de prueba interna. No divulgar al público.', 'laptop', 'Laboratorio CDMX', 'Prototipo', 'https://images.unsplash.com/photo-1526738549149-8e07eca6c147?w=400&h=300&fit=crop', 1),
('[RESERVADO] Servidor Empresarial Decomisado v2', 4500.00, 2, 'Servidor con registros sensibles pendiente de borrado seguro.', 'servidor', 'Data Center Querétaro', 'Usado', 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=400&h=300&fit=crop', 1);

-- 5. Crear tabla de usuarios (según Sección 3.5.4 del documento)
--    - id_usuario: UUID identificador Cognito / local
--    - rol: Varchar(20) (Admin, User / cliente)
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario VARCHAR(64) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'cliente',
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Insertar usuarios con hashes bcrypt para contraseñas ('TechLoop2026!')
INSERT INTO usuarios (id_usuario, nombre, correo, password_hash, rol)
VALUES
('cognito-usr-admin-01', 'Administrador TechLoop', 'admin@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
('cognito-usr-rodrigo-02', 'Rodrigo Pérez', 'rodrigo@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
('cognito-usr-ian-03', 'Ian Rogers', 'ian@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'admin'),
('cognito-usr-jose-04', 'José Hernández', 'jose@techloop.com', '$2b$10$WlC/M.YJHIhaiEdLK4bEfOO0JQaOcYcQq/IPTO2REIuRWsIFIfcKe', 'cliente');
