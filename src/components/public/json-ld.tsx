/**
 * Datos estructurados (schema.org). Se escapa "<" para que ningún texto del panel
 * pueda cerrar la etiqueta <script> (protección XSS).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
