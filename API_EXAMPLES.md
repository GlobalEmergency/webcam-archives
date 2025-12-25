# API Examples

Ejemplos de uso de la API de Temporal Equinox.

## Base URL

- **Local**: `http://localhost:3000/api`
- **Production**: `https://tu-dominio.vercel.app/api`

## Endpoints

### 1. Listar todas las webcams

```bash
GET /api/webcams
```

**Response:**

```json
[
  {
    "id": "clr1234567890",
    "name": "Cercedilla Oeste",
    "url": "https://meteocercedilla.com/webcams/webcamoeste.jpg",
    "refreshRate": 900,
    "active": true,
    "createdAt": "2024-12-22T16:00:00.000Z",
    "snapshots": [
      {
        "id": "cls9876543210",
        "s3Url": "https://bucket.s3.amazonaws.com/...",
        "detectedDatetime": "22/12/2024 16:30",
        "capturedAt": "2024-12-22T16:30:00.000Z"
      }
    ]
  }
]
```

### 2. Añadir nueva webcam

```bash
POST /api/webcams
Content-Type: application/json

{
  "name": "Mi Webcam",
  "url": "https://example.com/webcam.jpg",
  "refreshRate": 1800
}
```

**Response:**

```json
{
  "id": "clr1234567890",
  "name": "Mi Webcam",
  "url": "https://example.com/webcam.jpg",
  "refreshRate": 1800,
  "active": true,
  "createdAt": "2024-12-22T16:00:00.000Z"
}
```

### 3. Capturar snapshot

```bash
POST /api/webcams/{webcamId}/capture
```

**Response:**

```json
{
  "id": "cls9876543210",
  "webcamId": "clr1234567890",
  "s3Key": "webcams/clr1234567890/2024-12-22T16-30-00-000Z.jpg",
  "s3Url": "https://bucket.s3.amazonaws.com/...",
  "detectedDatetime": "22/12/2024 16:30",
  "capturedAt": "2024-12-22T16:30:00.000Z",
  "fileSize": 245678,
  "width": 1920,
  "height": 1080
}
```

### 4. Obtener historial

```bash
GET /api/webcams/{webcamId}/history?limit=20&offset=0
```

**Response:**

```json
{
  "snapshots": [
    {
      "id": "cls9876543210",
      "s3Url": "https://...",
      "detectedDatetime": "22/12/2024 16:30",
      "capturedAt": "2024-12-22T16:30:00.000Z",
      "fileSize": 245678,
      "width": 1920,
      "height": 1080
    }
  ],
  "total": 150,
  "limit": 20,
  "offset": 0
}
```

## Ejemplos con cURL

### Listar webcams

```bash
curl https://tu-dominio.vercel.app/api/webcams
```

### Añadir webcam

```bash
curl -X POST https://tu-dominio.vercel.app/api/webcams \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Nueva Webcam",
    "url": "https://example.com/cam.jpg",
    "refreshRate": 900
  }'
```

### Capturar snapshot

```bash
curl -X POST https://tu-dominio.vercel.app/api/webcams/clr1234567890/capture
```

### Ver historial

```bash
curl "https://tu-dominio.vercel.app/api/webcams/clr1234567890/history?limit=10"
```

## Ejemplos con JavaScript (Fetch)

### Listar webcams

```javascript
const webcams = await fetch('/api/webcams').then((res) => res.json());
console.log(webcams);
```

### Añadir webcam

```javascript
const newWebcam = await fetch('/api/webcams', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: 'Nueva Webcam',
    url: 'https://example.com/cam.jpg',
    refreshRate: 900,
  }),
}).then((res) => res.json());
```

### Capturar snapshot

```javascript
const snapshot = await fetch(`/api/webcams/${webcamId}/capture`, {
  method: 'POST',
}).then((res) => res.json());
```

### Ver historial

```javascript
const history = await fetch(`/api/webcams/${webcamId}/history?limit=20`).then((res) => res.json());
```

## Automatización con Cron

### Vercel Cron Jobs

Añade a `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/capture-all",
      "schedule": "*/15 * * * *"
    }
  ]
}
```

Crea `api/cron/capture-all.js`:

```javascript
import { prisma } from '../../lib/prisma.js';

export default async function handler(req, res) {
  // Verify cron secret
  if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const webcams = await prisma.webcam.findMany({ where: { active: true } });

  const results = await Promise.all(
    webcams.map(async (webcam) => {
      try {
        const response = await fetch(`${process.env.VERCEL_URL}/api/webcams/${webcam.id}/capture`, {
          method: 'POST',
        });
        return { webcamId: webcam.id, success: response.ok };
      } catch (error) {
        return { webcamId: webcam.id, success: false, error: error.message };
      }
    })
  );

  return res.json({ results });
}
```

## Códigos de Error

- `200` - OK
- `201` - Created
- `400` - Bad Request (datos inválidos)
- `401` - Unauthorized (cron jobs)
- `404` - Not Found (webcam no existe)
- `405` - Method Not Allowed
- `500` - Internal Server Error

## Rate Limiting

Vercel tiene límites por defecto:

- **Hobby**: 100 requests/10 segundos
- **Pro**: 600 requests/10 segundos

Para producción, considera implementar rate limiting adicional.
