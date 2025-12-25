# Temporal Equinox - Quick Start

## 🚀 Inicio Rápido (5 minutos)

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar variables de entorno

Crea un archivo `.env` basado en `.env.example`:

```bash
cp .env.example .env
```

Edita `.env` y configura:

```env
# PostgreSQL (obligatorio)
DATABASE_URL="postgresql://user:password@host:5432/dbname?schema=public"

# Webcam Sources (obligatorio) - URLs separadas por comas
WEBCAM_SOURCES=https://meteocercedilla.com/webcams/webcamoeste.jpg,https://infocar.dgt.es/etraffic/data/camaras/168411.jpg

# AWS S3 (opcional para desarrollo)
AWS_REGION=eu-west-1
AWS_ACCESS_KEY_ID=tu_key
AWS_SECRET_ACCESS_KEY=tu_secret
S3_BUCKET_NAME=webcam-archive
```

### 3. Migrar base de datos

```bash
npx prisma migrate deploy
npx prisma db seed
```

### 4. Iniciar desarrollo

```bash
npm run dev
```

Abre http://localhost:3000

## 📝 Notas

- **PostgreSQL es obligatorio** - Proporciona tu connection string
- **WEBCAM_SOURCES es obligatorio** - Define las URLs de las webcams a monitorear
- **AWS S3 es opcional** para desarrollo inicial
- **Google Cloud Vision es opcional** - Solo para OCR de fecha/hora

## 🔧 Desarrollo sin S3

Si quieres probar sin S3, edita `api/webcams/[webcamId]/capture.js`:

```javascript
// Comenta la línea de upload a S3
// const s3Url = await uploadToS3(imageBuffer, s3Key, 'image/jpeg');

// Usa una URL temporal
const s3Url = `data:image/jpeg;base64,${imageBuffer.toString('base64')}`;
```

## 📚 Más Información

- Ver `README.md` para documentación completa
- Ver `DEPLOYMENT.md` para despliegue en Vercel
- Ver `PROJECT_SUMMARY.md` para resumen del proyecto
