# Camas Piloto - Sistema de Registro de Riego

Sistema de captura de datos de fertirrigación con interfaz futurista.

## Características

- 📝 Registro paso a paso (Contexto → Inicial → Final → Confirmar)
- 📊 Gráficos de conductividad EC por bloque y cultivo
- 📋 Tabla de registros con edición en línea
- 🌙 Tema oscuro futurista responsive
- 🔥 Backend con Firebase Realtime Database

## Requisitos

- Python 3.9+
- Cuenta de Firebase con Realtime Database

## Instalación local

```bash
pip install -r requirements.txt
```

## Variables de entorno

Crear archivo `.env`:

```
FIREBASE_DB_URL=https://tu-proyecto.firebaseio.com
FIREBASE_CREDENTIALS=keypiloto.json
```

## Ejecutar localmente

```bash
python app/app.py
```

## Deploy en Render

1. Conectar repositorio de GitHub
2. Configurar variables de entorno:
   - `FIREBASE_DB_URL`: URL de tu Firebase Realtime Database
   - `FIREBASE_CREDENTIALS_JSON`: Contenido JSON de las credenciales (como string)
3. Build command: `pip install -r requirements.txt`
4. Start command: `gunicorn --bind 0.0.0.0:$PORT app.app:app`
