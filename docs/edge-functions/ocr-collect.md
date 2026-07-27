---
sidebar_position: 24
title: ocr-collect
---

# `ocr-collect`

Recolector de submissions para la herramienta de **testing de OCR** (ver [OCR test](../data-model/ocr-test-submissions.md) y [Manual · OCR test](../user-manual/ocr-test.md)). Recibe un archivo (captura del comprobante), el resultado del OCR cliente, y el feedback del tester (correct/incorrect); sube el archivo al bucket público `ocr-submissions` e inserta una fila en `ocr_test_submissions`.

## Endpoint

```
POST /functions/v1/ocr-collect
Content-Type: multipart/form-data
```

## Auth

- **Sin JWT de usuario** (mismo patrón que `notify-user-signup`): la herramienta es accesible durante el flujo de prueba y la signature del usuario no es load-bearing.
- Throttling y rate-limiting se aplican a nivel de bucket / políticas de Supabase Storage.

## Form fields

| Campo | Tipo | Notas |
|-------|------|-------|
| `file` | File (required) | La imagen/PDF del comprobante. |
| `ocr_result` | string (required) | JSON serializado del resultado del OCR cliente (`{ success, data: { payment_date, sender_bank, receiver_bank, amount, reference }, error, raw }`). |
| `feedback` | string (required) | `"correct"` o `"incorrect"`. |
| `original_filename` | string (optional) | Nombre original del archivo (si difiere de `file.name`). |
| `file_type` | string (optional) | MIME type (si difiere de `file.type`). |

## Response (200)

```ts
// fila insertada en ocr_test_submissions
{
  id: string,
  storage_path: string,
  original_filename: string,
  file_type: string | null,
  ocr_success: boolean,
  payment_date: string | null,
  sender_bank: string | null,
  receiver_bank: string | null,
  amount: number | null,
  reference: string | null,
  raw_text: string | null,
  feedback: "correct" | "incorrect",
  created_at: string
  // ... más columnas
}
```

## Errores

| HTTP | Mensaje | Causa |
|------|---------|-------|
| 400 | `El archivo es requerido` | Faltó `file` en el form |
| 400 | `ocr_result es requerido` | Faltó `ocr_result` en el form |
| 400 | `feedback debe ser "correct" o "incorrect"` | Valor inválido |
| 500 | `Error al subir el archivo a storage` | Fallo del upload al bucket `ocr-submissions` |
| 500 | `Error al guardar el registro` | Fallo del insert en `ocr_test_submissions` |
| 500 | `err.message` | Excepción no controlada |

## Lógica

1. **Parse `req.formData()`**.
2. **Valida** `file`, `ocr_result` y `feedback` (este último debe ser exactamente `"correct"` o `"incorrect"`).
3. **`JSON.parse(ocrResultRaw)`** → `OcrResult` con shape `{ success, data: { payment_date, sender_bank, receiver_bank, amount, reference }, error, raw }`.
4. **`storagePath = \`${crypto.randomUUID()}.${ext}\`** (ext extraída de `file.name`, default `'bin'`).
5. **`svc.storage.from('ocr-submissions').upload(storagePath, file, { contentType, upsert: false })`** — falla → 500.
6. **`INSERT` en `ocr_test_submissions`** con los campos del OCR + `feedback`. Falla → 500.
7. Return la fila insertada con `select().single()`.

## Source

[`supabase/functions/ocr-collect/index.ts`](https://github.com/vippo/vippo-smart-cashier-manager/blob/main/supabase/functions/ocr-collect/index.ts)

## Test manual

```bash
curl -X POST https://<ref>.supabase.co/functions/v1/ocr-collect \
  -F "file=@/path/to/comprobante.png" \
  -F 'ocr_result={"success":true,"data":{"payment_date":"2026-07-27","sender_bank":"0102","receiver_bank":"0134","amount":150.50,"reference":"123456"},"error":null,"raw":"..."}' \
  -F "feedback=correct" \
  -F "original_filename=comprobante.png" \
  -F "file_type=image/png"
```

## Notas

- **Bucket público `ocr-submissions`**: la URL del archivo (`storage_path`) NO se devuelve en la response. Si el cliente la necesita, debe derivarla (`getPublicUrl` del SDK de Storage).
- **Migración 035** (`035_ocr_test_submissions.sql`) crea la tabla + el bucket + las policies. `ocr_test_submissions` **no tiene columna `environment`** (es cross-cutting por diseño).
- **Rate-limiting**: el rate limiting real está en la política de Storage y/o en el cliente que llama. La edge function no impone límite propio.
- **Patrón "fire-and-forget" del cliente**: el caller del frontend típicamente no espera la response — envía la submission y sigue. Errores de upload/insert se loguean y se muestran como toast de error.
