# ✅ Checklist de Configuración

Usa este checklist para configurar y desplegar Temporal Equinox.

## 📋 Pre-requisitos

- [ ] Node.js 18+ instalado
- [ ] Git instalado
- [ ] Cuenta de Vercel (gratis)
- [ ] PostgreSQL disponible (o Vercel Postgres)
- [ ] Cuenta AWS (para S3)
- [ ] (Opcional) Cuenta Google Cloud (para OCR)

## 🔧 Configuración Local

### 1. Instalación Base

- [ ] Clonar/descargar el proyecto
- [ ] Ejecutar `npm install`
- [ ] Verificar que no hay errores

### 2. Base de Datos PostgreSQL

- [ ] Obtener connection string de PostgreSQL
- [ ] Crear archivo `.env` (copiar de `.env.example`)
- [ ] Añadir `DATABASE_URL` al `.env`
- [ ] Ejecutar `npx prisma migrate deploy`
- [ ] Ejecutar `npx prisma db seed`
- [ ] Verificar que las tablas se crearon correctamente

### 3. AWS S3

- [ ] Crear bucket en AWS S3
- [ ] Configurar CORS en el bucket
- [ ] Crear usuario IAM con permisos S3
- [ ] Generar Access Key y Secret Key
- [ ] Añadir credenciales AWS al `.env`:
  - `AWS_REGION`
  - `AWS_ACCESS_KEY_ID`
  - `AWS_SECRET_ACCESS_KEY`
  - `S3_BUCKET_NAME`

### 4. Google Cloud Vision (Opcional)

- [ ] Crear proyecto en Google Cloud
- [ ] Habilitar Cloud Vision API
- [ ] Crear API Key
- [ ] Añadir `GOOGLE_CLOUD_API_KEY` al `.env`

### 5. Prueba Local

- [ ] Ejecutar `npm run dev`
- [ ] Abrir http://localhost:3000
- [ ] Verificar que la interfaz carga correctamente
- [ ] Añadir una webcam de prueba
- [ ] Capturar un snapshot
- [ ] Verificar que se guarda en S3
- [ ] Revisar el historial

## 🚀 Despliegue en Vercel

### 1. Preparar Repositorio

- [ ] Inicializar Git: `git init`
- [ ] Crear repositorio en GitHub/GitLab
- [ ] Hacer commit: `git add . && git commit -m "Initial commit"`
- [ ] Push: `git push -u origin main`

### 2. Configurar Vercel

- [ ] Ir a vercel.com e iniciar sesión
- [ ] Click "Add New Project"
- [ ] Importar repositorio de GitHub/GitLab
- [ ] Vercel detecta automáticamente Vite

### 3. Configurar Base de Datos en Vercel

**Opción A: Vercel Postgres**

- [ ] En proyecto Vercel → Storage → Create Database → Postgres
- [ ] Vercel añade `DATABASE_URL` automáticamente

**Opción B: PostgreSQL Externo**

- [ ] Settings → Environment Variables
- [ ] Añadir `DATABASE_URL` con tu connection string

### 4. Variables de Entorno en Vercel

- [ ] Settings → Environment Variables
- [ ] Añadir todas las variables del `.env`:
  - [ ] `DATABASE_URL` (si no usas Vercel Postgres)
  - [ ] `AWS_REGION`
  - [ ] `AWS_ACCESS_KEY_ID`
  - [ ] `AWS_SECRET_ACCESS_KEY`
  - [ ] `S3_BUCKET_NAME`
  - [ ] `GOOGLE_CLOUD_API_KEY` (opcional)
- [ ] Marcar todas para Production, Preview y Development

### 5. Migrar Base de Datos en Producción

- [ ] Instalar Vercel CLI: `npm i -g vercel`
- [ ] Enlazar proyecto: `vercel link`
- [ ] Descargar env: `vercel env pull .env.production`
- [ ] Ejecutar migraciones: `DATABASE_URL=<prod-url> npx prisma migrate deploy`
- [ ] (Opcional) Seed: `DATABASE_URL=<prod-url> node prisma/seed.js`

### 6. Desplegar

- [ ] Ejecutar `vercel --prod`
- [ ] O hacer push a main (auto-deploy)
- [ ] Esperar a que termine el build
- [ ] Verificar que no hay errores

### 7. Verificación Post-Despliegue

- [ ] Abrir URL de producción
- [ ] Verificar que la interfaz carga
- [ ] Añadir webcam de prueba
- [ ] Capturar snapshot
- [ ] Verificar que se guarda en S3
- [ ] Revisar historial
- [ ] Verificar logs en Vercel Dashboard

## 🔍 Troubleshooting

### Si algo falla:

**Error de Base de Datos**

- [ ] Verificar `DATABASE_URL` en Vercel
- [ ] Confirmar que las migraciones se ejecutaron
- [ ] Revisar logs en Vercel → Logs

**Error de S3**

- [ ] Verificar credenciales AWS
- [ ] Confirmar permisos del bucket
- [ ] Revisar configuración CORS

**Error de Build**

- [ ] Verificar que `package.json` tiene `postinstall: prisma generate`
- [ ] Limpiar cache: Vercel → Settings → Clear Cache
- [ ] Re-deploy

**OCR no funciona**

- [ ] Es opcional, el sistema funciona sin OCR
- [ ] Verificar `GOOGLE_CLOUD_API_KEY`
- [ ] Confirmar que Cloud Vision API está habilitada

## 📊 Monitoreo

- [ ] Configurar alertas en Vercel
- [ ] Revisar Analytics
- [ ] Monitorear uso de S3
- [ ] Revisar costos de Google Cloud Vision

## 🎉 ¡Listo!

Una vez completado este checklist, tu aplicación estará:

- ✅ Funcionando localmente
- ✅ Desplegada en producción
- ✅ Monitoreando webcams
- ✅ Guardando historial en S3
- ✅ Lista para escalar

---

**Próximos pasos sugeridos:**

- Configurar cron jobs para capturas automáticas
- Añadir más webcams
- Personalizar el diseño
- Implementar notificaciones
- Añadir análisis de imágenes adicionales
