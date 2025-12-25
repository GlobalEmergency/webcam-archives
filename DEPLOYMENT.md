# Guía de Despliegue en Vercel

## Paso 1: Preparar el Repositorio

1. Inicializa Git (si no lo has hecho):

```bash
git init
git add .
git commit -m "Initial commit: Temporal Equinox webcam monitoring system"
```

2. Sube a GitHub/GitLab:

```bash
git remote add origin https://github.com/tu-usuario/temporal-equinox.git
git push -u origin main
```

## Paso 2: Configurar Vercel

1. Ve a [vercel.com](https://vercel.com) e inicia sesión
2. Click en "Add New Project"
3. Importa tu repositorio de GitHub/GitLab
4. Vercel detectará automáticamente que es un proyecto Vite

## Paso 3: Configurar Base de Datos PostgreSQL

### Opción A: Vercel Postgres (Recomendado)

1. En tu proyecto de Vercel, ve a la pestaña "Storage"
2. Click en "Create Database" → "Postgres"
3. Sigue el asistente de configuración
4. Vercel añadirá automáticamente `DATABASE_URL` a tus variables de entorno

### Opción B: PostgreSQL Externo

Si ya tienes una base de datos PostgreSQL:

1. Ve a "Settings" → "Environment Variables"
2. Añade `DATABASE_URL` con tu connection string:
   ```
   postgresql://user:password@host:5432/dbname?schema=public
   ```

## Paso 4: Configurar Variables de Entorno

En Vercel → Settings → Environment Variables, añade:

```env
# Database (ya configurada si usas Vercel Postgres)
DATABASE_URL=postgresql://...

# AWS S3
AWS_REGION=eu-west-1
AWS_ACCESS_KEY_ID=tu_access_key
AWS_SECRET_ACCESS_KEY=tu_secret_key
S3_BUCKET_NAME=webcam-archive

# Google Cloud Vision (opcional)
GOOGLE_CLOUD_API_KEY=tu_api_key
```

**Importante:** Marca todas como disponibles para "Production", "Preview" y "Development"

## Paso 5: Configurar AWS S3

1. Ve a [AWS Console](https://console.aws.amazon.com/s3/)
2. Crea un nuevo bucket (ej: `webcam-archive`)
3. Configura CORS en el bucket:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

4. Crea un usuario IAM con permisos S3:
   - Política: `AmazonS3FullAccess` (o una política más restrictiva)
   - Genera Access Key y Secret Key

## Paso 6: Configurar Google Cloud Vision (Opcional)

1. Ve a [Google Cloud Console](https://console.cloud.google.com/)
2. Crea un nuevo proyecto
3. Habilita "Cloud Vision API"
4. Ve a "Credentials" → "Create Credentials" → "API Key"
5. Copia la API Key a las variables de entorno de Vercel

## Paso 7: Migrar la Base de Datos

Después de configurar las variables de entorno:

1. Instala Vercel CLI:

```bash
npm i -g vercel
```

2. Enlaza tu proyecto local:

```bash
vercel link
```

3. Descarga las variables de entorno:

```bash
vercel env pull .env
```

4. Ejecuta las migraciones:

```bash
npx prisma migrate deploy
```

5. (Opcional) Ejecuta el seed:

```bash
node prisma/seed.js
```

## Paso 8: Desplegar

```bash
vercel --prod
```

O simplemente haz push a tu repositorio y Vercel desplegará automáticamente.

## Verificación Post-Despliegue

1. Visita tu URL de Vercel
2. Deberías ver la interfaz con las webcams configuradas
3. Prueba capturar una imagen
4. Verifica que se guarde en S3
5. Revisa el historial

## Troubleshooting

### Error: "Prisma Client not generated"

```bash
vercel env pull .env
npx prisma generate
vercel --prod
```

### Error: "Cannot connect to database"

- Verifica que `DATABASE_URL` esté correctamente configurada
- Si usas Vercel Postgres, asegúrate de que esté en la misma región

### Error: "AWS S3 Access Denied"

- Verifica las credenciales AWS
- Revisa los permisos del bucket
- Confirma que el bucket existe

### Las imágenes no se muestran

- Verifica la configuración CORS del bucket S3
- Asegúrate de que las URLs de S3 sean públicas o usa signed URLs

## Monitoreo

- Ve a Vercel Dashboard → tu proyecto → "Logs" para ver logs en tiempo real
- Usa "Analytics" para monitorear el rendimiento
- Configura alertas en "Settings" → "Notifications"

## Costos Estimados

- **Vercel**: Gratis para hobby projects (100GB bandwidth/mes)
- **Vercel Postgres**: Gratis hasta 256MB, luego desde $20/mes
- **AWS S3**: ~$0.023/GB almacenamiento + $0.09/GB transferencia
- **Google Cloud Vision**: 1000 requests/mes gratis, luego $1.50/1000 requests

Para un proyecto pequeño con 2-3 webcams capturando cada 15-30 min:

- ~8,640 capturas/mes
- ~2-3GB almacenamiento S3/mes
- Costo estimado: $0.50 - $2.00/mes
