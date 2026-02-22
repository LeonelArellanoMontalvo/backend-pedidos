const express = require('express');
const { Pool } = require('pg');
const jwt = require('jsonwebtoken');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());

// Conexión a NeonDB
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

const JWT_SECRET = "mi_clave_secreta_123";

// 1. ENDPOINT: LOGIN
app.post('/auth/login', async (req, res) => {
  const { usuario, contrasena } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE username = $1 AND password = $2', [usuario, contrasena]);
    
    if (result.rows.length > 0) {
      const token = jwt.sign({ id: result.rows[0].id }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ token }); 
    } else {
      res.status(401).json({ error: "Credenciales inválidas" });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 2. ENDPOINT: RECIBIR PEDIDOS
app.post('/orders', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: "Token faltante" });

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) return res.status(403).json({ error: "Token inválido" });

    const { cliente, telefono, direccion, detalle, tipo_pago, foto, latitud, longitud } = req.body;
    
    try {
      await pool.query(
        'INSERT INTO orders (cliente, telefono, direccion, detalle, tipo_pago, foto_url, latitud, longitud, usuario_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [cliente, telefono, direccion, detalle, tipo_pago, foto, latitud, longitud, user.id]
      );
      res.status(201).json({ message: "Pedido sincronizado correctamente" });
    } catch (dbErr) {
      res.status(500).json({ error: "Error al guardar en servidor" });
    }
  });
});

// 3. ENDPOINT: REGISTRO DE USUARIOS
app.post('/auth/register', async (req, res) => {
  const { usuario, contrasena } = req.body;
  try {
    // Verificar si el usuario ya existe
    const existe = await pool.query('SELECT * FROM users WHERE username = $1', [usuario]);
    if (existe.rows.length > 0) return res.status(400).json({ error: "El usuario ya existe" });

    await pool.query('INSERT INTO users (username, password) VALUES ($1, $2)', [usuario, contrasena]);
    res.status(201).json({ message: "Usuario creado con éxito" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));