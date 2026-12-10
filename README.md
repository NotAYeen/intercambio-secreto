# Intercambio Secreto (Secret Santa Zero-Knowledge)

Aplicación web estática (SPA) para organizar sorteos de intercambio navideño mediante **un único enlace compartible**, sin servidores, bases de datos ni servicios externos.

## Características principales

- **Recipiente de cristal interactivo (Vista principal):** Por defecto, la aplicación muestra un recipiente de cristal con papeles doblados animados con *Motion*. Tanto en escritorio (clic) como en teléfono (toque), el participante saca un papel para ingresar su PIN y revelar su resultado.
- **Panel de Administrador protegido por contraseña:** El formulario para crear sorteos está oculto tras el botón **Admin** (contraseña por defecto: `NAVIDAD2026`, personalizable mediante `VITE_ADMIN_PASSWORD` al compilar).
- **Permutación cerrada 1 a 1 (Cero colisiones):** El algoritmo (`src/utils/matcher.js`) utiliza *Fisher-Yates shuffle* con `crypto.getRandomValues` y respaldo *backtracking* para garantizar que cada participante regale exactamente 1 vez, reciba exactamente 1 vez y nunca se toque a sí mismo ni viole reglas de exclusión.
- **Privacidad Zero-Knowledge en la URL:** Cada resultado se cifra individualmente con **AES-256-GCM** usando una clave derivada con **PBKDF2-SHA256** (`nombreNormalizado:PIN`). El payload completo se comprime con `CompressionStream` (`deflate-raw`) y viaja únicamente en `window.location.hash`.
- **Reparto rápido por WhatsApp:** Al crear el sorteo, el organizador nunca ve las parejas generadas y obtiene un enlace único para el grupo junto con botones individuales para enviar por WhatsApp el enlace y el PIN de 4 dígitos a cada participante.
- **Modo Auditoría de Administrador (Código Konami):** Al abrir un enlace de sorteo y teclear `↑ ↑ ↓ ↓ ← → ← → B A`, se abre un modal oculto que descifra el bloque de auditoría con la **Clave Maestra de Administrador**, verifica matemáticamente `0 duplicados y 0 auto-asignaciones` y permite consultar PINs extraviados.

## Desarrollo local

```bash
npm install
npm run dev
```

## Compilación para producción

```bash
npm run build
```

Los archivos estáticos se generan en `dist/`.

## Despliegue en GitHub Pages

El proyecto incluye `base: './'` en `vite.config.js` y el flujo automático en `.github/workflows/deploy.yml`:

1. Sube este repositorio a GitHub en la rama `main`.
2. En **Settings → Pages**, selecciona **Source: GitHub Actions**.
3. Cada `push` a `main` compilará y desplegará la aplicación automáticamente.
